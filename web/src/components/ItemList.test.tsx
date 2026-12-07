import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ApiError, type ItemPage, type ItemSummary } from "../lib/api";
import { ItemList } from "./ItemList";

const item = (n: number, extra: Partial<ItemSummary> = {}): ItemSummary => ({
  id: `i${n}`,
  code: `ITM-${String(n).padStart(4, "0")}`,
  name: `Item ${n}`,
  category: "Steel",
  brand: "Brand A",
  sizeGrade: null,
  baseUnit: "KG",
  active: true,
  ...extra,
});

const page = (items: ItemSummary[], total: number, offset = 0): ItemPage => ({ items, total, limit: 50, offset });

describe("ItemList", () => {
  it("shows items with a count and pages forward", async () => {
    const fetchItems = vi
      .fn()
      .mockImplementation(async (_t: string, q: { offset?: number }) =>
        q.offset ? page([item(51)], 51, 50) : page(Array.from({ length: 50 }, (_, i) => item(i + 1)), 51),
      );
    render(<ItemList token="tok" onSessionExpired={vi.fn()} fetchItems={fetchItems} debounceMs={0} />);

    expect(await screen.findByText("Showing 1–50 of 51 items")).toBeInTheDocument();
    const rows = within(screen.getByRole("table")).getAllByRole("row");
    expect(rows).toHaveLength(51); // header + 50
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("Showing 51–51 of 51 items")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
    expect(fetchItems).toHaveBeenLastCalledWith("tok", { search: undefined, limit: 50, offset: 50 }, expect.anything());
  });

  it("searches and shows a clear message when nothing matches", async () => {
    const fetchItems = vi
      .fn()
      .mockImplementation(async (_t: string, q: { search?: string }) => (q.search ? page([], 0) : page([item(1)], 1)));
    render(<ItemList token="tok" onSessionExpired={vi.fn()} fetchItems={fetchItems} debounceMs={0} />);
    await screen.findByText("Showing 1–1 of 1 items");

    fireEvent.change(screen.getByLabelText("Search items"), { target: { value: "  zzz " } });
    expect(await screen.findByText("No items match “zzz”.")).toBeInTheDocument();
  });

  it("explains an empty item master", async () => {
    render(<ItemList token="tok" onSessionExpired={vi.fn()} fetchItems={async () => page([], 0)} debounceMs={0} />);
    expect(await screen.findByText(/No items yet/)).toBeInTheDocument();
  });

  it("marks inactive items", async () => {
    render(
      <ItemList
        token="tok"
        onSessionExpired={vi.fn()}
        fetchItems={async () => page([item(1, { active: false })], 1)}
        debounceMs={0}
      />,
    );
    expect(await screen.findByText("Inactive")).toBeInTheDocument();
  });

  it("signs the user out when the token is no longer accepted", async () => {
    const onSessionExpired = vi.fn();
    render(
      <ItemList
        token="tok"
        onSessionExpired={onSessionExpired}
        fetchItems={async () => {
          throw new ApiError(401, "unauthorized", "x");
        }}
        debounceMs={0}
      />,
    );
    await vi.waitFor(() => expect(onSessionExpired).toHaveBeenCalled());
  });

  it("shows an error when items cannot be loaded", async () => {
    render(
      <ItemList
        token="tok"
        onSessionExpired={vi.fn()}
        fetchItems={async () => {
          throw new ApiError(500, "internal_error", "x");
        }}
        debounceMs={0}
      />,
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("Items could not be loaded");
  });
});
