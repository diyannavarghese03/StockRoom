import { useEffect, useRef, useState, type ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { CloseIcon, ItemsIcon, MenuIcon, OverviewIcon, SignOutIcon, UploadIcon } from "../components/icons";
import { Wordmark } from "../components/Logo";
import { ROLE_LABELS } from "../lib/roles";
import { ErrorBoundary } from "./ErrorBoundary";
import { OfflineBanner } from "./OfflineBanner";
import { useSession } from "./session";

interface NavEntry {
  to: string;
  label: string;
  icon: ReactNode;
  end?: boolean;
  adminOnly?: boolean;
}

const NAV: Array<{ heading: string; entries: NavEntry[] }> = [
  {
    heading: "Stock",
    entries: [
      { to: "/", label: "Overview", icon: <OverviewIcon />, end: true },
      { to: "/items", label: "Items", icon: <ItemsIcon /> },
    ],
  },
  {
    heading: "Administration",
    entries: [{ to: "/import", label: "Load item file", icon: <UploadIcon />, adminOnly: true }],
  },
];

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "")).toUpperCase() || "?";
}

/** The signed-in frame: sidebar navigation (a drawer on phones), offline notice, and the page. */
export function AppLayout({ children }: { children: ReactNode }) {
  const { session, signOut } = useSession();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const isAdmin = session.user.role === "ADMINISTRATOR";

  // A new page: close the drawer and move focus to the page, as a full page load would
  // (not on the first page, where focus starts at the top anyway).
  const [shownPath, setShownPath] = useState(location.pathname);
  if (shownPath !== location.pathname) {
    setShownPath(location.pathname);
    setDrawerOpen(false);
  }
  const firstPage = useRef(true);
  useEffect(() => {
    if (firstPage.current) {
      firstPage.current = false;
      return;
    }
    mainRef.current?.focus({ preventScroll: true });
  }, [location.pathname]);

  // Escape closes the drawer and gives focus back to the menu button.
  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDrawerOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  const sections = NAV.map((s) => ({ ...s, entries: s.entries.filter((e) => !e.adminOnly || isAdmin) })).filter(
    (s) => s.entries.length > 0,
  );

  return (
    <div className={`layout${drawerOpen ? " layout-drawer-open" : ""}`}>
      <a className="skip-link" href="#main">
        Skip to content
      </a>

      <header className="mobile-bar">
        <button
          ref={menuButtonRef}
          type="button"
          className="icon-button"
          aria-label={drawerOpen ? "Close menu" : "Open menu"}
          aria-expanded={drawerOpen}
          aria-controls="sidebar"
          onClick={() => setDrawerOpen((open) => !open)}
        >
          {drawerOpen ? <CloseIcon /> : <MenuIcon />}
        </button>
        <Wordmark />
        <span className="avatar avatar-small" aria-hidden="true">
          {initials(session.user.name)}
        </span>
      </header>

      <div className="scrim" aria-hidden="true" onClick={() => setDrawerOpen(false)} />

      <aside id="sidebar" className="sidebar" aria-label="Main menu">
        <div className="sidebar-brand">
          <Wordmark />
          <span className="sidebar-client">Kovai Build Mart</span>
        </div>
        <nav className="sidebar-nav" aria-label="Main">
          {sections.map((section) => (
            <div key={section.heading} className="nav-section">
              <p className="nav-heading">{section.heading}</p>
              <ul>
                {section.entries.map((entry) => (
                  <li key={entry.to}>
                    <NavLink to={entry.to} end={entry.end} className="nav-link">
                      {entry.icon}
                      <span>{entry.label}</span>
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="sidebar-user">
          <span className="avatar" aria-hidden="true">
            {initials(session.user.name)}
          </span>
          <span className="sidebar-user-text">
            <span className="sidebar-user-name">{session.user.name}</span>
            <span className="sidebar-user-role">{ROLE_LABELS[session.user.role] ?? session.user.role}</span>
          </span>
          <button type="button" className="icon-button sidebar-signout" onClick={signOut} aria-label="Sign out" title="Sign out">
            <SignOutIcon />
          </button>
        </div>
      </aside>

      <div className="layout-main">
        <OfflineBanner />
        <main id="main" ref={mainRef} tabIndex={-1} className="page">
          <ErrorBoundary resetKey={location.pathname}>{children}</ErrorBoundary>
        </main>
      </div>
    </div>
  );
}
