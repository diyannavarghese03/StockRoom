import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { createApp, type HealthProbe } from "../src/app.js";

const up: HealthProbe = async () => "ok";
const webDir = mkdtempSync(path.join(tmpdir(), "stockroom-web-"));
writeFileSync(path.join(webDir, "index.html"), "<!doctype html><title>StockRoom</title>");
writeFileSync(path.join(webDir, "app.js"), "console.log('app');");

afterAll(() => rmSync(webDir, { recursive: true, force: true }));

function app(dir?: string) {
  return createApp({ corsOrigins: [], probes: { database: up, redis: up }, webDir: dir });
}

describe("serving the web app", () => {
  it("serves the home page", async () => {
    const res = await request(app(webDir)).get("/");
    expect(res.status).toBe(200);
    expect(res.text).toContain("<title>StockRoom</title>");
  });

  it("serves built files", async () => {
    const res = await request(app(webDir)).get("/app.js");
    expect(res.status).toBe(200);
    expect(res.text).toContain("console.log");
  });

  it("serves the app for other page addresses", async () => {
    const res = await request(app(webDir)).get("/stock/123");
    expect(res.status).toBe(200);
    expect(res.text).toContain("<title>StockRoom</title>");
  });

  it("keeps unknown API routes as JSON 404s", async () => {
    const res = await request(app(webDir)).get("/api/v1/nope");
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "not_found" });
  });

  it("still answers the health check", async () => {
    const res = await request(app(webDir)).get("/api/v1/health");
    expect(res.status).toBe(200);
  });

  it("serves nothing when the web app is not built", async () => {
    const res = await request(app(path.join(webDir, "missing"))).get("/");
    expect(res.status).toBe(404);
  });
});
