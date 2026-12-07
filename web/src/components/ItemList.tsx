import { useEffect, useRef, useState } from "react";
import { ApiError, fetchItems as apiFetchItems, type ItemPage } from "../lib/api";

const PAGE_SIZE = 50;

type State =
  | { kind: "loading" }
  | { kind: "ready"; page: ItemPage }
  | { kind: "error"; message: string };

export function ItemList({
  token,
  onSessionExpired,
  fetchItems = apiFetchItems,
  debounceMs = 300,
}: {
  token: string;
  onSessionExpired: () => void;
  fetchItems?: typeof apiFetchItems;
  debounceMs?: number;
}) {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);
  const [state, setState] = useState<State>({ kind: "loading" });
  const headingRef = useRef<HTMLHeadingElement>(null);

  function goTo(nextOffset: number) {
    setOffset(nextOffset);
    // Bring the start of the list back into view after Previous or Next.
    headingRef.current?.scrollIntoView?.({ block: "start" });
  }

  // Wait until typing pauses before asking the API.
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
      setOffset(0);
    }, debounceMs);
    return () => clearTimeout(t);
  }, [searchInput, debounceMs]);

  useEffect(() => {
    const controller = new AbortController();
    // The previous page stays on screen until the next one arrives.
    fetchItems(token, { search: search || undefined, limit: PAGE_SIZE, offset }, controller.signal)
      .then((page) => setState({ kind: "ready", page }))
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof ApiError && err.status === 401) {
          onSessionExpired();
          return;
        }
        setState({ kind: "error", message: "Items could not be loaded. Try again in a minute." });
      });
    return () => controller.abort();
  }, [token, search, offset, fetchItems, onSessionExpired]);

  const page = state.kind === "ready" ? state.page : null;
  const first = page && page.total > 0 ? page.offset + 1 : 0;
  const last = page ? page.offset + page.items.length : 0;

  return (
    <section aria-labelledby="items-heading" className="card items-card">
      <div className="items-header">
        <h2 id="items-heading" ref={headingRef}>
          Items
        </h2>
        <div className="field search-field">
          <label htmlFor="item-search" className="visually-hidden">
            Search items
          </label>
          <input
            id="item-search"
            type="search"
            placeholder="Search by code or name"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>
      </div>

      {state.kind === "loading" && <p className="status-line">Loading items…</p>}

      {state.kind === "error" && (
        <p className="status-line status-down" role="alert">
          {state.message}
        </p>
      )}

      {page && page.total === 0 && (
        <p className="empty-state">
          {search
            ? `No items match “${search}”.`
            : "No items yet. An administrator adds them by loading the item file."}
        </p>
      )}

      {page && page.total > 0 && (
        <>
          <p className="result-count" aria-live="polite">
            Showing {first.toLocaleString("en-IN")}–{last.toLocaleString("en-IN")} of{" "}
            {page.total.toLocaleString("en-IN")} items
          </p>
          <div className="table-scroll">
            <table className="item-table">
              <thead>
                <tr>
                  <th scope="col">Code</th>
                  <th scope="col">Name</th>
                  <th scope="col">Category</th>
                  <th scope="col">Brand</th>
                  <th scope="col">Unit</th>
                </tr>
              </thead>
              <tbody>
                {page.items.map((item) => (
                  <tr key={item.id} className={item.active ? undefined : "inactive"}>
                    <td className="mono" data-label="Code">
                      {item.code}
                    </td>
                    <td data-label="Name">
                      <span>
                        {item.name}
                        {item.sizeGrade ? <span className="muted"> · {item.sizeGrade}</span> : null}
                        {!item.active && <span className="badge">Inactive</span>}
                      </span>
                    </td>
                    <td data-label="Category">{item.category}</td>
                    <td data-label="Brand">{item.brand}</td>
                    <td data-label="Unit">{item.baseUnit}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <nav className="pager" aria-label="Item pages">
            <button
              type="button"
              className="button-secondary"
              onClick={() => goTo(Math.max(0, page.offset - PAGE_SIZE))}
              disabled={page.offset === 0}
            >
              Previous
            </button>
            <button
              type="button"
              className="button-secondary"
              onClick={() => goTo(page.offset + PAGE_SIZE)}
              disabled={last >= page.total}
            >
              Next
            </button>
          </nav>
        </>
      )}
    </section>
  );
}
