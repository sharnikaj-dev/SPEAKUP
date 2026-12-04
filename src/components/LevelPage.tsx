import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, MessageSquare } from "lucide-react";
import { apiFetch } from "../lib/api.ts";
import type { Scenario } from "../types.ts";
import type { AppRoute } from "./Navbar.tsx";

interface LevelPageProps {
  levelId: number;
  onNavigate: (route: AppRoute) => void;
}

interface LevelResponse {
  level: {
    id: number;
    level_number: number;
    title: string;
    description: string;
  };
  levelStatus: string;
  scenarios: Scenario[];
}

export function LevelPage({ levelId, onNavigate }: LevelPageProps) {
  const [data, setData] = useState<LevelResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [startingScenarioId, setStartingScenarioId] = useState<number | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiFetch<LevelResponse>(`/api/levels/${levelId}`)
      .then((res) => {
        if (active) {
          setData(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Could not load scenarios."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [levelId]);

  const handleStartPractice = async (scenarioId: number) => {
    setStartingScenarioId(scenarioId);
    setError(null);
    try {
      const result = await apiFetch<{ conversationId: number }>(
        "/api/chat/start",
        {
          method: "POST",
          body: JSON.stringify({ scenarioId }),
        }
      );
      onNavigate({ name: "chat", conversationId: result.conversationId });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to start scenario."
      );
      setStartingScenarioId(null);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:px-10">
        <div className="h-28 rounded-2xl border border-slate-200 bg-white" />
        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-72 rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:px-10">
        <button
          type="button"
          onClick={() => onNavigate({ name: "dashboard" })}
          className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Dashboard</span>
        </button>
        <div
          role="alert"
          className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-800"
        >
          {error || "Unable to load level."}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-5 py-8 pb-24 sm:px-8 sm:py-10 md:pb-12 lg:px-10">
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-2 text-sm text-slate-500"
      >
        <button
          type="button"
          onClick={() => onNavigate({ name: "dashboard" })}
          className="min-h-[36px] hover:text-slate-900 hover:underline underline-offset-4 cursor-pointer"
        >
          Dashboard
        </button>
        <span aria-hidden="true">/</span>
        <span className="font-medium text-slate-900">
          Level {data.level.level_number}
        </span>
      </nav>

      <header className="mt-4 rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
        <p className="font-mono text-xs font-medium text-blue-700 tabular-nums">
          Level {data.level.level_number} &middot; {data.levelStatus}
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold text-slate-900">
          {data.level.title}
        </h1>
        <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-slate-600">
          {data.level.description}
        </p>
      </header>

      <section className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3 lg:gap-8">
        {data.scenarios.map((scenario, idx) => (
          <article
            key={scenario.id}
            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 sm:p-7"
          >
            <div>
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="font-mono tabular-nums">
                  Scenario 0{idx + 1}
                </span>
                {scenario.completed_count > 0 && (
                  <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Practiced</span>
                  </span>
                )}
              </div>

              <h2 className="mt-3 font-display text-xl font-semibold text-slate-900">
                {scenario.title}
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                {scenario.description}
              </p>

              <div className="mt-6 rounded-xl border border-slate-200 bg-[#F4F6FA] p-4">
                <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                  <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Partner Opening Line</span>
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
                  &ldquo;{scenario.opening_message}&rdquo;
                </p>
              </div>
            </div>

            <div className="mt-7 flex flex-col gap-2.5">
              {scenario.active_conversation_id && (
                <button
                  type="button"
                  onClick={() =>
                    onNavigate({
                      name: "chat",
                      conversationId: scenario.active_conversation_id!,
                    })
                  }
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-blue-700 bg-blue-50 px-4 py-2.5 text-xs font-semibold text-blue-900 transition-colors hover:bg-blue-100 cursor-pointer"
                >
                  <span>Resume Active Session</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                disabled={startingScenarioId === scenario.id}
                onClick={() => handleStartPractice(scenario.id)}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
              >
                <span>
                  {startingScenarioId === scenario.id
                    ? "Starting Session..."
                    : scenario.active_conversation_id
                      ? "Start Fresh Session"
                      : "Start Practice"}
                </span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
