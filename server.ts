import "dotenv/config";
import http from "node:http";
import path from "node:path";
import express from "express";
import { WebSocketServer, WebSocket } from "ws";
import { LiveServerMessage, Modality } from "@google/genai";
import { db, initDatabase } from "./server/db.ts";
import {
  authRateLimiter,
  clearSessionCookie,
  extractAuthFromIncoming,
  hashPassword,
  requireAuth,
  setSessionCookie,
  signSessionToken,
  verifyPassword,
} from "./server/auth.ts";
import { ai, evaluateLearnerTurn, synthesizeSpeech } from "./server/gemini.ts";

const NATIVE_LANGUAGES = [
  "Tamil",
  "Hindi",
  "Telugu",
  "Malayalam",
  "Kannada",
  "Other",
] as const;

const BACKGROUNDS = [
  "School student",
  "College student",
  "Job seeker",
  "Working professional",
] as const;

const GOALS = [
  "Daily conversation",
  "Academic communication",
  "Workplace communication",
  "Interview preparation",
] as const;

initDatabase();

const app = express();
app.set("trust proxy", true);
app.use(express.json({ limit: "1mb" }));

// -----------------------------------------------------------------------------
// Authentication Routes
// -----------------------------------------------------------------------------

app.post("/api/auth/register", authRateLimiter, (req, res) => {
  const name = String(req.body?.name ?? "").trim();
  const email = String(req.body?.email ?? "").trim().toLowerCase();
  const password = String(req.body?.password ?? "");

  if (name.length < 2 || name.length > 80) {
    res.status(400).json({ error: "Name must be between 2 and 80 characters." });
    return;
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email) || email.length > 191) {
    res.status(400).json({ error: "Please enter a valid email address." });
    return;
  }
  if (password.length < 8 || password.length > 128) {
    res
      .status(400)
      .json({ error: "Password must be between 8 and 128 characters." });
    return;
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    res.status(400).json({
      error: "Password must contain at least one letter and one number.",
    });
    return;
  }

  const existing = db
    .prepare("SELECT id FROM users WHERE email = ?")
    .get(email);
  if (existing) {
    res
      .status(409)
      .json({ error: "An account with this email address already exists." });
    return;
  }

  const passwordHash = hashPassword(password);
  const insert = db
    .prepare(
      "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'user')"
    )
    .run(name, email, passwordHash);

  const user = {
    id: Number(insert.lastInsertRowid),
    name,
    email,
    role: "user" as const,
  };

  const token = signSessionToken(user);
  setSessionCookie(res, token);

  res.status(201).json({
    token,
    user,
    hasProfile: false,
  });
});

app.post("/api/auth/login", authRateLimiter, (req, res) => {
  const email = String(req.body?.email ?? "").trim().toLowerCase();
  const password = String(req.body?.password ?? "");

  if (!email || !password) {
    res.status(400).json({ error: "Please provide both email and password." });
    return;
  }

  const userRow = db
    .prepare(
      "SELECT id, name, email, password_hash, role FROM users WHERE email = ?"
    )
    .get(email) as
    | {
        id: number;
        name: string;
        email: string;
        password_hash: string;
        role: "user" | "admin";
      }
    | undefined;

  if (!userRow || !verifyPassword(password, userRow.password_hash)) {
    res.status(401).json({ error: "Invalid email or password." });
    return;
  }

  const user = {
    id: userRow.id,
    name: userRow.name,
    email: userRow.email,
    role: userRow.role,
  };

  const profile = db
    .prepare(
      "SELECT native_language, background, goal, current_level_id FROM profiles WHERE user_id = ?"
    )
    .get(user.id);

  const token = signSessionToken(user);
  setSessionCookie(res, token);

  res.json({
    token,
    user,
    hasProfile: Boolean(profile),
    profile: profile ?? null,
  });
});

app.post("/api/auth/logout", (_req, res) => {
  clearSessionCookie(res);
  res.json({ success: true });
});

app.get("/api/auth/me", (req, res) => {
  const user = extractAuthFromIncoming(req);
  if (!user) {
    res.json({ authenticated: false, user: null, profile: null });
    return;
  }
  const profile = db
    .prepare(
      `SELECT p.native_language, p.background, p.goal, p.current_level_id,
              l.level_number, l.title AS level_title
       FROM profiles p
       LEFT JOIN levels l ON p.current_level_id = l.id
       WHERE p.user_id = ?`
    )
    .get(user.id);

  // Refresh bearer token in memory for active session
  const token = signSessionToken(user);

  res.json({
    authenticated: true,
    token,
    user,
    hasProfile: Boolean(profile),
    profile: profile ?? null,
  });
});

// -----------------------------------------------------------------------------
// Learner Profile Routes
// -----------------------------------------------------------------------------

