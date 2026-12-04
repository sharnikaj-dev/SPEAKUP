import { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  RotateCcw,
  Send,
  Volume2,
} from "lucide-react";
import { apiFetch, buildWebSocketUrl } from "../lib/api.ts";
import {
  Pcm24kPlayer,
  computeRmsLevel,
  float32ToPcm16Base64,
  playBase64Wav,
} from "../lib/audio.ts";
import type { ChatMessage, ConversationDetail } from "../types.ts";
import type { AppRoute } from "./Navbar.tsx";

interface ChatPracticePageProps {
  conversationId: number;
  onNavigate: (route: AppRoute) => void;
}

interface ChatPayload {
  conversation: ConversationDetail;
  messages: ChatMessage[];
}

export function ChatPracticePage({
  conversationId,
  onNavigate,
}: ChatPracticePageProps) {
  const [conversation, setConversation] = useState<ConversationDetail | null>(
    null
  );
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [inputText, setInputText] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [sending, setSending] = useState(false);
  const [lastFailedText, setLastFailedText] = useState<string | null>(null);
  const [usedVoiceForDraft, setUsedVoiceForDraft] = useState(false);

  // Voice Dictation (gemini-3.5-transcribe-live)
  const [dictating, setDictating] = useState(false);
  const [dictationConnecting, setDictationConnecting] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  // Hands-free Live Voice Call (gemini-3.8-live)
  const [liveCallActive, setLiveCallActive] = useState(false);
  const [liveCallConnecting, setLiveCallConnecting] = useState(false);
  const [liveUserCaption, setLiveUserCaption] = useState("");
  const [livePartnerCaption, setLivePartnerCaption] = useState("");

  // Pronunciation TTS
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);

  // Session completion
  const [completing, setCompleting] = useState(false);
  const [unlockedLevelMsg, setUnlockedLevelMsg] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const playerRef = useRef<Pcm24kPlayer | null>(null);
  const liveUserAccRef = useRef<string>("");
  const livePartnerAccRef = useRef<string>("");
  const savingVoiceTurnRef = useRef<boolean>(false);

  const scrollToBottom = useCallback(() => {
    window.setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 50);
  }, []);

  const stopAudioResources = useCallback(() => {
    try {
      processorRef.current?.disconnect();
    } catch {
      // ignore
    }
    processorRef.current = null;

    if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
      void audioCtxRef.current.close();
    }
    audioCtxRef.current = null;

    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
    }
    streamRef.current = null;

    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
    }
    wsRef.current = null;

    playerRef.current?.close();
    playerRef.current = null;

    setDictating(false);
    setDictationConnecting(false);
    setLiveCallActive(false);
    setLiveCallConnecting(false);
    setMicLevel(0);
    setInterimTranscript("");
  }, []);

  useEffect(() => {
    return () => {
      stopAudioResources();
    };
  }, [stopAudioResources]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiFetch<ChatPayload>(`/api/chat/${conversationId}`)
      .then((res) => {
        if (active) {
          setConversation(res.conversation);
          setMessages(res.messages);
          setError(null);
          scrollToBottom();
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load practice session."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      stopAudioResources();
    };
  }, [conversationId, scrollToBottom, stopAudioResources]);

  const sendMessage = async (
    rawText: string,
    modeOverride?: "text" | "voice"
  ) => {
    const trimmed = rawText.trim();
    if (
      !trimmed ||
      sending ||
      !conversation ||
      conversation.status !== "active"
    ) {
      return;
    }
    if (trimmed.length > 500) {
      setError("Message exceeds the 500 character limit.");
      return;
    }

    const inputMode = modeOverride ?? (usedVoiceForDraft ? "voice" : "text");
    setSending(true);
    setError(null);
    setLastFailedText(trimmed);

    try {
      const result = await apiFetch<{
        success: boolean;
        user_message_id: number;
        ai_message_id: number;
        ai_reply: string;
        has_mistake: boolean;
        corrected_sentence: string;
        explanation: string;
        native_explanation: string;
        mistake_type: string;
      }>(`/api/chat/${conversationId}/send`, {
        method: "POST",
        body: JSON.stringify({ message: trimmed, inputMode }),
      });

      const nowIso = new Date().toISOString();
      const userMsg: ChatMessage = {
        message_id: result.user_message_id,
        conversation_id: conversationId,
        sender: "user",
        content: trimmed,
        input_mode: inputMode,
        created_at: nowIso,
        feedback_id: result.user_message_id,
        corrected_sentence: result.corrected_sentence,
        explanation: result.explanation,
        native_explanation: result.native_explanation,
        mistake_type: result.mistake_type,
        has_mistake: result.has_mistake,
      };
      const aiMsg: ChatMessage = {
        message_id: result.ai_message_id,
        conversation_id: conversationId,
        sender: "ai",
        content: result.ai_reply,
        input_mode: "text",
        created_at: nowIso,
        feedback_id: null,
        corrected_sentence: null,
        explanation: null,
        native_explanation: null,
        mistake_type: null,
        has_mistake: false,
      };

      setMessages((prev) => [...prev, userMsg, aiMsg]);
      setInputText("");
      setInterimTranscript("");
      setLastFailedText(null);
      setUsedVoiceForDraft(false);
      scrollToBottom();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to send message. Please try again."
      );
    } finally {
      setSending(false);
    }
  };

  const toggleDictation = async () => {
    if (dictating || dictationConnecting) {
      stopAudioResources();
      return;
    }
    if (liveCallActive || liveCallConnecting) {
      stopAudioResources();
    }

    setVoiceError(null);
    setDictationConnecting(true);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const wsUrl = buildWebSocketUrl("/ws/transcribe");
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      const audioCtx = new AudioContext({ sampleRate: 16000 });
      audioCtxRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const processor = audioCtx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      source.connect(processor);
      processor.connect(audioCtx.destination);

      processor.onaudioprocess = (event) => {
        const channel = event.inputBuffer.getChannelData(0);
        setMicLevel(computeRmsLevel(channel));
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ audio: float32ToPcm16Base64(channel) }));
        }
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as {
            type: string;
            text?: string;
            error?: string;
          };
          if (msg.type === "ready") {
            setDictationConnecting(false);
            setDictating(true);
            setUsedVoiceForDraft(true);
          } else if (msg.type === "interim" && msg.text) {
            setInterimTranscript(msg.text.trim());
          } else if (msg.type === "final" && msg.text) {
            const finalized = msg.text.trim();
            if (finalized) {
              setInputText((prev) =>
                prev ? `${prev.trim()} ${finalized}` : finalized
              );
              setInterimTranscript("");
              setUsedVoiceForDraft(true);
            }
          } else if (msg.type === "error") {
            setVoiceError(
              msg.error || "Voice recognition encountered an error."
            );
            stopAudioResources();
          }
        } catch {
          // ignore parse error
        }
      };

      ws.onerror = () => {
        setVoiceError("Could not connect to live voice recognition service.");
        stopAudioResources();
      };

      ws.onclose = () => {
        stopAudioResources();
      };
    } catch (err) {
      setVoiceError(
        err instanceof Error
          ? err.message
          : "Microphone access was denied. Please enable microphone permissions."
      );
      stopAudioResources();
    }
  };

  const commitLiveVoiceTurn = useCallback(
    async (userTranscript: string, aiTranscript: string) => {
      if (!userTranscript.trim() || savingVoiceTurnRef.current) return;
      savingVoiceTurnRef.current = true;
      try {
        const result = await apiFetch<{
          success: boolean;
          user_message_id: number;
          ai_message_id: number;
          ai_reply: string;
          has_mistake: boolean;
          corrected_sentence: string;
          explanation: string;
          native_explanation: string;
          mistake_type: string;
        }>(`/api/chat/${conversationId}/voice-turn`, {
          method: "POST",
          body: JSON.stringify({ userTranscript, aiTranscript }),
        });

        const nowIso = new Date().toISOString();
        setMessages((prev) => [
          ...prev,
          {
            message_id: result.user_message_id,
            conversation_id: conversationId,
            sender: "user",
            content: userTranscript.trim(),
            input_mode: "voice",
            created_at: nowIso,
            feedback_id: result.user_message_id,
            corrected_sentence: result.corrected_sentence,
            explanation: result.explanation,
            native_explanation: result.native_explanation,
            mistake_type: result.mistake_type,
            has_mistake: result.has_mistake,
          },
          {
            message_id: result.ai_message_id,
            conversation_id: conversationId,
            sender: "ai",
            content: result.ai_reply,
            input_mode: "voice",
            created_at: nowIso,
            feedback_id: null,
            corrected_sentence: null,
            explanation: null,
            native_explanation: null,
            mistake_type: null,
            has_mistake: false,
          },
        ]);
        scrollToBottom();
      } catch (err) {
        setVoiceError(
          err instanceof Error
            ? err.message
            : "Could not save spoken turn feedback."
        );
      } finally {
        savingVoiceTurnRef.current = false;
      }
    },
    [conversationId, scrollToBottom]
  );

  const toggleLiveVoiceCall = async () => {
    if (liveCallActive || liveCallConnecting) {
      const pendingUser = liveUserAccRef.current.trim();
      const pendingAi = livePartnerAccRef.current.trim();
      liveUserAccRef.current = "";
      livePartnerAccRef.current = "";
      setLiveUserCaption("");
      setLivePartnerCaption("");
      stopAudioResources();
      if (pendingUser) {
        void commitLiveVoiceTurn(pendingUser, pendingAi);
      }
      return;
    }

    if (dictating || dictationConnecting) {
      stopAudioResources();
    }

    setVoiceError(null);
    setLiveCallConnecting(true);
    liveUserAccRef.current = "";
    livePartnerAccRef.current = "";
    setLiveUserCaption("");
    setLivePartnerCaption("");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const player = new Pcm24kPlayer();
      playerRef.current = player;

      const wsUrl = buildWebSocketUrl("/ws/live-partner", { conversationId });
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      const audioCtx = new AudioContext({ sampleRate: 16000 });
      audioCtxRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const processor = audioCtx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      source.connect(processor);
      processor.connect(audioCtx.destination);

      processor.onaudioprocess = (event) => {
        const channel = event.inputBuffer.getChannelData(0);
        setMicLevel(computeRmsLevel(channel));
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ audio: float32ToPcm16Base64(channel) }));
        }
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as {
            type: string;
            text?: string;
            data?: string;
            error?: string;
          };
          if (msg.type === "ready") {
            setLiveCallConnecting(false);
            setLiveCallActive(true);
          } else if (msg.type === "inputTranscript" && msg.text) {
            liveUserAccRef.current =
              `${liveUserAccRef.current} ${msg.text}`.trim();
            setLiveUserCaption(liveUserAccRef.current);
          } else if (msg.type === "outputTranscript" && msg.text) {
            livePartnerAccRef.current =
              `${livePartnerAccRef.current} ${msg.text}`.trim();
            setLivePartnerCaption(livePartnerAccRef.current);
          } else if (msg.type === "audio" && msg.data) {
            playerRef.current?.enqueueBase64Pcm(msg.data);
          } else if (msg.type === "interrupted") {
            playerRef.current?.stopAll();
          } else if (msg.type === "turnComplete") {
            const spokenUser = liveUserAccRef.current.trim();
            const spokenAi = livePartnerAccRef.current.trim();
            if (spokenUser) {
              liveUserAccRef.current = "";
              livePartnerAccRef.current = "";
              setLiveUserCaption("");
              setLivePartnerCaption("");
              void commitLiveVoiceTurn(spokenUser, spokenAi);
            }
          } else if (msg.type === "error") {
            setVoiceError(msg.error || "Live voice call error.");
            stopAudioResources();
          }
        } catch {
          // ignore
        }
      };

      ws.onerror = () => {
        setVoiceError("Live voice call connection failed.");
        stopAudioResources();
      };

      ws.onclose = () => {
        stopAudioResources();
      };
    } catch (err) {
      setVoiceError(
        err instanceof Error
          ? err.message
          : "Microphone access is required for live voice conversation."
      );
      stopAudioResources();
    }
  };

  const handleSpeakText = async (key: string, text: string) => {
    setSpeakingKey(key);
    try {
      const res = await apiFetch<{ audioBase64: string }>("/api/tts", {
        method: "POST",
        body: JSON.stringify({ text }),
      });
      await playBase64Wav(res.audioBase64);
    } catch (err) {
      setVoiceError(
        err instanceof Error ? err.message : "Could not play audio."
      );
    } finally {
      setSpeakingKey(null);
    }
  };

  const handleCompleteSession = async () => {
    if (completing || !conversation) return;
    stopAudioResources();
    setCompleting(true);
    setError(null);
    try {
      const res = await apiFetch<{
        success: boolean;
        unlockedNextLevel: number | null;
      }>(`/api/chat/${conversationId}/complete`, {
        method: "POST",
      });
      setConversation((prev) =>
        prev ? { ...prev, status: "completed" } : prev
      );
      if (res.unlockedNextLevel) {
        setUnlockedLevelMsg(
          `Session completed! Level ${res.unlockedNextLevel} is now unlocked on your dashboard.`
        );
      } else {
        setUnlockedLevelMsg(
          "Session completed! Your progress has been saved."
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to complete session right now."
      );
    } finally {
      setCompleting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8">
        <div className="h-[540px] rounded-3xl border border-slate-200 bg-white" />
      </div>
    );
  }

  if (!conversation) {
    return (
      <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8">
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-800"
        >
          {error || "Conversation not found."}
        </div>
      </div>
    );
  }

  const userTurnsCount = messages.filter((m) => m.sender === "user").length;
  const isCompleted = conversation.status === "completed";
  const displayDraft = interimTranscript
    ? inputText
      ? `${inputText.trim()} ${interimTranscript}`
      : interimTranscript
    : inputText;

  return (
    <div className="mx-auto max-w-6xl px-4 py-4 sm:px-8 sm:py-6">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-2 text-xs text-slate-500"
      >
        <button
          type="button"
          onClick={() => onNavigate({ name: "dashboard" })}
          className="min-h-[32px] hover:text-slate-900 hover:underline underline-offset-4 cursor-pointer"
        >
          Dashboard
        </button>
        <span aria-hidden="true">/</span>
        <button
          type="button"
          onClick={() =>
            onNavigate({ name: "level", levelId: conversation.level_id })
          }
          className="min-h-[32px] hover:text-slate-900 hover:underline underline-offset-4 cursor-pointer"
        >
          Level {conversation.level_number}
        </button>
        <span aria-hidden="true">/</span>
        <span className="truncate font-medium text-slate-900">
          {conversation.scenario_title}
        </span>
      </nav>

      {/* Spacious Workspace Card */}
      <div className="mt-2.5 flex h-[calc(100dvh-118px)] min-h-[500px] flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white sm:h-[calc(100dvh-140px)]">
        {/* Session Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 py-4 sm:px-7">
          <div>
            <h1 className="font-display text-base font-bold text-slate-900 sm:text-lg">
              {conversation.scenario_title}
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Level {conversation.level_number} &middot;{" "}
              {conversation.level_title} &middot; Native:{" "}
              {conversation.native_language}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {!isCompleted && (
              <>
                <button
                  type="button"
                  disabled={liveCallConnecting}
                  onClick={toggleLiveVoiceCall}
                  className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    liveCallActive
                      ? "bg-red-600 text-white hover:bg-red-700"
                      : "border border-blue-700 bg-blue-50 text-blue-900 hover:bg-blue-100"
                  }`}
                >
                  {liveCallActive ? (
                    <>
                      <PhoneOff className="h-4 w-4" aria-hidden="true" />
                      <span>End Voice Call</span>
                    </>
                  ) : liveCallConnecting ? (
                    <span>Connecting Voice...</span>
                  ) : (
                    <>
                      <PhoneCall className="h-4 w-4" aria-hidden="true" />
                      <span>Live Voice Call</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={completing || userTurnsCount < 1}
                  onClick={handleCompleteSession}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <CheckCircle2
                    className="h-4 w-4 text-emerald-700"
                    aria-hidden="true"
                  />
                  <span>
                    {completing ? "Completing..." : "Complete Session"}
                  </span>
                </button>
              </>
            )}

            {isCompleted && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Session Completed</span>
              </span>
            )}
          </div>
        </header>

        {/* Completion Notice */}
        {unlockedLevelMsg && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-200 bg-emerald-50 px-6 py-3 text-sm text-emerald-900">
            <span>{unlockedLevelMsg}</span>
            <button
              type="button"
              onClick={() => onNavigate({ name: "dashboard" })}
              className="min-h-[38px] rounded-xl bg-emerald-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
            >
              Return to Dashboard
            </button>
          </div>
        )}

        {/* Live Voice Call Active Banner */}
        {(liveCallActive || liveCallConnecting) && (
          <div className="border-b border-blue-200 bg-blue-50 px-6 py-3.5">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 text-xs font-semibold text-blue-950">
                <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
                <span>
                  {liveCallConnecting
                    ? "Connecting live microphone stream..."
                    : "Live Voice Partner Connected — Speak naturally"}
                </span>
              </div>
              <div
                className="flex h-3 w-28 items-center gap-0.5"
                aria-hidden="true"
              >
                {[0.15, 0.3, 0.45, 0.6, 0.75, 0.9].map((threshold, idx) => (
                  <span
                    key={`live-bar-${idx}`}
                    className={`h-full flex-1 rounded-sm transition-colors ${
                      micLevel >= threshold ? "bg-blue-700" : "bg-blue-200"
                    }`}
                  />
                ))}
              </div>
            </div>
            {(liveUserCaption || livePartnerCaption) && (
              <div className="mt-2 space-y-1 text-xs text-slate-700">
                {liveUserCaption && (
                  <p>
                    <span className="font-semibold">You (live): </span>
                    {liveUserCaption}
                  </p>
                )}
                {livePartnerCaption && (
                  <p>
                    <span className="font-semibold">Partner (live): </span>
                    {livePartnerCaption}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Scrollable Dialogue Transcript */}
        <div className="flex-1 space-y-6 overflow-y-auto bg-[#F4F6FA]/75 px-4 py-6 sm:px-7">
          <div className="space-y-6">
            {messages.map((msg, idx) => {
              const itemKey =
                msg.message_id != null
                  ? `msg-${msg.message_id}-${msg.sender}`
                  : `msg-fallback-${idx}-${msg.sender}`;

              if (msg.sender === "ai") {
                const ttsKey = `ai-${msg.message_id ?? idx}`;
                return (
                  <div key={itemKey} className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white font-display text-xs font-bold text-blue-700">
                      AI
                    </div>
                    <div className="max-w-xl space-y-1.5">
                      <div className="rounded-2xl rounded-tl-sm border border-slate-200 bg-white px-5 py-3.5 text-sm leading-relaxed text-slate-800">
                        {msg.content}
                      </div>
                      <button
                        type="button"
                        disabled={speakingKey === ttsKey}
                        onClick={() => handleSpeakText(ttsKey, msg.content)}
                        className="inline-flex min-h-[36px] items-center gap-1.5 px-1 text-xs font-medium text-slate-500 hover:text-blue-700 cursor-pointer"
                      >
                        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {speakingKey === ttsKey ? "Playing..." : "Listen"}
                        </span>
                      </button>
                    </div>
                  </div>
                );
              }

              const corrKey = `corr-${msg.message_id ?? idx}`;
              return (
                <div
                  key={itemKey}
                  className="flex flex-col items-end gap-2.5"
                >
                  <div className="max-w-xl">
                    <div className="rounded-2xl rounded-tr-sm bg-blue-700 px-5 py-3.5 text-sm leading-relaxed text-white">
                      {msg.content}
                    </div>
                    <p className="mt-1 text-right text-[11px] text-slate-500">
                      {msg.input_mode === "voice" ? "Spoken via Voice" : "Typed"}
                    </p>
                  </div>

                  {msg.feedback_id && (
                    <div className="w-full max-w-xl">
                      {msg.has_mistake ? (
                        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:p-5 text-sm text-slate-800">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-amber-900">
                              Language Feedback &middot;{" "}
                              <span className="capitalize">
                                {msg.mistake_type || "grammar"}
                              </span>
                            </span>
                            {msg.corrected_sentence && (
                              <button
                                type="button"
                                disabled={speakingKey === corrKey}
                                onClick={() =>
                                  handleSpeakText(
                                    corrKey,
                                    msg.corrected_sentence!
                                  )
                                }
                                className="inline-flex min-h-[34px] items-center gap-1 text-xs font-medium text-amber-900 hover:underline cursor-pointer"
                              >
                                <Volume2
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                <span>
                                  {speakingKey === corrKey
                                    ? "Playing..."
                                    : "Hear Correction"}
                                </span>
                              </button>
                            )}
                          </div>
                          <p className="mt-2 leading-relaxed">
                            <span className="font-semibold">Corrected: </span>
                            &ldquo;{msg.corrected_sentence}&rdquo;
                          </p>
                          {msg.explanation && (
                            <p className="mt-1.5 leading-relaxed text-slate-700">
                              <span className="font-semibold">Why: </span>
                              {msg.explanation}
                            </p>
                          )}
                          {msg.native_explanation && (
                            <p className="mt-1.5 leading-relaxed text-slate-900">
                              <span className="font-semibold">
                                In {conversation.native_language}:{" "}
                              </span>
                              {msg.native_explanation}
                            </p>
                          )}
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-800">
                          <CheckCircle2
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          <span>Looks good! Great job.</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {sending && (
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white font-display text-xs font-bold text-blue-700">
                AI
              </div>
              <div className="rounded-2xl rounded-tl-sm border border-slate-200 bg-white px-5 py-3.5 text-xs text-slate-500">
                Analyzing your response and preparing reply...
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Inline Error Bar */}
        {(error || voiceError) && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 border-t border-red-200 bg-red-50 px-6 py-3 text-xs text-red-800"
          >
            <span>{voiceError || error}</span>
            {lastFailedText && error && (
              <button
                type="button"
                onClick={() => sendMessage(lastFailedText)}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-red-300 bg-white px-3 py-1 font-semibold text-red-800 hover:bg-red-100 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>Try Again</span>
              </button>
            )}
          </div>
        )}

        {/* Composer with Real-Time Voice Recognition */}
        <footer className="border-t border-slate-200 bg-white px-4 py-4 sm:px-6">
          {dictating && (
            <div className="mb-3 flex items-center justify-between gap-4 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs text-blue-950">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-blue-600" />
                <span className="font-medium">
                  Listening in real time... Speak in English
                </span>
              </div>
              <div
                className="flex h-2.5 w-24 items-center gap-0.5"
                aria-hidden="true"
              >
                {[0.15, 0.3, 0.45, 0.6, 0.75, 0.9].map((threshold, idx) => (
                  <span
                    key={`dict-bar-${idx}`}
                    className={`h-full flex-1 rounded-sm ${
                      micLevel >= threshold ? "bg-blue-700" : "bg-blue-200"
                    }`}
                  />
                ))}
              </div>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (dictating) stopAudioResources();
              void sendMessage(displayDraft);
            }}
            className="flex items-end gap-2.5 sm:gap-3"
          >
            <button
              type="button"
              disabled={isCompleted || sending || dictationConnecting}
              onClick={toggleDictation}
              aria-label={
                dictating
                  ? "Stop voice recognition"
                  : "Start real-time voice recognition"
              }
              className={`inline-flex min-h-[48px] items-center gap-2 rounded-xl px-4 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
                dictating
                  ? "bg-red-600 text-white hover:bg-red-700"
                  : "border border-slate-300 bg-[#F4F6FA] text-slate-800 hover:bg-slate-100"
              }`}
            >
              {dictating ? (
                <>
                  <MicOff className="h-4 w-4" aria-hidden="true" />
                  <span>Stop Mic</span>
                </>
              ) : (
                <>
                  <Mic className="h-4 w-4 text-blue-700" aria-hidden="true" />
                  <span>{dictationConnecting ? "Starting..." : "Speak"}</span>
                </>
              )}
            </button>

            <div className="relative flex-1">
              <textarea
                rows={1}
                disabled={isCompleted || sending}
                value={displayDraft}
                maxLength={500}
                onChange={(e) => {
                  setInputText(e.target.value);
                  setInterimTranscript("");
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    if (dictating) stopAudioResources();
                    void sendMessage(displayDraft);
                  }
                }}
                placeholder={
                  isCompleted
                    ? "This session is completed."
                    : "Type or tap Speak for real-time voice..."
                }
                className="min-h-[48px] w-full resize-none rounded-xl border border-slate-300 bg-white px-4 py-3 pr-14 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20 disabled:bg-slate-100"
              />
              <span className="pointer-events-none absolute right-3 bottom-3 font-mono text-[11px] text-slate-400 tabular-nums">
                {displayDraft.length}/500
              </span>
            </div>

            <button
              type="submit"
              disabled={isCompleted || sending || !displayDraft.trim()}
              aria-label="Send message"
              className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-700 text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </footer>
      </div>
    </div>
  );
}
