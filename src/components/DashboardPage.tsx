import { useEffect, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Lock,
  Mic,
  Settings,
  Unlock,
} from "lucide-react";
import { apiFetch } from "../lib/api.ts";
import type { DashboardData } from "../types.ts";
import type { AppRoute } from "./Navbar.tsx";
import { PWAInstallButton } from "./PWAInstallButton.tsx";

interface DashboardPageProps {
  onNavigate: (route: AppRoute) => void;
}

export function DashboardPage({ onNavigate }: DashboardPageProps) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiFetch<DashboardData>("/api/dashboard")
      .then((res) => {
        if (active) {
          setData(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Failed to load dashboard."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:px-10">
        <div className="h-64 rounded-3xl border border-slate-200 bg-white" />
        <div className="mt-8 space-y-5">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-32 rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:px-10">
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-800"
        >
          {error || "Unable to load your dashboard."}
        </div>
      </div>
    );
  }

  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset =
    circumference - (data.completionPercentage / 100) * circumference;

  const activeLevel =
    data.levels.find((l) => l.status === "unlocked") ??
    data.levels[data.levels.length - 1];

  return (
    <div className="mx-auto max-w-7xl px-5 py-8 pb-24 sm:px-8 sm:py-10 md:pb-12 lg:px-10">
      {/* Spacious Dashboard Hero with Studio Photo & Progress Ring */}
      <section className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12 lg:gap-8">
        <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 lg:col-span-7">
          <div>
            <p className="text-xs font-medium text-blue-700">
              Learner Dashboard
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl [text-wrap:balance]">
              Welcome back, {data.profile.name}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-slate-600">
              <span>Native: {data.profile.native_language}</span>
              <span aria-hidden="true">&middot;</span>
              <span>Background: {data.profile.background}</span>
              <span aria-hidden="true">&middot;</span>
              <span>Goal: {data.profile.goal}</span>
            </div>
          </div>

          <div className="mt-8 flex flex-col justify-between gap-6 border-t border-slate-200 pt-6 sm:flex-row sm:items-center">
            <div className="flex items-center gap-5">
              <div className="relative h-24 w-24 shrink-0">
                <svg className="h-24 w-24 -rotate-90" viewBox="0 0 90 90">
                  <circle
                    cx="45"
                    cy="45"
                    r={radius}
                    fill="none"
                    stroke="#E2E8F0"
                    strokeWidth="7"
                  />
                  <circle
                    cx="45"
                    cy="45"
                    r={radius}
                    fill="none"
                    stroke="#1D4ED8"
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center font-mono text-base font-semibold text-slate-900 tabular-nums">
                  {data.completedLevels}/{data.totalLevels}
                </div>
              </div>
              <div>
                <p className="font-display text-base font-semibold text-slate-900">
                  Curriculum Progress
                </p>
                <p className="mt-1 font-mono text-xs text-slate-600 tabular-nums">
                  {data.completionPercentage}% completed
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Complete any session to unlock the next level
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate({ name: "profile-edit" })}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Settings className="h-4 w-4" aria-hidden="true" />
                <span>Edit Profile</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ name: "mistakes" })}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                <span>Mistakes ({data.stats.total_mistakes})</span>
              </button>
              <PWAInstallButton variant="outline" />
            </div>
          </div>
        </div>

        {/* Clean Next Recommended Practice Card */}
        <div className="lg:col-span-5">
          <div className="flex h-full flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
            <div>
              <p className="text-xs font-medium text-blue-700">
                Recommended Next Step
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold text-slate-900">
                Level {activeLevel?.level_number ?? 1}:{" "}
                {activeLevel?.title ?? "Self-Introduction"}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                {activeLevel?.description ??
                  "Build confidence with guided conversational practice scenarios."}
              </p>
            </div>

            <div className="mt-8 border-t border-slate-200 pt-6">
              {activeLevel && (
                <p className="mb-4 font-mono text-xs text-slate-500 tabular-nums">
                  {activeLevel.completed_scenarios}/{activeLevel.scenario_count}{" "}
                  scenarios practiced in this level
                </p>
              )}
              {activeLevel && (
                <button
                  type="button"
                  onClick={() =>
                    onNavigate({ name: "level", levelId: activeLevel.id })
                  }
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer sm:w-auto"
                >
                  <span>Jump Into Practice</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Spacious Practice Metrics Strip */}
      <section className="mt-8 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <p className="text-xs font-medium text-slate-500">
            Practice Sessions
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums sm:text-3xl">
            {data.stats.total_sessions}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <p className="text-xs font-medium text-slate-500">
            Learner Responses
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums sm:text-3xl">
            {data.stats.total_turns}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <p className="text-xs font-medium text-slate-500">
            Spoken Voice Turns
          </p>
          <p className="mt-2 flex items-center gap-2 font-mono text-2xl font-semibold text-blue-700 tabular-nums sm:text-3xl">
            <Mic className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{data.stats.voice_turns}</span>
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <p className="text-xs font-medium text-slate-500">
            Grammar Notes Logged
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums sm:text-3xl">
            {data.stats.total_mistakes}
          </p>
        </div>
      </section>

      {/* Spacious Curriculum Roadmap */}
      <section className="mt-12">
        <div>
          <p className="text-xs font-medium text-blue-700">
            Curriculum Roadmap
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold text-slate-900 sm:text-3xl">
            Your Learning Journey
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            Practice realistic dialogues in your unlocked levels to advance.
          </p>
        </div>

        <div className="mt-6 space-y-5">
          {data.levels.map((level) => {
            const isLocked = level.status === "locked";
            const isCompleted = level.status === "completed";

            return (
              <div
                key={level.id}
                className={`flex flex-col justify-between gap-6 rounded-2xl border p-6 transition-colors sm:flex-row sm:items-center sm:p-7 ${
                  isLocked
                    ? "border-slate-200 bg-slate-100/80 opacity-85"
                    : "border-slate-200 bg-white"
                }`}
              >
                <div className="flex items-start gap-5">
                  <div
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl font-mono text-sm font-semibold tabular-nums ${
                      isCompleted
                        ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                        : isLocked
                          ? "bg-slate-200 text-slate-600"
                          : "border border-blue-200 bg-blue-50 text-blue-800"
                    }`}
                  >
                    {isCompleted ? (
                      <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                    ) : isLocked ? (
                      <Lock className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <span>0{level.level_number}</span>
                    )}
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
                      <span className="font-mono font-medium tabular-nums">
                        Level {level.level_number}
                      </span>
                      <span aria-hidden="true">&middot;</span>
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          isCompleted
                            ? "text-emerald-700"
                            : isLocked
                              ? "text-slate-600"
                              : "text-blue-700"
                        }`}
                      >
                        {isCompleted ? (
                          <>
                            <CheckCircle2
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            <span>Completed</span>
                          </>
                        ) : isLocked ? (
                          <>
                            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Locked</span>
                          </>
                        ) : (
                          <>
                            <Unlock
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            <span>Unlocked</span>
                          </>
                        )}
                      </span>
                      <span aria-hidden="true">&middot;</span>
                      <span className="font-mono tabular-nums">
                        {level.completed_scenarios}/{level.scenario_count}{" "}
                        scenarios practiced
                      </span>
                    </div>

                    <h3 className="mt-1.5 font-display text-lg font-semibold text-slate-900">
                      {level.title}
                    </h3>
                    <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600">
                      {level.description}
                    </p>
                  </div>
                </div>

                <div className="shrink-0">
                  {isLocked ? (
                    <span className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-200/70 px-4 py-2.5 text-xs font-semibold text-slate-600 whitespace-nowrap">
                      <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Complete Level {level.level_number - 1}</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate({ name: "level", levelId: level.id })
                      }
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer sm:w-auto"
                    >
                      <span>Explore Scenarios</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
