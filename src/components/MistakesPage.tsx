import { useEffect, useState } from "react";
import { ArrowLeft, Volume2 } from "lucide-react";
import { apiFetch } from "../lib/api.ts";
import { playBase64Wav } from "../lib/audio.ts";
import type { MistakeRecord } from "../types.ts";
import type { AppRoute } from "./Navbar.tsx";

interface MistakesPageProps {
  onNavigate: (route: AppRoute) => void;
}

const FILTER_TYPES = [
  { id: "all", label: "All Types" },
  { id: "grammar", label: "Grammar" },
  { id: "vocabulary", label: "Vocabulary" },
  { id: "sentence", label: "Sentence" },
  { id: "fluency", label: "Fluency" },
] as const;

export function MistakesPage({ onNavigate }: MistakesPageProps) {
  const [filter, setFilter] = useState<string>("all");
  const [mistakes, setMistakes] = useState<MistakeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const query = filter === "all" ? "" : `?type=${encodeURIComponent(filter)}`;
    apiFetch<{ mistakes: MistakeRecord[] }>(`/api/mistakes${query}`)
      .then((res) => {
        if (active) {
          setMistakes(res.mistakes);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Failed to load mistake log."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [filter]);

  const handlePlayCorrection = async (id: number, text: string) => {
    setSpeakingId(id);
    try {
      const res = await apiFetch<{ audioBase64: string }>("/api/tts", {
        method: "POST",
        body: JSON.stringify({ text }),
      });
      await playBase64Wav(res.audioBase64);
    } catch {
      // ignore playback interruption
    } finally {
      setSpeakingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-5 py-8 pb-24 sm:px-8 sm:py-10 md:pb-12">
      <button
        type="button"
        onClick={() => onNavigate({ name: "dashboard" })}
        className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to Dashboard</span>
      </button>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-slate-900">
            Language Mistake Review
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Review past corrections, read native-script explanations, and listen
            to natural phrasing.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Filter mistakes by category"
          className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-200/75 p-1"
        >
          {FILTER_TYPES.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filter === tab.id}
              onClick={() => setFilter(tab.id)}
              className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === tab.id
                  ? "border border-slate-200 bg-white text-slate-900"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-6 space-y-5">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-36 rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : mistakes.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-slate-200 bg-white p-10 text-center">
          <p className="font-display text-lg font-semibold text-slate-900">
            No logged mistakes in this category yet
          </p>
          <p className="mt-2 text-sm text-slate-600">
            Practice a scenario from your dashboard and any helpful corrections
            will appear here automatically.
          </p>
          <button
            type="button"
            onClick={() => onNavigate({ name: "dashboard" })}
            className="mt-6 min-h-[44px] rounded-xl bg-blue-700 px-6 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
          >
            Go to Dashboard
          </button>
        </div>
      ) : (
        <div className="mt-6 space-y-5">
          {mistakes.map((item) => (
            <article
              key={item.id}
              className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-7"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                  <span className="font-medium capitalize text-amber-800">
                    {item.mistake_type}
                  </span>
                  <span aria-hidden="true">&middot;</span>
                  <span>Level {item.level_number}</span>
                  <span aria-hidden="true">&middot;</span>
                  <span>{item.scenario_title}</span>
                </div>
                <button
                  type="button"
                  disabled={speakingId === item.id}
                  onClick={() =>
                    handlePlayCorrection(item.id, item.corrected_text)
                  }
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                >
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {speakingId === item.id ? "Playing..." : "Listen"}
                  </span>
                </button>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-[#F4F6FA] p-4">
                  <p className="text-xs font-medium text-slate-500">
                    What you said
                  </p>
                  <p className="mt-1.5 text-sm text-slate-800">
                    &ldquo;{item.original_text}&rdquo;
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                  <p className="text-xs font-medium text-emerald-800">
                    Natural correction
                  </p>
                  <p className="mt-1.5 text-sm font-medium text-slate-900">
                    &ldquo;{item.corrected_text}&rdquo;
                  </p>
                </div>
              </div>

              {(item.explanation || item.native_explanation) && (
                <div className="mt-4 space-y-1.5 text-sm leading-relaxed text-slate-700">
                  {item.explanation && (
                    <p>
                      <span className="font-semibold">Why: </span>
                      {item.explanation}
                    </p>
                  )}
                  {item.native_explanation && (
                    <p className="text-slate-800">
                      <span className="font-semibold">Native Note: </span>
                      {item.native_explanation}
                    </p>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
