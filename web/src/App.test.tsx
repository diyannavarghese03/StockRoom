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

    // Administrators can switch to loading the item file.
    fireEvent.click(screen.getByRole("button", { name: "Load item file" }));
    expect(screen.getByRole("heading", { name: "Load item file" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Load item file" })).toHaveAttribute("aria-current", "page");
    fireEvent.click(screen.getByRole("button", { name: "Items" }));
    expect(await screen.findByText("TMT Bar 12mm")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(screen.getByRole("heading", { name: "Sign in" })).toBeInTheDocument();
    expect(sessionStorage.getItem("stockroom.session")).toBeNull();
  });

  it("keeps a running load and its result when switching to Items and back", async () => {
    sessionStorage.setItem(
      "stockroom.session",
      JSON.stringify({
        token: jwt(),
        user: { id: "u", companyId: "c", name: "Test Admin", login: "a", role: "ADMINISTRATOR", siteIds: [] },
      }),
    );
    let finishUpload: (r: Response) => void = () => {};
    const itemCalls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.includes("/api/v1/imports/item-file")) return new Promise<Response>((resolve) => (finishUpload = resolve));
        itemCalls.push(url);
        return json(200, { items: [], total: 0, limit: 50, offset: 0 });
      }),
    );
    render(<App />);
    await screen.findByText(/No items yet/);

    fireEvent.click(screen.getByRole("button", { name: "Load item file" }));
    fireEvent.change(screen.getByLabelText("Item file"), { target: { files: [new File([new Uint8Array(10)], "items.xlsx")] } });
    fireEvent.click(screen.getByRole("button", { name: "Load items" }));
    fireEvent.click(screen.getByRole("button", { name: "Items" }));

    const callsBefore = itemCalls.length;
    finishUpload(
      json(200, {
        fileSha256: "a".repeat(64),
        summary: { rows: 1, loaded: 1, corrected: 0, skipped: 0, items: 1, quantitiesLoaded: 0, quantitiesHeld: 0 },
        saved: {
          itemsCreated: 1,
          itemsAlreadyThere: 0,
          categoriesCreated: 1,
          brandsCreated: 1,
          suppliersCreated: 0,
          unitsCreated: 0,
          conversionsSaved: 0,
          conversionsSkipped: [],
          openingStock: "held",
        },
        report: `/api/v1/imports/item-file/${"a".repeat(64)}/report`,
      }),
    );
    // The item list fetches again because new items were saved.
    await vi.waitFor(() => expect(itemCalls.length).toBeGreaterThan(callsBefore));
    fireEvent.click(screen.getByRole("button", { name: "Load item file" }));
    expect(await screen.findByRole("heading", { name: "Items loaded" })).toBeInTheDocument();
  });

  it("shows no upload section to anyone but an Administrator", async () => {
    sessionStorage.setItem(
      "stockroom.session",
      JSON.stringify({
        token: jwt(),
        user: { id: "u", companyId: "c", name: "Test Viewer", login: "v", role: "VIEWER", siteIds: [] },
      }),
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json(200, { items: [], total: 0, limit: 50, offset: 0 })),
    );
    render(<App />);
    expect(await screen.findByText("Test Viewer")).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Sections" })).toBeNull();
    expect(screen.queryByText("Load item file")).toBeNull();
  });
});
