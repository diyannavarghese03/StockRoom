import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Health } from "../lib/api";
import { SystemStatus } from "./SystemStatus";

const health = (overrides: Partial<Health>): Health => ({
  status: "ok",
  database: "up",
  redis: "up",
  time: "2026-11-28T00:00:00.000Z",
  ...overrides,
});

describe("SystemStatus", () => {
  it("shows every part as up when the API is healthy", async () => {
    render(<SystemStatus load={async () => health({})} />);
    expect(await screen.findByText("Running")).toBeInTheDocument();
    expect(screen.getAllByText("Up")).toHaveLength(2);
  });

  it("shows which part is down", async () => {
    render(<SystemStatus load={async () => health({ status: "degraded", redis: "down" })} />);
    expect(await screen.findByText("Degraded")).toBeInTheDocument();
    expect(screen.getByText("Down")).toBeInTheDocument();
  });

  it("explains when the API cannot be reached", async () => {
    render(
      <SystemStatus
        load={async () => {
          throw new Error("Failed to fetch");
        }}
      />,
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("not reachable");
  });
});
