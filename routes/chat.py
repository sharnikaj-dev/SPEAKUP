"""
SPEAKUP Chat Routes
Handles starting and viewing scenario conversations, and processing AI turns with feedback.
Blueprint: chat_bp
"""

from flask import Blueprint, render_template, request, redirect, url_for, session, flash, jsonify, abort
from db import get_db
from routes.auth import login_required
from routes.profile import profile_required
from services.ai_feedback import get_ai_turn

chat_bp = Blueprint('chat', __name__, url_prefix='/chat')


# -----------------------------------------------------------------------------
# 1. Start or Resume Scenario Conversation
# -----------------------------------------------------------------------------
@chat_bp.route('/start/<int:scenario_id>', methods=['GET'])
@login_required
@profile_required
def start_chat(scenario_id):
    """
    Starts a new conversation or resumes an existing active one for a given scenario.
    - Verifies the scenario exists and its level is unlocked for the user.
    - If an active conversation exists, redirects to it.
    - Otherwise, creates a new conversation and seeds the first AI message from scenario.opening_message.
    """
    user_id = session['user_id']
    db = get_db()
    cursor = db.cursor(dictionary=True)

    # 1. Fetch scenario and level details
    cursor.execute("""
        SELECT s.id, s.level_id, s.title, s.opening_message, l.level_number, l.title AS level_title
        FROM scenarios s
        JOIN levels l ON s.level_id = l.id
        WHERE s.id = %s
    """, (scenario_id,))
    scenario = cursor.fetchone()

    if not scenario:
        cursor.close()
        flash('The selected scenario does not exist.', 'error')
        return redirect(url_for('main.dashboard'))

    # 2. Check if scenario's level is unlocked or completed for this user
    cursor.execute("""
        SELECT status FROM progress 
        WHERE user_id = %s AND level_id = %s
    """, (user_id, scenario['level_id']))
    prog = cursor.fetchone()
    level_status = prog['status'] if prog else 'locked'

    if level_status == 'locked':
        cursor.close()
        flash(f"Level {scenario['level_number']} is locked. Complete previous levels to unlock it.", 'warning')
        return redirect(url_for('main.dashboard'))

    # 3. Check for an existing active conversation for this scenario
    cursor.execute("""
        SELECT id FROM conversations
        WHERE user_id = %s AND scenario_id = %s AND status = 'active'
        ORDER BY started_at DESC
        LIMIT 1
    """, (user_id, scenario_id))
    existing_convo = cursor.fetchone()

    if existing_convo:
        cursor.close()
        return redirect(url_for('chat.view_chat', conversation_id=existing_convo['id']))

    # 4. Create new conversation and insert the scenario's opening AI message
    try:
        cursor.execute("""
            INSERT INTO conversations (user_id, scenario_id, status)
            VALUES (%s, %s, 'active')
        """, (user_id, scenario_id))
        conversation_id = cursor.lastrowid

        # Insert initial AI opening message
        opening_message = scenario['opening_message'] or "Hello! I am ready to practice English with you."
        cursor.execute("""
            INSERT INTO messages (conversation_id, sender, content)
            VALUES (%s, 'ai', %s)
        """, (conversation_id, opening_message))

        db.commit()
        return redirect(url_for('chat.view_chat', conversation_id=conversation_id))
    except Exception as e:
        db.rollback()
        print(f"[DB Error starting chat]: {e}")
        flash('An error occurred while starting the conversation. Please try again.', 'error')
        return redirect(url_for('main.level_detail', level_id=scenario['level_id']))
    finally:
        cursor.close()


# -----------------------------------------------------------------------------
# 2. View Chat Page
# -----------------------------------------------------------------------------
@chat_bp.route('/<int:conversation_id>', methods=['GET'])
@login_required
@profile_required
def view_chat(conversation_id):
    """
    Renders the chat interface for a conversation.
    - Validates that the conversation belongs to the authenticated user.
    - Loads all saved messages with their associated feedback.
    """
    user_id = session['user_id']
    db = get_db()
    cursor = db.cursor(dictionary=True)

    # 1. Fetch conversation with scenario, level, and user native language info
    cursor.execute("""
        SELECT 
            c.id, c.user_id, c.scenario_id, c.status, c.started_at,
            s.title AS scenario_title, s.description AS scenario_desc, s.ai_role_prompt,
            l.id AS level_id, l.level_number, l.title AS level_title,
            p.native_language
        FROM conversations c
        JOIN scenarios s ON c.scenario_id = s.id
        JOIN levels l ON s.level_id = l.id
        JOIN profiles p ON p.user_id = c.user_id
        WHERE c.id = %s
    """, (conversation_id,))
    conversation = cursor.fetchone()

    # Ownership check
    if not conversation or conversation['user_id'] != user_id:
        cursor.close()
        abort(404)

    # 2. Fetch all messages in chronological order, with feedback for user messages
    cursor.execute("""
        SELECT 
            m.id AS message_id,
            m.conversation_id,
            m.sender,
            m.content,
            m.created_at,
            f.id AS feedback_id,
            f.corrected_sentence,
            f.explanation,
            f.native_explanation
        FROM messages m
        LEFT JOIN feedback f ON m.id = f.message_id
        WHERE m.conversation_id = %s
        ORDER BY m.id ASC
    """, (conversation_id,))
    messages = cursor.fetchall()
    cursor.close()

    # Pre-process messages to flag has_mistake for easy Jinja rendering
    for msg in messages:
        if msg['sender'] == 'user' and msg['feedback_id']:
            explanation = (msg['explanation'] or '').strip()
            msg['has_mistake'] = bool(explanation)
        else:
            msg['has_mistake'] = False

    return render_template(
        'chat.html',
        conversation=conversation,
        messages=messages
    )


