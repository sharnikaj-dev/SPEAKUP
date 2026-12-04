import { useEffect, useState } from "react";
import { apiFetch, setAuthToken } from "./lib/api.ts";
import { Navbar, type AppRoute } from "./components/Navbar.tsx";
import { MobileBottomNav } from "./components/MobileBottomNav.tsx";
import { OfflineIndicator } from "./components/OfflineIndicator.tsx";
import { LandingPage } from "./components/LandingPage.tsx";
import { AuthPage } from "./components/AuthPage.tsx";
import { ProfilePage } from "./components/ProfilePage.tsx";
import { DashboardPage } from "./components/DashboardPage.tsx";
import { LevelPage } from "./components/LevelPage.tsx";
import { ChatPracticePage } from "./components/ChatPracticePage.tsx";
import { MistakesPage } from "./components/MistakesPage.tsx";
import type { Profile, User } from "./types.ts";

export default function App() {
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [route, setRoute] = useState<AppRoute>({ name: "landing" });

  useEffect(() => {
    let active = true;
    apiFetch<{
      authenticated: boolean;
      token?: string;
      user: User | null;
      hasProfile?: boolean;
      profile: Profile | null;
    }>("/api/auth/me")
      .then((res) => {
        if (!active) return;
        if (res.authenticated && res.user) {
          if (res.token) setAuthToken(res.token);
          setUser(res.user);
          setProfile(res.profile);
          setRoute(
            res.profile ? { name: "dashboard" } : { name: "profile-setup" }
          );
        }
      })
      .catch(() => {
        // remain on landing
      })
      .finally(() => {
        if (active) setBooting(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleNavigate = (next: AppRoute) => {
    if (!user && next.name !== "landing" && next.name !== "auth") {
      setRoute({ name: "auth", mode: "login" });
      return;
    }
    if (
      user &&
      !profile &&
      next.name !== "profile-setup" &&
      next.name !== "landing"
    ) {
      setRoute({ name: "profile-setup" });
      return;
    }
    setRoute(next);
  };

  const handleLogout = async () => {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } catch {
      // clear local auth state regardless
    }
    setAuthToken(null);
    setUser(null);
    setProfile(null);
    setRoute({ name: "landing" });
  };

  if (booting) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F6FA] text-sm text-slate-600">
        Loading SPEAKUP...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F6FA] text-slate-900">
      <Navbar
        user={user}
        profile={profile}
        route={route}
        onNavigate={handleNavigate}
        onLogout={handleLogout}
      />

      <main>
        {route.name === "landing" && (
          <LandingPage onNavigate={handleNavigate} />
        )}

        {route.name === "auth" && (
          <AuthPage
            key={route.mode}
            initialMode={route.mode}
            onSuccess={({ user: nextUser, hasProfile, profile: nextProfile }) => {
              setUser(nextUser);
              setProfile(nextProfile);
              setRoute(
                hasProfile ? { name: "dashboard" } : { name: "profile-setup" }
              );
            }}
          />
        )}

        {route.name === "profile-setup" && user && (
          <ProfilePage
            mode="setup"
            existingProfile={null}
            userName={user.name}
            onSaved={(savedProfile) => {
              setProfile(savedProfile);
              setRoute({ name: "dashboard" });
            }}
          />
        )}

        {route.name === "profile-edit" && user && profile && (
          <ProfilePage
            mode="edit"
            existingProfile={profile}
            userName={user.name}
            onSaved={(savedProfile) => {
              setProfile(savedProfile);
              setRoute({ name: "dashboard" });
            }}
            onCancel={() => setRoute({ name: "dashboard" })}
          />
        )}

        {route.name === "dashboard" && user && profile && (
          <DashboardPage onNavigate={handleNavigate} />
        )}

        {route.name === "level" && user && profile && (
          <LevelPage levelId={route.levelId} onNavigate={handleNavigate} />
        )}

        {route.name === "chat" && user && profile && (
          <ChatPracticePage
            conversationId={route.conversationId}
            onNavigate={handleNavigate}
          />
        )}

        {route.name === "mistakes" && user && profile && (
          <MistakesPage onNavigate={handleNavigate} />
        )}
      </main>

      {user && profile && (
        <MobileBottomNav
          profile={profile}
          route={route}
          onNavigate={handleNavigate}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}
