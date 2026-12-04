import { useState } from "react";
import { apiFetch } from "../lib/api.ts";
import type {
  LearnerBackground,
  LearningGoal,
  NativeLanguage,
  Profile,
} from "../types.ts";
import { PWAInstallButton } from "./PWAInstallButton.tsx";

const NATIVE_LANGUAGES: NativeLanguage[] = [
  "Tamil",
  "Hindi",
  "Telugu",
  "Malayalam",
  "Kannada",
  "Other",
];

const BACKGROUNDS: LearnerBackground[] = [
  "School student",
  "College student",
  "Job seeker",
  "Working professional",
];

const GOALS: LearningGoal[] = [
  "Daily conversation",
  "Academic communication",
  "Workplace communication",
  "Interview preparation",
];

interface ProfilePageProps {
  mode: "setup" | "edit";
  existingProfile: Profile | null;
  userName: string;
  onSaved: (profile: Profile) => void;
  onCancel?: () => void;
}

export function ProfilePage({
  mode,
  existingProfile,
  userName,
  onSaved,
  onCancel,
}: ProfilePageProps) {
  const [nativeLanguage, setNativeLanguage] = useState<NativeLanguage>(
    existingProfile?.native_language ?? "Tamil"
  );
  const [background, setBackground] = useState<LearnerBackground>(
    existingProfile?.background ?? "College student"
  );
  const [goal, setGoal] = useState<LearningGoal>(
    existingProfile?.goal ?? "Daily conversation"
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const endpoint =
        mode === "setup" ? "/api/profile/setup" : "/api/profile";
      const method = mode === "setup" ? "POST" : "PUT";
      const data = await apiFetch<{ profile: Profile }>(endpoint, {
        method,
        body: JSON.stringify({
          native_language: nativeLanguage,
          background,
          goal,
        }),
      });
      onSaved(data.profile);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save profile settings."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-5 py-10 pb-24 sm:px-8 md:pb-12">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-10">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-blue-700">
              {mode === "setup"
                ? "Step 1 · Learner Onboarding"
                : "Learner Settings"}
            </p>
            <h1 className="mt-2 font-display text-2xl font-bold text-slate-900 sm:text-3xl">
              {mode === "setup"
                ? `Personalize your practice, ${userName}`
                : "Update Your Learning Profile"}
            </h1>
          </div>
          {mode === "edit" && <PWAInstallButton variant="outline" />}
        </div>

        <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
          SPEAKUP translates grammar explanations into your native script and
          tailors partner conversations to your current level.
        </p>

        {error && (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-8 space-y-7">
          <div>
            <label
              htmlFor="native-language"
              className="block text-sm font-semibold text-slate-800"
            >
              Native Language (for grammar explanations)
            </label>
            <select
              id="native-language"
              value={nativeLanguage}
              onChange={(e) =>
                setNativeLanguage(e.target.value as NativeLanguage)
              }
              className="mt-2 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
            >
              {NATIVE_LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="block text-sm font-semibold text-slate-800">
              Current Background
            </span>
            <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {BACKGROUNDS.map((bg) => (
                <button
                  key={bg}
                  type="button"
                  onClick={() => setBackground(bg)}
                  className={`min-h-[48px] rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors cursor-pointer ${
                    background === bg
                      ? "border-blue-700 bg-blue-50 text-blue-950"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {bg}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-sm font-semibold text-slate-800">
              Primary Speaking Goal
            </span>
            <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {GOALS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setGoal(item)}
                  className={`min-h-[48px] rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors cursor-pointer ${
                    goal === item
                      ? "border-blue-700 bg-blue-50 text-blue-950"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-[#F4F6FA] px-4 py-3.5 text-sm text-slate-700">
            <span className="font-semibold">Assigned Level: </span>
            {mode === "setup"
              ? "Level 1 · Self-Introduction (Unlocks higher levels as you complete sessions)"
              : `Level ${existingProfile?.level_number ?? 1} · ${
                  existingProfile?.level_title ?? "Self-Introduction"
                }`}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            {mode === "edit" && onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] rounded-xl bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
            >
              {saving
                ? "Saving..."
                : mode === "setup"
                  ? "Save & Enter Dashboard"
                  : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
