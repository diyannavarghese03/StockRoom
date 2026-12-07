import { useCallback, useState } from "react";
import { ItemFileUpload } from "./components/ItemFileUpload";
import { ItemList } from "./components/ItemList";
import { LoginForm } from "./components/LoginForm";
import { Wordmark } from "./components/Logo";
import { StatusPill } from "./components/StatusPill";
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
  const [view, setView] = useState<"items" | "upload">("items");
  // Changes after a load saves new items, so the item list fetches again.
  const [itemsVersion, setItemsVersion] = useState(0);
  const itemsChanged = useCallback(() => setItemsVersion((v) => v + 1), []);

  const signIn = useCallback((s: Session) => {
    saveSession(s);
    setNotice(null);
    setSession(s);
  }, []);

  const signOut = useCallback(() => {
    clearSession();
    setSession(null);
    setView("items");
  }, []);

  const expire = useCallback(() => {
    clearSession();
    setSession(null);
    setView("items");
    setNotice("Your session ended. Sign in again.");
  }, []);

  if (!session) {
    return (
      <div className="login-page">
        <aside className="login-brand" aria-label="About StockRoom">
          <div className="login-brand-inner">
            <Wordmark />
            <div className="login-pitch">
              <p className="eyebrow">Kovai Build Mart</p>
              <p className="login-headline">Stock you can trust, from yard to showroom.</p>
              <ul className="login-points">
                <li>Every change is recorded with who made it and when.</li>
                <li>Steel by kilogram or bar, tiles by box or square metre.</li>
                <li>Good stock, seconds and scrap are always kept apart.</li>
              </ul>
            </div>
            <svg className="login-stack" viewBox="0 0 240 120" aria-hidden="true">
              <rect x="0" y="96" width="240" height="18" rx="3" />
              <rect x="18" y="74" width="204" height="18" rx="3" />
              <rect x="40" y="52" width="160" height="18" rx="3" />
              <rect x="66" y="30" width="108" height="18" rx="3" />
              <rect x="94" y="8" width="52" height="18" rx="3" />
            </svg>
          </div>
        </aside>
        <main className="login-main">
          <div className="login-panel">
            <div className="login-mobile-brand">
              <Wordmark />
              <p className="eyebrow login-mobile-client">Kovai Build Mart</p>
            </div>
            <h1 className="login-title">Sign in</h1>
            <p className="login-subtitle">Use the login your administrator gave you.</p>
            {notice && (
              <p className="notice" role="status">
                {notice}
              </p>
            )}
            <LoginForm onSignedIn={signIn} />
            <p className="login-help">Forgot your password? Ask your administrator.</p>
            <StatusPill />
          </div>
        </main>
      </div>
    );
  }

  const isAdmin = session.user.role === "ADMINISTRATOR";
  // Only Administrators can load the file; anyone else always sees the item list.
  const currentView = isAdmin ? view : "items";

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <Wordmark />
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
      {isAdmin && (
        <nav className="app-nav" aria-label="Sections">
          <button
            type="button"
            className="nav-tab"
            aria-current={currentView === "items" ? "page" : undefined}
            onClick={() => setView("items")}
          >
            Items
          </button>
          <button
            type="button"
            className="nav-tab"
            aria-current={currentView === "upload" ? "page" : undefined}
            onClick={() => setView("upload")}
          >
            Load item file
          </button>
        </nav>
      )}
      <main className="shell app-shell">
        {/* Both stay mounted, so a load keeps running and its result stays on screen when switching. */}
        <div hidden={currentView !== "items"}>
          <ItemList key={itemsVersion} token={session.token} onSessionExpired={expire} />
        </div>
        {isAdmin && (
          <div hidden={currentView !== "upload"}>
            <ItemFileUpload token={session.token} onSessionExpired={expire} onLoaded={itemsChanged} />
          </div>
        )}
      </main>
    </div>
  );
}
