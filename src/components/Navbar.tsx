import type { Profile, User } from "../types.ts";

export type AppRoute =
  | { name: "landing" }
  | { name: "auth"; mode: "login" | "register" }
  | { name: "profile-setup" }
  | { name: "profile-edit" }
  | { name: "dashboard" }
  | { name: "level"; levelId: number }
  | { name: "chat"; conversationId: number }
  | { name: "mistakes" };

interface NavbarProps {
  user: User | null;
  profile: Profile | null;
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onLogout: () => void;
}

export function Navbar({
  user,
  profile,
  route,
  onNavigate,
  onLogout,
}: NavbarProps) {
  const handleAnchorOrRoute = (target: AppRoute, sectionId?: string) => {
    onNavigate(target);
    if (sectionId) {
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth" });
      }, 60);
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-8 px-5 sm:h-16 sm:px-8 lg:px-10">
        <button
          type="button"
          onClick={() =>
            onNavigate(user && profile ? { name: "dashboard" } : { name: "landing" })
          }
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          SPEAKUP
        </button>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600"
        >
          {user && profile ? (
            <>
              <button
                type="button"
                onClick={() => onNavigate({ name: "dashboard" })}
                className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-slate-950 hover:underline underline-offset-4 ${
                  route.name === "dashboard" ? "text-blue-700 underline" : ""
                }`}
              >
                Dashboard
              </button>
              <button
                type="button"
                onClick={() =>
                  onNavigate({
                    name: "level",
                    levelId: profile.current_level_id || 1,
                  })
                }
                className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-slate-950 hover:underline underline-offset-4 ${
                  route.name === "level" ? "text-blue-700 underline" : ""
                }`}
              >
                Scenarios
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ name: "mistakes" })}
                className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-slate-950 hover:underline underline-offset-4 ${
                  route.name === "mistakes" ? "text-blue-700 underline" : ""
                }`}
              >
                Mistake Log
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ name: "profile-edit" })}
                className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-slate-950 hover:underline underline-offset-4 ${
                  route.name === "profile-edit" ? "text-blue-700 underline" : ""
                }`}
              >
                Profile
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() =>
                  handleAnchorOrRoute({ name: "landing" }, "how-it-works")
                }
                className="whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-slate-950 hover:underline underline-offset-4"
              >
                How It Works
              </button>
              <button
                type="button"
                onClick={() =>
                  handleAnchorOrRoute({ name: "landing" }, "voice-features")
                }
                className="whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-slate-950 hover:underline underline-offset-4"
              >
                Voice Practice
              </button>
              <button
                type="button"
                onClick={() =>
                  handleAnchorOrRoute({ name: "landing" }, "curriculum")
                }
                className="whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-slate-950 hover:underline underline-offset-4"
              >
                Curriculum
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ name: "auth", mode: "login" })}
                className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-slate-950 hover:underline underline-offset-4 ${
                  route.name === "auth" && route.mode === "login"
                    ? "text-blue-700 underline"
                    : ""
                }`}
              >
                Sign In
              </button>
            </>
          )}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          {user ? (
            <button
              type="button"
              onClick={onLogout}
              className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              Sign Out
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate({ name: "auth", mode: "register" })}
              className="min-h-[40px] rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              Get Started
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