# -----------------------------------------------------------------------------
# 3. Send Message API Endpoint
# -----------------------------------------------------------------------------
@chat_bp.route('/<int:conversation_id>/send', methods=['POST'])
@login_required
@profile_required
def send_message(conversation_id):
    """
    Receives learner message as JSON, calls Gemini AI feedback service,
    and atomically saves:
      1. User message
      2. AI reply message
      3. Feedback row linked to the user message
      4. Mistake row (if has_mistake is True)
    If the AI call fails, the user message is kept out of the DB so they can retry.
    """
    user_id = session['user_id']

    # 1. Validate JSON request payload
    if not request.is_json:
        return jsonify({"error": "Request body must be valid JSON."}), 400

    data = request.get_json(silent=True) or {}
    user_message = str(data.get('message', '')).strip()

    if not user_message:
        return jsonify({"error": "Message text cannot be empty."}), 400

    if len(user_message) > 500:
        return jsonify({"error": "Message exceeds the 500 character limit."}), 400

    # 2. Validate conversation ownership and active status
    db = get_db()
    cursor = db.cursor(dictionary=True)

    cursor.execute("""
        SELECT 
            c.id, c.user_id, c.scenario_id, c.status,
            s.title AS scenario_title, s.ai_role_prompt,
            l.level_number, l.title AS level_title,
            p.native_language
        FROM conversations c
        JOIN scenarios s ON c.scenario_id = s.id
        JOIN levels l ON s.level_id = l.id
        JOIN profiles p ON p.user_id = c.user_id
        WHERE c.id = %s
    """, (conversation_id,))
    conversation = cursor.fetchone()

    if not conversation or conversation['user_id'] != user_id:
        cursor.close()
        return jsonify({"error": "Conversation not found or unauthorized access."}), 404

    if conversation['status'] != 'active':
        cursor.close()
        return jsonify({"error": "This conversation is completed and cannot accept new messages."}), 400

    # 3. Fetch the last 10 messages for conversation history
    cursor.execute("""
        SELECT sender, content
        FROM messages
        WHERE conversation_id = %s
        ORDER BY id DESC
        LIMIT 10
    """, (conversation_id,))
    raw_history = cursor.fetchall()
    history = list(reversed(raw_history))

    # 4. Call Gemini AI Service (User message is NOT saved yet)
    ai_result = get_ai_turn(
        ai_role_prompt=conversation['ai_role_prompt'],
        level_title=conversation['level_title'],
        native_language=conversation['native_language'],
        history=history,
        user_message=user_message
    )

    # If the AI call fails, return friendly JSON error; DB remains untouched
    if not ai_result.get('success'):
        cursor.close()
        return jsonify({"error": ai_result.get('error', 'AI partner was unable to reply. Please try again.')}), 500

    # 5. Atomically persist conversation turn to database
    try:
        # a. Insert User Message
        cursor.execute("""
            INSERT INTO messages (conversation_id, sender, content)
            VALUES (%s, 'user', %s)
        """, (conversation_id, user_message))
        user_msg_id = cursor.lastrowid

        # b. Insert AI Partner Message
        cursor.execute("""
            INSERT INTO messages (conversation_id, sender, content)
            VALUES (%s, 'ai', %s)
        """, (conversation_id, ai_result['ai_reply']))
        ai_msg_id = cursor.lastrowid

        # c. Insert Feedback linked to the User Message
        cursor.execute("""
            INSERT INTO feedback (message_id, corrected_sentence, explanation, native_explanation)
            VALUES (%s, %s, %s, %s)
        """, (
            user_msg_id,
            ai_result['corrected_sentence'],
            ai_result['explanation'],
            ai_result['native_explanation']
        ))

        # d. If mistake identified, insert into mistakes table
        if ai_result['has_mistake']:
            valid_types = ['grammar', 'vocabulary', 'sentence', 'fluency']
            mistake_type = ai_result['mistake_type'] if ai_result['mistake_type'] in valid_types else 'grammar'

            cursor.execute("""
                INSERT INTO mistakes (user_id, conversation_id, mistake_type, original_text, corrected_text)
                VALUES (%s, %s, %s, %s, %s)
            """, (
                user_id,
                conversation_id,
                mistake_type,
                user_message,
                ai_result['corrected_sentence']
            ))

        db.commit()

        # Return comprehensive JSON payload to the front-end chat client
        return jsonify({
            "success": True,
            "user_message_id": user_msg_id,
            "ai_message_id": ai_msg_id,
            "ai_reply": ai_result['ai_reply'],
            "has_mistake": ai_result['has_mistake'],
            "corrected_sentence": ai_result['corrected_sentence'],
            "explanation": ai_result['explanation'],
            "native_explanation": ai_result['native_explanation'],
            "mistake_type": ai_result['mistake_type']
        })

    except Exception as db_err:
        db.rollback()
        print(f"[DB Error during chat commit]: {db_err}")
        return jsonify({"error": "Failed to save chat turn into database. Please try again."}), 500
    finally:
        cursor.close()
