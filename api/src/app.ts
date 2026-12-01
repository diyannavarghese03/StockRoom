import { existsSync } from "node:fs";
import path from "node:path";
import express, { type Express, type NextFunction, type Request, type Response } from "express";

function isBodyParseError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    (err as { type?: unknown }).type === "entity.parse.failed"
  );
}

/** A dependency the health check probes. Resolves when up, rejects when down. */
export type HealthProbe = () => Promise<unknown>;

export interface AppDeps {
  probes: {
    database: HealthProbe;
    redis: HealthProbe;
  };
  corsOrigins: string[];
  /**
   * Folder holding the built web app (web/dist). When set and built, the API
   * also serves the website, so staging and production need one address only.
   */
  webDir?: string;
}

const PROBE_TIMEOUT_MS = 2000;

async function probe(check: HealthProbe): Promise<"up" | "down"> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("timeout")), PROBE_TIMEOUT_MS);
  });
  try {
    await Promise.race([check(), timeout]);
    return "up";
  } catch {
    return "down";
  } finally {
    clearTimeout(timer);
  }
}

export function createApp(deps: AppDeps): Express {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "1mb" }));

  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && deps.corsOrigins.includes(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
    }
    if (req.method === "OPTIONS") {
      res.sendStatus(204);
      return;
    }
    next();
  });

  // Fixed address (BRD Annexure A.3): the LogicVeda platform calls this.
  app.get("/api/v1/health", async (_req, res) => {
    const [database, redis] = await Promise.all([
      probe(deps.probes.database),
      probe(deps.probes.redis),
    ]);
    const ok = database === "up" && redis === "up";
    res.status(ok ? 200 : 503).json({
      status: ok ? "ok" : "degraded",
      database,
      redis,
      time: new Date().toISOString(),
    });
  });

  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "not_found" });
  });

  const webIndex = deps.webDir ? path.join(deps.webDir, "index.html") : undefined;
  if (deps.webDir && webIndex && existsSync(webIndex)) {
    app.use(express.static(deps.webDir, { index: false, maxAge: "1h" }));
    // Any other page address loads the web app, which shows the right screen.
    app.use((req, res, next) => {
      if (req.method !== "GET" && req.method !== "HEAD") {
        next();
        return;
      }
      res.setHeader("Cache-Control", "no-cache");
      res.sendFile(webIndex);
    });
  }

  // Last in the chain: always answer in JSON and never leak a stack trace.
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    if (isBodyParseError(err)) {
      res.status(400).json({ error: "invalid_json" });
      return;
    }
    console.error(err);
    res.status(500).json({ error: "internal_error" });
  });

  return app;
}
