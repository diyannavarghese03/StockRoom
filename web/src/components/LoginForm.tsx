import { useState, type FormEvent } from "react";
import { ApiError, login as apiLogin, type Session } from "../lib/api";

function messageFor(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.code === "invalid_credentials") return "That login or password is not right.";
    if (err.status === 429) return "Too many tries. Wait a few minutes, then try again.";
    if (err.status === 400) return "Enter your login and password.";
    if (err.status >= 500) return "StockRoom is having trouble right now. Try again in a minute.";
    return err.message;
  }
  return "Can't reach StockRoom. Check your connection and try again.";
}

export function LoginForm({
  onSignedIn,
  login = apiLogin,
}: {
  onSignedIn: (session: Session) => void;
  login?: typeof apiLogin;
}) {
  const [loginName, setLoginName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    if (!loginName.trim() || !password) {
      setError("Enter your login and password.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const session = await login(loginName.trim(), password);
      onSignedIn(session);
    } catch (err) {
      setError(messageFor(err));
      setBusy(false);
    }
  }

  return (
    <form className="login-form" onSubmit={submit} noValidate aria-describedby={error ? "login-error" : undefined}>
      <div className="field">
        <label htmlFor="login">Login</label>
        <input
          id="login"
          name="login"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          value={loginName}
          onChange={(e) => setLoginName(e.target.value)}
          disabled={busy}
          required
        />
      </div>
      <div className="field">
        <label htmlFor="password">Password</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          disabled={busy}
          required
        />
      </div>
      {error && (
        <p id="login-error" className="form-error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="button-primary" disabled={busy}>
        {busy ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
