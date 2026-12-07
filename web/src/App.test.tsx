import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";

function jwt(): string {
  const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, "");
  return `${b64({ alg: "HS256" })}.${b64({ exp: Math.floor(Date.now() / 1000) + 3600 })}.sig`;
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("App", () => {
  beforeEach(() => sessionStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  it("signs in, shows the user and their items, and signs out", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.endsWith("/api/v1/health")) return json(200, { status: "ok", database: "up", redis: "up", time: "" });
      if (url.endsWith("/api/v1/auth/login")) {
        return json(200, {
          token: jwt(),
          user: { id: "u", companyId: "c", name: "Test Admin", login: "test-admin", role: "ADMINISTRATOR", siteIds: [] },
        });
      }
      if (url.includes("/api/v1/items")) {
        return json(200, {
          items: [{ id: "i", code: "TMT-12", name: "TMT Bar 12mm", category: "Steel", brand: "B", sizeGrade: null, baseUnit: "KG", active: true }],
          total: 1,
          limit: 50,
          offset: 0,
        });
      }
      return json(404, { error: "not_found" });
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<App />);
    fireEvent.change(screen.getByLabelText("Login"), { target: { value: "test-admin" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "pw" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByText("Test Admin")).toBeInTheDocument();
    expect(screen.getByText("Administrator")).toBeInTheDocument();
    expect(await screen.findByText("TMT Bar 12mm")).toBeInTheDocument();
    expect(sessionStorage.getItem("stockroom.session")).toContain("Test Admin");

    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(screen.getByRole("heading", { name: "Sign in" })).toBeInTheDocument();
    expect(sessionStorage.getItem("stockroom.session")).toBeNull();
  });
});