app.post("/api/profile/setup", requireAuth, (req, res) => {
  const userId = req.user!.id;
  const nativeLanguage = String(req.body?.native_language ?? "").trim();
  const background = String(req.body?.background ?? "").trim();
  const goal = String(req.body?.goal ?? "").trim();

  if (
    !NATIVE_LANGUAGES.includes(
      nativeLanguage as (typeof NATIVE_LANGUAGES)[number]
    )
  ) {
    res.status(400).json({ error: "Invalid native language selected." });
    return;
  }
  if (!BACKGROUNDS.includes(background as (typeof BACKGROUNDS)[number])) {
    res.status(400).json({ error: "Invalid background selected." });
    return;
  }
  if (!GOALS.includes(goal as (typeof GOALS)[number])) {
    res.status(400).json({ error: "Invalid learning goal selected." });
    return;
  }

  const existing = db
    .prepare("SELECT id FROM profiles WHERE user_id = ?")
    .get(userId);
  if (existing) {
    res.status(409).json({ error: "Profile has already been created." });
    return;
  }

  const levelOne = db
    .prepare("SELECT id FROM levels WHERE level_number = 1")
    .get() as { id: number } | undefined;
  const levelOneId = levelOne?.id ?? 1;

  const allLevels = db
    .prepare("SELECT id, level_number FROM levels ORDER BY level_number ASC")
    .all() as { id: number; level_number: number }[];

  db.exec("BEGIN");
  try {
    db.prepare(
      `INSERT INTO profiles (user_id, native_language, background, goal, current_level_id)
       VALUES (?, ?, ?, ?, ?)`
    ).run(userId, nativeLanguage, background, goal, levelOneId);

    const insertProgress = db.prepare(`
      INSERT INTO progress (user_id, level_id, status)
      VALUES (?, ?, ?)
      ON CONFLICT(user_id, level_id) DO UPDATE SET status = excluded.status
    `);
    for (const lvl of allLevels) {
      insertProgress.run(
        userId,
        lvl.id,
        lvl.level_number === 1 ? "unlocked" : "locked"
      );
    }
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  const profile = db
    .prepare(
      `SELECT p.native_language, p.background, p.goal, p.current_level_id,
              l.level_number, l.title AS level_title
       FROM profiles p
       LEFT JOIN levels l ON p.current_level_id = l.id
       WHERE p.user_id = ?`
    )
    .get(userId);

  res.status(201).json({ profile });
});

app.put("/api/profile", requireAuth, (req, res) => {
  const userId = req.user!.id;
  const nativeLanguage = String(req.body?.native_language ?? "").trim();
  const background = String(req.body?.background ?? "").trim();
  const goal = String(req.body?.goal ?? "").trim();

  if (
    !NATIVE_LANGUAGES.includes(
      nativeLanguage as (typeof NATIVE_LANGUAGES)[number]
    ) ||
    !BACKGROUNDS.includes(background as (typeof BACKGROUNDS)[number]) ||
    !GOALS.includes(goal as (typeof GOALS)[number])
  ) {
    res.status(400).json({ error: "Invalid profile option submitted." });
    return;
  }

  const updated = db
    .prepare(
      `UPDATE profiles
       SET native_language = ?, background = ?, goal = ?
       WHERE user_id = ?`
    )
    .run(nativeLanguage, background, goal, userId);

  if (updated.changes === 0) {
    res.status(404).json({ error: "Profile not found. Complete setup first." });
    return;
  }

  const profile = db
    .prepare(
      `SELECT p.native_language, p.background, p.goal, p.current_level_id,
              l.level_number, l.title AS level_title
       FROM profiles p
       LEFT JOIN levels l ON p.current_level_id = l.id
       WHERE p.user_id = ?`
    )
    .get(userId);

  res.json({ profile });
});

// -----------------------------------------------------------------------------
// Curriculum & Dashboard Routes
// -----------------------------------------------------------------------------

app.get("/api/dashboard", requireAuth, (req, res) => {
  const userId = req.user!.id;
  const profile = db
    .prepare(
      `SELECT u.name, u.email, p.native_language, p.background, p.goal, p.current_level_id
       FROM users u
       JOIN profiles p ON u.id = p.user_id
       WHERE u.id = ?`
    )
    .get(userId);

  if (!profile) {
    res.status(404).json({ error: "Profile setup required." });
    return;
  }

  const levels = db
    .prepare(
      `SELECT
        l.id,
        l.level_number,
        l.title,
        l.description,
        COALESCE(pr.status, 'locked') AS status,
        COUNT(DISTINCT s.id) AS scenario_count,
        COUNT(DISTINCT CASE WHEN c.status = 'completed' THEN s.id END) AS completed_scenarios
       FROM levels l
       LEFT JOIN progress pr ON l.id = pr.level_id AND pr.user_id = ?
       LEFT JOIN scenarios s ON l.id = s.level_id
       LEFT JOIN conversations c ON c.scenario_id = s.id AND c.user_id = ?
       GROUP BY l.id, l.level_number, l.title, l.description, pr.status
       ORDER BY l.level_number ASC`
    )
    .all(userId, userId) as Array<{
    id: number;
    level_number: number;
    title: string;
    description: string;
    status: "locked" | "unlocked" | "completed";
    scenario_count: number;
    completed_scenarios: number;
  }>;

  const stats = db
    .prepare(
      `SELECT
         (SELECT COUNT(*) FROM conversations WHERE user_id = ?) AS total_sessions,
         (SELECT COUNT(*) FROM messages m JOIN conversations c ON m.conversation_id = c.id WHERE c.user_id = ? AND m.sender = 'user') AS total_turns,
         (SELECT COUNT(*) FROM messages m JOIN conversations c ON m.conversation_id = c.id WHERE c.user_id = ? AND m.sender = 'user' AND m.input_mode = 'voice') AS voice_turns,
         (SELECT COUNT(*) FROM mistakes WHERE user_id = ?) AS total_mistakes`
    )
    .get(userId, userId, userId, userId);

  const totalLevels = levels.length || 5;
  const completedLevels = levels.filter((l) => l.status === "completed").length;
  const completionPercentage = Math.round((completedLevels / totalLevels) * 100);

  res.json({
    profile,
    levels,
    totalLevels,
    completedLevels,
    completionPercentage,
    stats,
  });
});

app.get("/api/levels/:levelId", requireAuth, (req, res) => {
  const userId = req.user!.id;
  const levelId = Number(req.params.levelId);
  if (!Number.isInteger(levelId) || levelId <= 0) {
    res.status(400).json({ error: "Invalid level ID." });
    return;
  }

  const level = db
    .prepare("SELECT id, level_number, title, description FROM levels WHERE id = ?")
    .get(levelId) as
    | { id: number; level_number: number; title: string; description: string }
    | undefined;
  if (!level) {
    res.status(404).json({ error: "Level not found." });
    return;
  }

  const prog = db
    .prepare("SELECT status FROM progress WHERE user_id = ? AND level_id = ?")
    .get(userId, levelId) as { status: string } | undefined;
  const levelStatus = prog?.status ?? "locked";
  if (levelStatus === "locked") {
    res.status(403).json({
      error: `Level ${level.level_number} (${level.title}) is locked. Complete an earlier level first.`,
    });
    return;
  }

  const scenarios = db
    .prepare(
      `SELECT
         s.id, s.level_id, s.title, s.description, s.ai_role_prompt, s.opening_message,
         (SELECT c.id FROM conversations c WHERE c.scenario_id = s.id AND c.user_id = ? AND c.status = 'active' ORDER BY c.id DESC LIMIT 1) AS active_conversation_id,
         (SELECT COUNT(*) FROM conversations c WHERE c.scenario_id = s.id AND c.user_id = ? AND c.status = 'completed') AS completed_count
       FROM scenarios s
       WHERE s.level_id = ?
       ORDER BY s.id ASC`
    )
    .all(userId, userId, levelId);

  res.json({ level, levelStatus, scenarios });
});

app.get("/api/mistakes", requireAuth, (req, res) => {
  const userId = req.user!.id;
  const typeFilter = String(req.query.type ?? "").trim().toLowerCase();
  const validTypes = ["grammar", "vocabulary", "sentence", "fluency"];

  let rows;
  if (validTypes.includes(typeFilter)) {
    rows = db
      .prepare(
        `SELECT m.id, m.conversation_id, m.mistake_type, m.original_text, m.corrected_text,
                m.explanation, m.native_explanation, m.created_at,
                s.title AS scenario_title, l.level_number
         FROM mistakes m
         JOIN conversations c ON m.conversation_id = c.id
         JOIN scenarios s ON c.scenario_id = s.id
         JOIN levels l ON s.level_id = l.id
         WHERE m.user_id = ? AND m.mistake_type = ?
         ORDER BY m.id DESC
         LIMIT 100`
      )
      .all(userId, typeFilter);
  } else {
    rows = db
      .prepare(
        `SELECT m.id, m.conversation_id, m.mistake_type, m.original_text, m.corrected_text,
                m.explanation, m.native_explanation, m.created_at,
                s.title AS scenario_title, l.level_number
         FROM mistakes m
         JOIN conversations c ON m.conversation_id = c.id
         JOIN scenarios s ON c.scenario_id = s.id
         JOIN levels l ON s.level_id = l.id
         WHERE m.user_id = ?
         ORDER BY m.id DESC
         LIMIT 100`
      )
      .all(userId);
  }

  res.json({ mistakes: rows });
});

// -----------------------------------------------------------------------------
// Chat & Practice Routes
// -----------------------------------------------------------------------------

app.post("/api/chat/start", requireAuth, (req, res) => {
  const userId = req.user!.id;
  const scenarioId = Number(req.body?.scenarioId);
  if (!Number.isInteger(scenarioId) || scenarioId <= 0) {
    res.status(400).json({ error: "Invalid scenario ID." });
    return;
  }

  const profile = db
    .prepare("SELECT id FROM profiles WHERE user_id = ?")
    .get(userId);
  if (!profile) {
    res.status(400).json({ error: "Please complete your profile setup first." });
    return;
  }

  const scenario = db
    .prepare("SELECT id, level_id, opening_message FROM scenarios WHERE id = ?")
    .get(scenarioId) as
    | { id: number; level_id: number; opening_message: string }
    | undefined;
  if (!scenario) {
    res.status(404).json({ error: "Scenario not found." });
    return;
  }

  const prog = db
    .prepare("SELECT status FROM progress WHERE user_id = ? AND level_id = ?")
    .get(userId, scenario.level_id) as { status: string } | undefined;
  if (!prog || prog.status === "locked") {
    res.status(403).json({ error: "This scenario's level is currently locked." });
    return;
  }

  db.exec("BEGIN");
  try {
    const convInsert = db
      .prepare(
        "INSERT INTO conversations (user_id, scenario_id, status) VALUES (?, ?, 'active')"
      )
      .run(userId, scenario.id);
    const conversationId = Number(convInsert.lastInsertRowid);

    db.prepare(
      "INSERT INTO messages (conversation_id, sender, content, input_mode) VALUES (?, 'ai', ?, 'text')"
    ).run(conversationId, scenario.opening_message);

    db.exec("COMMIT");
    res.status(201).json({ conversationId });
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
});

app.get("/api/chat/:conversationId", requireAuth, (req, res) => {
  const userId = req.user!.id;
  const conversationId = Number(req.params.conversationId);
  if (!Number.isInteger(conversationId) || conversationId <= 0) {
    res.status(400).json({ error: "Invalid conversation ID." });
    return;
  }

  const conversation = db
    .prepare(
      `SELECT
         c.id, c.user_id, c.scenario_id, c.status, c.started_at, c.completed_at,
         s.title AS scenario_title, s.description AS scenario_desc, s.ai_role_prompt,
         l.id AS level_id, l.level_number, l.title AS level_title,
         p.native_language
       FROM conversations c
       JOIN scenarios s ON c.scenario_id = s.id
       JOIN levels l ON s.level_id = l.id
       JOIN profiles p ON p.user_id = c.user_id
       WHERE c.id = ?`
    )
    .get(conversationId) as
    | {
        id: number;
        user_id: number;
        scenario_id: number;
        status: string;
        started_at: string;
        completed_at: string | null;
        scenario_title: string;
        scenario_desc: string;
        ai_role_prompt: string;
        level_id: number;
        level_number: number;
        level_title: string;
        native_language: string;
      }
    | undefined;

  if (!conversation || conversation.user_id !== userId) {
    res.status(404).json({ error: "Conversation not found." });
    return;
  }

  const messages = db
    .prepare(
      `SELECT
         m.id AS message_id,
         m.conversation_id,
         m.sender,
         m.content,
         m.input_mode,
         m.created_at,
         f.id AS feedback_id,
         f.corrected_sentence,
         f.explanation,
         f.native_explanation,
         f.mistake_type
       FROM messages m
       LEFT JOIN feedback f ON m.id = f.message_id
       WHERE m.conversation_id = ?
       ORDER BY m.id ASC`
    )
    .all(conversationId) as Array<{
    message_id: number;
    conversation_id: number;
    sender: "user" | "ai";
    content: string;
    input_mode: "text" | "voice";
    created_at: string;
    feedback_id: number | null;
    corrected_sentence: string | null;
    explanation: string | null;
    native_explanation: string | null;
    mistake_type: string | null;
  }>;

  const formattedMessages = messages.map((m) => ({
    ...m,
    has_mistake: Boolean(
      m.sender === "user" && m.feedback_id && m.explanation?.trim()
    ),
  }));

  res.json({
    conversation,
    messages: formattedMessages,
  });
});

app.post("/api/chat/:conversationId/send", requireAuth, async (req, res) => {
  const userId = req.user!.id;
  const conversationId = Number(req.params.conversationId);
  const userMessage = String(req.body?.message ?? "").trim();
  const inputMode = req.body?.inputMode === "voice" ? "voice" : "text";

  if (!Number.isInteger(conversationId) || conversationId <= 0) {
    res.status(400).json({ error: "Invalid conversation ID." });
    return;
  }
  if (!userMessage) {
    res.status(400).json({ error: "Message text cannot be empty." });
    return;
  }
  if (userMessage.length > 500) {
    res
      .status(400)
      .json({ error: "Message exceeds the 500 character limit." });
    return;
  }

  const conversation = db
    .prepare(
      `SELECT
         c.id, c.user_id, c.scenario_id, c.status,
         s.title AS scenario_title, s.ai_role_prompt,
         l.level_number, l.title AS level_title,
         p.native_language
       FROM conversations c
       JOIN scenarios s ON c.scenario_id = s.id
       JOIN levels l ON s.level_id = l.id
       JOIN profiles p ON p.user_id = c.user_id
       WHERE c.id = ?`
    )
    .get(conversationId) as
    | {
        id: number;
        user_id: number;
        scenario_id: number;
        status: string;
        scenario_title: string;
        ai_role_prompt: string;
        level_number: number;
        level_title: string;
        native_language: string;
      }
    | undefined;

  if (!conversation || conversation.user_id !== userId) {
    res.status(404).json({ error: "Conversation not found." });
    return;
  }
  if (conversation.status !== "active") {
    res.status(400).json({
      error: "This conversation is completed and cannot accept new messages.",
    });
    return;
  }

  const rawHistory = db
    .prepare(
      `SELECT sender, content
       FROM messages
       WHERE conversation_id = ?
       ORDER BY id DESC
       LIMIT 10`
    )
    .all(conversationId) as Array<{ sender: "user" | "ai"; content: string }>;
  const history = rawHistory.reverse();

  try {
    const aiResult = await evaluateLearnerTurn({
      aiRolePrompt: conversation.ai_role_prompt,
      levelTitle: conversation.level_title,
      nativeLanguage: conversation.native_language,
      history,
      userMessage,
    });

    db.exec("BEGIN");
    let userMsgId: number;
    let aiMsgId: number;
    try {
      const userInsert = db
        .prepare(
          "INSERT INTO messages (conversation_id, sender, content, input_mode) VALUES (?, 'user', ?, ?)"
        )
        .run(conversationId, userMessage, inputMode);
      userMsgId = Number(userInsert.lastInsertRowid);

      const aiInsert = db
        .prepare(
          "INSERT INTO messages (conversation_id, sender, content, input_mode) VALUES (?, 'ai', ?, 'text')"
        )
        .run(conversationId, aiResult.ai_reply);
      aiMsgId = Number(aiInsert.lastInsertRowid);

      db.prepare(
        `INSERT INTO feedback (message_id, corrected_sentence, explanation, native_explanation, mistake_type)
         VALUES (?, ?, ?, ?, ?)`
      ).run(
        userMsgId,
        aiResult.corrected_sentence,
        aiResult.explanation,
        aiResult.native_explanation,
        aiResult.mistake_type
      );

      if (aiResult.has_mistake && aiResult.mistake_type !== "none") {
        db.prepare(
          `INSERT INTO mistakes (user_id, conversation_id, mistake_type, original_text, corrected_text, explanation, native_explanation)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        ).run(
          userId,
          conversationId,
          aiResult.mistake_type,
          userMessage,
          aiResult.corrected_sentence,
          aiResult.explanation,
          aiResult.native_explanation
        );
      }
      db.exec("COMMIT");
    } catch (dbErr) {
      db.exec("ROLLBACK");
      throw dbErr;
    }

    res.json({
      success: true,
      user_message_id: userMsgId,
      ai_message_id: aiMsgId,
      ai_reply: aiResult.ai_reply,
      has_mistake: aiResult.has_mistake,
      corrected_sentence: aiResult.corrected_sentence,
      explanation: aiResult.explanation,
      native_explanation: aiResult.native_explanation,
      mistake_type: aiResult.mistake_type,
    });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "The AI partner could not respond right now. Please try again.";
    res.status(502).json({ error: message });
  }
});

// Save a live-voice turn (spoken via Gemini Live audio session) and evaluate feedback
app.post(
  "/api/chat/:conversationId/voice-turn",
  requireAuth,
  async (req, res) => {
    const userId = req.user!.id;
    const conversationId = Number(req.params.conversationId);
    const userTranscript = String(req.body?.userTranscript ?? "").trim();
    const aiTranscript = String(req.body?.aiTranscript ?? "").trim();

    if (!Number.isInteger(conversationId) || conversationId <= 0) {
      res.status(400).json({ error: "Invalid conversation ID." });
      return;
    }
    if (!userTranscript) {
      res.status(400).json({ error: "Empty voice transcript." });
      return;
    }

    const conversation = db
      .prepare(
        `SELECT
           c.id, c.user_id, c.status,
           s.ai_role_prompt,
           l.title AS level_title,
           p.native_language
         FROM conversations c
         JOIN scenarios s ON c.scenario_id = s.id
         JOIN levels l ON s.level_id = l.id
         JOIN profiles p ON p.user_id = c.user_id
         WHERE c.id = ?`
      )
      .get(conversationId) as
      | {
          id: number;
          user_id: number;
          status: string;
          ai_role_prompt: string;
          level_title: string;
          native_language: string;
        }
      | undefined;

    if (!conversation || conversation.user_id !== userId) {
      res.status(404).json({ error: "Conversation not found." });
      return;
    }
    if (conversation.status !== "active") {
      res.status(400).json({ error: "Conversation is already completed." });
      return;
    }

    const rawHistory = db
      .prepare(
        `SELECT sender, content
         FROM messages
         WHERE conversation_id = ?
         ORDER BY id DESC
         LIMIT 10`
      )
      .all(conversationId) as Array<{ sender: "user" | "ai"; content: string }>;

    try {
      const evaluation = await evaluateLearnerTurn({
        aiRolePrompt: conversation.ai_role_prompt,
        levelTitle: conversation.level_title,
        nativeLanguage: conversation.native_language,
        history: rawHistory.reverse(),
        userMessage: userTranscript.slice(0, 500),
      });

      const finalAiReply = aiTranscript || evaluation.ai_reply;

      db.exec("BEGIN");
      let userMsgId: number;
      let aiMsgId: number;
      try {
        const userInsert = db
          .prepare(
            "INSERT INTO messages (conversation_id, sender, content, input_mode) VALUES (?, 'user', ?, 'voice')"
          )
          .run(conversationId, userTranscript.slice(0, 500));
        userMsgId = Number(userInsert.lastInsertRowid);

        const aiInsert = db
          .prepare(
            "INSERT INTO messages (conversation_id, sender, content, input_mode) VALUES (?, 'ai', ?, 'voice')"
          )
          .run(conversationId, finalAiReply);
        aiMsgId = Number(aiInsert.lastInsertRowid);

        db.prepare(
          `INSERT INTO feedback (message_id, corrected_sentence, explanation, native_explanation, mistake_type)
           VALUES (?, ?, ?, ?, ?)`
        ).run(
          userMsgId,
          evaluation.corrected_sentence,
          evaluation.explanation,
          evaluation.native_explanation,
          evaluation.mistake_type
        );

        if (evaluation.has_mistake && evaluation.mistake_type !== "none") {
          db.prepare(
            `INSERT INTO mistakes (user_id, conversation_id, mistake_type, original_text, corrected_text, explanation, native_explanation)
             VALUES (?, ?, ?, ?, ?, ?, ?)`
          ).run(
            userId,
            conversationId,
            evaluation.mistake_type,
            userTranscript.slice(0, 500),
            evaluation.corrected_sentence,
            evaluation.explanation,
            evaluation.native_explanation
          );
        }
        db.exec("COMMIT");
      } catch (dbErr) {
        db.exec("ROLLBACK");
        throw dbErr;
      }

      res.json({
        success: true,
        user_message_id: userMsgId,
        ai_message_id: aiMsgId,
        ai_reply: finalAiReply,
        has_mistake: evaluation.has_mistake,
        corrected_sentence: evaluation.corrected_sentence,
        explanation: evaluation.explanation,
        native_explanation: evaluation.native_explanation,
        mistake_type: evaluation.mistake_type,
      });
    } catch (err) {
      res.status(502).json({
        error:
          err instanceof Error
            ? err.message
            : "Could not save live voice feedback.",
      });
    }
  }
);

app.post("/api/chat/:conversationId/complete", requireAuth, (req, res) => {
  const userId = req.user!.id;
  const conversationId = Number(req.params.conversationId);
  if (!Number.isInteger(conversationId) || conversationId <= 0) {
    res.status(400).json({ error: "Invalid conversation ID." });
    return;
  }

  const conversation = db
    .prepare(
      `SELECT c.id, c.user_id, c.status, s.level_id, l.level_number
       FROM conversations c
       JOIN scenarios s ON c.scenario_id = s.id
       JOIN levels l ON s.level_id = l.id
       WHERE c.id = ?`
    )
    .get(conversationId) as
    | {
        id: number;
        user_id: number;
        status: string;
        level_id: number;
        level_number: number;
      }
    | undefined;

  if (!conversation || conversation.user_id !== userId) {
    res.status(404).json({ error: "Conversation not found." });
    return;
  }

  const userTurnCount = db
    .prepare(
      "SELECT COUNT(*) AS cnt FROM messages WHERE conversation_id = ? AND sender = 'user'"
    )
    .get(conversationId) as { cnt: number };

  if (userTurnCount.cnt < 1) {
    res.status(400).json({
      error: "Send or speak at least one response before completing this session.",
    });
    return;
  }

  let unlockedNextLevel: number | null = null;
  db.exec("BEGIN");
  try {
    db.prepare(
      "UPDATE conversations SET status = 'completed', completed_at = CURRENT_TIMESTAMP WHERE id = ?"
    ).run(conversationId);

    db.prepare(
      `UPDATE progress
       SET status = 'completed', completed_at = COALESCE(completed_at, CURRENT_TIMESTAMP)
       WHERE user_id = ? AND level_id = ?`
    ).run(userId, conversation.level_id);

    const nextLevel = db
      .prepare("SELECT id, level_number FROM levels WHERE level_number = ?")
      .get(conversation.level_number + 1) as
      | { id: number; level_number: number }
      | undefined;

    if (nextLevel) {
      const nextProg = db
        .prepare("SELECT status FROM progress WHERE user_id = ? AND level_id = ?")
        .get(userId, nextLevel.id) as { status: string } | undefined;
      if (!nextProg || nextProg.status === "locked") {
        db.prepare(
          `INSERT INTO progress (user_id, level_id, status)
           VALUES (?, ?, 'unlocked')
           ON CONFLICT(user_id, level_id) DO UPDATE SET status = 'unlocked'`
        ).run(userId, nextLevel.id);

        db.prepare(
          "UPDATE profiles SET current_level_id = ? WHERE user_id = ?"
        ).run(nextLevel.id, userId);

        unlockedNextLevel = nextLevel.level_number;
      }
    }
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  res.json({
    success: true,
    unlockedNextLevel,
  });
});

// -----------------------------------------------------------------------------
// Text-to-Speech Pronunciation Route
// -----------------------------------------------------------------------------

app.post("/api/tts", requireAuth, async (req, res) => {
  const text = String(req.body?.text ?? "").trim();
  if (!text || text.length > 600) {
    res
      .status(400)
      .json({ error: "Text must be between 1 and 600 characters." });
    return;
  }

  try {
    const audioBase64 = await synthesizeSpeech(text, "Zephyr");
    res.json({ audioBase64, mimeType: "audio/wav" });
  } catch (err) {
    res.status(502).json({
      error:
        err instanceof Error
          ? err.message
          : "Unable to synthesize speech right now.",
    });
  }
});

// -----------------------------------------------------------------------------
// HTTP Server + WebSocket Real-Time Voice Recognition & Live Partner
// -----------------------------------------------------------------------------

const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true });

server.on("upgrade", (req, socket, head) => {
  const url = new URL(req.url ?? "/", `http://${req.headers.host || "localhost"}`);
  const pathname = url.pathname;

  if (pathname !== "/ws/transcribe" && pathname !== "/ws/live-partner") {
    return;
  }

  const token = url.searchParams.get("token");
  const user = extractAuthFromIncoming(req, token);
  if (!user) {
    socket.write("HTTP/1.1 401 Unauthorized\r\n\r\n");
    socket.destroy();
    return;
  }

  wss.handleUpgrade(req, socket, head, (ws) => {
    wss.emit("connection", ws, req, user, url);
  });
});

wss.on(
  "connection",
  async (
    clientWs: WebSocket,
    _req: http.IncomingMessage,
    user: { id: number; name: string },
    url: URL
  ) => {
    if (!process.env.GEMINI_API_KEY) {
      clientWs.send(
        JSON.stringify({
          type: "error",
          error:
            "GEMINI_API_KEY is not configured on the server environment.",
        })
      );
      clientWs.close();
      return;
    }

    const mode = url.pathname;
    let liveSession: Awaited<ReturnType<typeof ai.live.connect>> | null = null;
    let closed = false;

    const cleanup = () => {
      if (closed) return;
      closed = true;
      try {
        liveSession?.close();
      } catch {
        // ignore close error
      }
    };

    clientWs.on("close", cleanup);
    clientWs.on("error", cleanup);

    try {
      if (mode === "/ws/transcribe") {
        // Dedicated Real-Time Speech-to-Text Recognition (gemini-3.5-transcribe-live)
        liveSession = await ai.live.connect({
          model: "gemini-3.5-transcribe-live",
          config: {
            responseModalities: [Modality.TEXT],
            inputAudioTranscription: {
              languageCodes: ["en"],
            },
          },
          callbacks: {
            onopen: () => {
              if (clientWs.readyState === WebSocket.OPEN) {
                clientWs.send(JSON.stringify({ type: "ready" }));
              }
            },
            onmessage: (message: LiveServerMessage) => {
              if (clientWs.readyState !== WebSocket.OPEN) return;
              const content = message.serverContent;
              if (content?.interimInputTranscription?.text) {
                clientWs.send(
                  JSON.stringify({
                    type: "interim",
                    text: content.interimInputTranscription.text,
                  })
                );
              }
              if (content?.inputTranscription?.text) {
                clientWs.send(
                  JSON.stringify({
                    type: "final",
                    text: content.inputTranscription.text,
                  })
                );
              }
            },
            onerror: (err: unknown) => {
              if (clientWs.readyState === WebSocket.OPEN) {
                clientWs.send(
                  JSON.stringify({
                    type: "error",
                    error:
                      err instanceof Error
                        ? err.message
                        : "Live voice recognition error.",
                  })
                );
              }
            },
            onclose: () => {
              if (clientWs.readyState === WebSocket.OPEN) {
                clientWs.close();
              }
            },
          },
        });
      } else if (mode === "/ws/live-partner") {
        const conversationId = Number(url.searchParams.get("conversationId"));
        const conversation = db
          .prepare(
            `SELECT c.id, c.user_id, c.status, s.title AS scenario_title, s.ai_role_prompt,
                    l.title AS level_title
             FROM conversations c
             JOIN scenarios s ON c.scenario_id = s.id
             JOIN levels l ON s.level_id = l.id
             WHERE c.id = ?`
          )
          .get(conversationId) as
          | {
              id: number;
              user_id: number;
              status: string;
              scenario_title: string;
              ai_role_prompt: string;
              level_title: string;
            }
          | undefined;

        if (
          !conversation ||
          conversation.user_id !== user.id ||
          conversation.status !== "active"
        ) {
          clientWs.send(
            JSON.stringify({
              type: "error",
              error: "Active conversation not found or unauthorized.",
            })
          );
          clientWs.close();
          return;
        }

        const recentMsgs = db
          .prepare(
            "SELECT sender, content FROM messages WHERE conversation_id = ? ORDER BY id DESC LIMIT 6"
          )
          .all(conversationId) as Array<{ sender: string; content: string }>;
        const historySummary = recentMsgs
          .reverse()
          .map(
            (m) =>
              `${m.sender === "ai" ? "Partner" : "Learner"}: ${m.content}`
          )
          .join("\n");

        liveSession = await ai.live.connect({
          model: "gemini-3.8-live",
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: "Zephyr" },
              },
            },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            systemInstruction: `You are an encouraging English conversation partner in SPEAKUP.
Scenario: ${conversation.scenario_title} (${conversation.level_title}).
Persona: ${conversation.ai_role_prompt}
Keep your spoken replies natural, warm, and concise (1-3 sentences), always ending with an engaging question so the learner keeps practicing English.
Recent dialogue context:
${historySummary}`,
          },
          callbacks: {
            onopen: () => {
              if (clientWs.readyState === WebSocket.OPEN) {
                clientWs.send(JSON.stringify({ type: "ready" }));
              }
            },
            onmessage: (message: LiveServerMessage) => {
              if (clientWs.readyState !== WebSocket.OPEN) return;
              const content = message.serverContent;
              if (content?.inputTranscription?.text) {
                clientWs.send(
                  JSON.stringify({
                    type: "inputTranscript",
                    text: content.inputTranscription.text,
                  })
                );
              }
              if (content?.outputTranscription?.text) {
                clientWs.send(
                  JSON.stringify({
                    type: "outputTranscript",
                    text: content.outputTranscription.text,
                  })
                );
              }
              for (const part of content?.modelTurn?.parts ?? []) {
                if (part.inlineData?.data) {
                  clientWs.send(
                    JSON.stringify({
                      type: "audio",
                      data: part.inlineData.data,
                    })
                  );
                }
              }
              if (content?.interrupted) {
                clientWs.send(JSON.stringify({ type: "interrupted" }));
              }
              if (content?.turnComplete) {
                clientWs.send(JSON.stringify({ type: "turnComplete" }));
              }
            },
            onerror: (err: unknown) => {
              if (clientWs.readyState === WebSocket.OPEN) {
                clientWs.send(
                  JSON.stringify({
                    type: "error",
                    error:
                      err instanceof Error
                        ? err.message
                        : "Live voice partner error.",
                  })
                );
              }
            },
            onclose: () => {
              if (clientWs.readyState === WebSocket.OPEN) {
                clientWs.close();
              }
            },
          },
        });
      }

      clientWs.on("message", (raw) => {
        if (!liveSession || closed) return;
        try {
          const payload = JSON.parse(raw.toString()) as {
            audio?: string;
            text?: string;
          };
          if (payload.audio) {
            liveSession.sendRealtimeInput({
              audio: {
                data: payload.audio,
                mimeType: "audio/pcm;rate=16000",
              },
            });
          } else if (payload.text && mode === "/ws/live-partner") {
            liveSession.sendRealtimeInput({
              text: payload.text,
            });
          }
        } catch {
          // ignore malformed frame
        }
      });
    } catch (err) {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(
          JSON.stringify({
            type: "error",
            error:
              err instanceof Error
                ? err.message
                : "Could not initialize live voice connection.",
          })
        );
        clientWs.close();
      }
      cleanup();
    }
  }
);

// -----------------------------------------------------------------------------
// Vite Middleware (Dev) or Static Dist Serving (Production)
// -----------------------------------------------------------------------------

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: { server },
        hmr: process.env.DISABLE_HMR === "true" ? false : { server },
        watch: process.env.DISABLE_HMR === "true" ? null : {},
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`SPEAKUP server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
