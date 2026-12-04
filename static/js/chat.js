/**
 * SPEAKUP - Chat Interface Client Script
 * Handles real-time conversation messaging, loading states, DOM construction,
 * feedback rendering, and auto-scrolling with zero external dependencies.
 */

document.addEventListener('DOMContentLoaded', () => {
    const chatMessages = document.getElementById('chatMessages');
    const chatForm = document.getElementById('chatForm');
    const chatInput = document.getElementById('chatInput');
    const sendBtn = document.getElementById('sendBtn');
    const charCount = document.getElementById('charCount');
    const typingIndicator = document.getElementById('typingIndicator');
    const chatError = document.getElementById('chatError');
    const chatErrorMessage = document.getElementById('chatErrorMessage');
    const retryBtn = document.getElementById('retryBtn');

    if (!chatMessages || !chatInput || !sendBtn) {
        return;
    }

    const sendUrl = chatMessages.dataset.sendUrl;
    const nativeLanguage = chatMessages.dataset.nativeLanguage || 'Native';
    let lastFailedMessage = '';
    let isSubmitting = false;

    // -------------------------------------------------------------------------
    // 1. Auto-scroll helper
    // -------------------------------------------------------------------------
    function scrollToBottom() {
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    // Scroll to bottom immediately on initial load
    scrollToBottom();

    // -------------------------------------------------------------------------
    // 2. Loading state manager
    // -------------------------------------------------------------------------
    function setLoading(loading) {
        isSubmitting = loading;
        chatInput.disabled = loading;
        sendBtn.disabled = loading;

        if (loading) {
            // Hide previous errors and show animated typing indicator at the bottom
            chatError.style.display = 'none';
            chatMessages.appendChild(typingIndicator);
            typingIndicator.style.display = 'flex';
            scrollToBottom();
        } else {
            typingIndicator.style.display = 'none';
            chatInput.focus();
        }
    }

    // -------------------------------------------------------------------------
    // 3. Safe DOM Node Builders (Uses textContent to prevent XSS)
    // -------------------------------------------------------------------------
    function createUserTurnElement(userText, feedbackData) {
        const turnDiv = document.createElement('div');
        turnDiv.className = 'chat-turn chat-turn-user';

        const bubbleGroup = document.createElement('div');
        bubbleGroup.className = 'chat-bubble-group';

        // User speech bubble
        const userBubble = document.createElement('div');
        userBubble.className = 'chat-bubble chat-bubble-user';
        userBubble.textContent = userText;
        bubbleGroup.appendChild(userBubble);

        // Feedback card
        if (feedbackData) {
            if (feedbackData.has_mistake) {
                const feedbackCard = document.createElement('div');
                feedbackCard.className = 'feedback-card feedback-card-mistake';

                const headerDiv = document.createElement('div');
                headerDiv.className = 'feedback-header';
                const badge = document.createElement('span');
                badge.className = 'feedback-badge feedback-badge-mistake';
                badge.textContent = 'Language Feedback';
                headerDiv.appendChild(badge);
                feedbackCard.appendChild(headerDiv);

                const bodyDiv = document.createElement('div');
                bodyDiv.className = 'feedback-body';

                // Corrected line
                const pCorrected = document.createElement('p');
                pCorrected.className = 'feedback-line';
                const strongCorrected = document.createElement('strong');
                strongCorrected.textContent = 'Corrected: ';
                pCorrected.appendChild(strongCorrected);
                pCorrected.appendChild(document.createTextNode(`“${feedbackData.corrected_sentence}”`));
                bodyDiv.appendChild(pCorrected);

                // Explanation line
                if (feedbackData.explanation) {
                    const pWhy = document.createElement('p');
                    pWhy.className = 'feedback-line';
                    const strongWhy = document.createElement('strong');
                    strongWhy.textContent = 'Why: ';
                    pWhy.appendChild(strongWhy);
                    pWhy.appendChild(document.createTextNode(feedbackData.explanation));
                    bodyDiv.appendChild(pWhy);
                }

                // Native explanation line
                if (feedbackData.native_explanation) {
                    const pNative = document.createElement('p');
                    pNative.className = 'feedback-line feedback-native';
                    const strongNative = document.createElement('strong');
                    strongNative.textContent = `In ${nativeLanguage}: `;
                    pNative.appendChild(strongNative);
                    pNative.appendChild(document.createTextNode(feedbackData.native_explanation));
                    bodyDiv.appendChild(pNative);
                }

                feedbackCard.appendChild(bodyDiv);
                bubbleGroup.appendChild(feedbackCard);
            } else {
                // No mistake note
                const goodCard = document.createElement('div');
                goodCard.className = 'feedback-card feedback-card-good';

                const checkIcon = document.createElement('span');
                checkIcon.className = 'feedback-good-icon';
                checkIcon.textContent = '✓';

                const textSpan = document.createElement('span');
                textSpan.className = 'feedback-good-text';
                textSpan.textContent = 'Looks good! Great job.';

                goodCard.appendChild(checkIcon);
                goodCard.appendChild(textSpan);
                bubbleGroup.appendChild(goodCard);
            }
        }

        turnDiv.appendChild(bubbleGroup);

        const avatar = document.createElement('div');
        avatar.className = 'chat-avatar';
        avatar.title = 'You';
        avatar.textContent = '👤';
        turnDiv.appendChild(avatar);

        return turnDiv;
    }

    function createAITurnElement(aiReplyText) {
        const turnDiv = document.createElement('div');
        turnDiv.className = 'chat-turn chat-turn-ai';

        const avatar = document.createElement('div');
        avatar.className = 'chat-avatar';
        avatar.title = 'AI Partner';
        avatar.textContent = '🤖';
        turnDiv.appendChild(avatar);

        const bubbleGroup = document.createElement('div');
        bubbleGroup.className = 'chat-bubble-group';

        const aiBubble = document.createElement('div');
        aiBubble.className = 'chat-bubble chat-bubble-ai';
        aiBubble.textContent = aiReplyText;
        bubbleGroup.appendChild(aiBubble);

        turnDiv.appendChild(bubbleGroup);
        return turnDiv;
    }

    // -------------------------------------------------------------------------
    // 4. Send Message Handler via fetch()
    // -------------------------------------------------------------------------
    async function sendMessage(text) {
        const message = text.trim();
        if (!message || isSubmitting) {
            return;
        }

        lastFailedMessage = message;
        setLoading(true);

        try {
            const response = await fetch(sendUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                body: JSON.stringify({ message: message })
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                const errorMsg = data.error || 'Server returned an error. Please try again.';
                showError(errorMsg);
                setLoading(false);
                chatInput.value = lastFailedMessage;
                charCount.textContent = `${lastFailedMessage.length}/500`;
                chatInput.style.height = 'auto';
                chatInput.style.height = `${Math.min(chatInput.scrollHeight, 140)}px`;
                return;
            }

            // Success: append User turn and AI reply to the chat window
            const userTurnEl = createUserTurnElement(message, data);
            chatMessages.insertBefore(userTurnEl, typingIndicator);

            const aiTurnEl = createAITurnElement(data.ai_reply);
            chatMessages.insertBefore(aiTurnEl, typingIndicator);

            // Reset input and state
            chatInput.value = '';
            chatInput.style.height = 'auto';
            charCount.textContent = '0/500';
            lastFailedMessage = '';
            chatError.style.display = 'none';

            setLoading(false);
            scrollToBottom();

        } catch (err) {
            console.error('[Chat Fetch Error]:', err);
            showError('Network error or connection lost. Please check your connection and try again.');
            setLoading(false);
            chatInput.value = lastFailedMessage;
            charCount.textContent = `${lastFailedMessage.length}/500`;
            chatInput.style.height = 'auto';
            chatInput.style.height = `${Math.min(chatInput.scrollHeight, 140)}px`;
        }
    }

    function showError(message) {
        chatErrorMessage.textContent = message;
        chatError.style.display = 'flex';
        scrollToBottom();
    }

    // -------------------------------------------------------------------------
    // 5. Event Listeners
    // -------------------------------------------------------------------------

    // Auto-grow textarea
    chatInput.addEventListener('input', () => {
        charCount.textContent = `${chatInput.value.length}/500`;
        chatInput.style.height = 'auto';
        chatInput.style.height = `${Math.min(chatInput.scrollHeight, 140)}px`;
    });

    // Send on Enter (Shift+Enter for newline)
    chatInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage(chatInput.value);
        }
    });

    // Form submit button
    chatForm.addEventListener('submit', (e) => {
        e.preventDefault();
        sendMessage(chatInput.value);
    });

    // Retry button on error banner
    retryBtn.addEventListener('click', () => {
        if (lastFailedMessage) {
            sendMessage(lastFailedMessage);
        } else if (chatInput.value.trim()) {
            sendMessage(chatInput.value.trim());
        }
    });
});
