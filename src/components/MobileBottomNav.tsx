import { BookOpen, Compass, LayoutDashboard, UserCircle2 } from "lucide-react";
import type { Profile } from "../types.ts";
import type { AppRoute } from "./Navbar.tsx";

interface MobileBottomNavProps {
  profile: Profile;
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
}

export function MobileBottomNav({
  profile,
  route,
  onNavigate,
}: MobileBottomNavProps) {
  if (route.name === "chat") {
    return null;
  }

  const tabs = [
    {
      id: "dashboard",
      label: "Home",
      icon: LayoutDashboard,
      active: route.name === "dashboard",
      target: { name: "dashboard" } as AppRoute,
    },
    {
      id: "level",
      label: "Scenarios",
      icon: Compass,
      active: route.name === "level",
      target: {
        name: "level",
        levelId: profile.current_level_id || 1,
      } as AppRoute,
    },
    {
      id: "mistakes",
      label: "Mistakes",
      icon: BookOpen,
      active: route.name === "mistakes",
      target: { name: "mistakes" } as AppRoute,
    },
    {
      id: "profile",
      label: "Profile",
      icon: UserCircle2,
      active: route.name === "profile-edit",
      target: { name: "profile-edit" } as AppRoute,
    },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white md:hidden"
    >
      <div className="grid h-16 grid-cols-4 items-center px-2">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNavigate(tab.target)}
              className={`flex min-h-[44px] flex-col items-center justify-center rounded-xl transition-colors cursor-pointer ${
                tab.active
                  ? "text-blue-700"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span className="mt-1 text-[11px] font-medium tracking-tight">
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
