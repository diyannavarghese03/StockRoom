import { useEffect, useState } from "react";
import { fetchHealth, type Health } from "../lib/api";

type State =
  | { kind: "loading" }
  | { kind: "ready"; health: Health }
  | { kind: "error"; message: string };

const LABELS: Record<"database" | "redis", string> = {
  database: "Database",
  redis: "Job queue",
};

export function SystemStatus({ load = fetchHealth }: { load?: typeof fetchHealth }) {
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal)
      .then((health) => setState({ kind: "ready", health }))
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setState({ kind: "error", message: err instanceof Error ? err.message : "Unknown error" });
      });
    return () => controller.abort();
  }, [load]);

  if (state.kind === "loading") {
    return <p className="status-line">Checking the API…</p>;
  }

  if (state.kind === "error") {
    return (
      <p className="status-line status-down" role="alert">
        The API is not reachable. Is it running on port 4000? ({state.message})
      </p>
    );
  }

  const { health } = state;
  return (
    <ul className="status-list" aria-label="System status">
      <li className={health.status === "ok" ? "status-up" : "status-down"}>
        <span>API</span>
        <strong>{health.status === "ok" ? "Running" : "Degraded"}</strong>
      </li>
      {(["database", "redis"] as const).map((key) => (
        <li key={key} className={health[key] === "up" ? "status-up" : "status-down"}>
          <span>{LABELS[key]}</span>
          <strong>{health[key] === "up" ? "Up" : "Down"}</strong>
        </li>
      ))}
    </ul>
  );
}
