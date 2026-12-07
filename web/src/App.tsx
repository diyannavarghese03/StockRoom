import { useCallback, useState } from "react";
import { ItemList } from "./components/ItemList";
import { LoginForm } from "./components/LoginForm";
import { SystemStatus } from "./components/SystemStatus";
import type { Session, UserRole } from "./lib/api";
import { clearSession, loadSession, saveSession } from "./lib/session";

const ROLE_LABELS: Record<UserRole, string> = {
  ADMINISTRATOR: "Administrator",
  YARD_SUPERVISOR: "Yard Supervisor",
  PURCHASE: "Purchase",
  SHOWROOM_MANAGER: "Showroom Manager",
  SHOWROOM_STAFF: "Showroom Staff",
  VIEWER: "Viewer",
};

export default function App() {
  const [session, setSession] = useState<Session | null>(() => loadSession());
  const [notice, setNotice] = useState<string | null>(null);

  const signIn = useCallback((s: Session) => {
    saveSession(s);
    setNotice(null);
    setSession(s);
  }, []);

  const signOut = useCallback(() => {
    clearSession();
    setSession(null);
  }, []);

  const expire = useCallback(() => {
    clearSession();
    setSession(null);
    setNotice("Your session ended. Sign in again.");
  }, []);

  if (!session) {
    return (
      <main className="shell login-shell">
        <header>
          <p className="eyebrow">Kovai Build Mart</p>
          <h1>StockRoom</h1>
          <p className="lede">Stock control for the yards and showrooms.</p>
        </header>
        <section aria-labelledby="signin-heading" className="card">
          <h2 id="signin-heading">Sign in</h2>
          {notice && <p className="notice">{notice}</p>}
          <LoginForm onSignedIn={signIn} />
        </section>
        <details className="system-details">
          <summary>System status</summary>
          <SystemStatus />
        </details>
      </main>
    );
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-name">StockRoom</span>
          <span className="brand-client">Kovai Build Mart</span>
        </div>
        <div className="user">
          <span className="user-name">{session.user.name}</span>
          <span className="user-role">{ROLE_LABELS[session.user.role] ?? session.user.role}</span>
          <button type="button" className="button-secondary" onClick={signOut}>
            Sign out
          </button>
        </div>
      </header>
      <main className="shell app-shell">
        <ItemList token={session.token} onSessionExpired={expire} />
      </main>
    </div>
  );
}
