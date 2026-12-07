import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, type ItemFileLoadResult } from "../lib/api";
import { ItemFileUpload } from "./ItemFileUpload";

const result = (patch: Partial<ItemFileLoadResult["saved"]> = {}): ItemFileLoadResult => ({
  fileSha256: "a".repeat(64),
  summary: { rows: 6512, loaded: 1257, corrected: 5255, skipped: 0, items: 2890, quantitiesLoaded: 14068, quantitiesHeld: 3530 },
  saved: {
    itemsCreated: 2890,
    itemsAlreadyThere: 0,
    categoriesCreated: 10,
    brandsCreated: 18,
    suppliersCreated: 15,
    unitsCreated: 10,
    conversionsSaved: 91,
    conversionsSkipped: ["row 15: tile coverage per box is kept per receipt, not per item (D-011)"],
    openingStock: "held",
    ...patch,
  },
  report: `/api/v1/imports/item-file/${"a".repeat(64)}/report`,
});

const xlsx = (name = "items.xlsx", size = 2048) => new File([new Uint8Array(size)], name);

function pick(file: File) {
  fireEvent.change(screen.getByLabelText("Item file"), { target: { files: [file] } });
}

afterEach(() => vi.restoreAllMocks());

describe("ItemFileUpload", () => {
  it("loads the chosen file and shows what was saved", async () => {
    const uploadItemFile = vi.fn(async () => result());
    const onLoaded = vi.fn();
    render(<ItemFileUpload token="tok" onSessionExpired={vi.fn()} onLoaded={onLoaded} uploadItemFile={uploadItemFile} />);

    const button = screen.getByRole("button", { name: "Load items" });
    expect(button).toBeDisabled();
    const file = xlsx();
    pick(file);
    expect(screen.getByText("items.xlsx")).toBeInTheDocument();
    fireEvent.click(button);

    expect(await screen.findByRole("heading", { name: "Items loaded" })).toBeInTheDocument();
    expect(uploadItemFile).toHaveBeenCalledWith("tok", file, expect.any(AbortSignal));
    expect(screen.getByRole("heading", { name: "Items loaded" })).toHaveFocus();
    expect(screen.getByRole("status")).toHaveTextContent("Items loaded: 2,890 new items.");
    expect(screen.getByText("New items").nextSibling).toHaveTextContent("2,890");
    expect(screen.getByText("Rows read").nextSibling).toHaveTextContent("6,512");
    expect(screen.getByText("1 second units not saved")).toBeInTheDocument();
    expect(onLoaded).toHaveBeenCalledTimes(1);
  });

  it("says so when the file was already loaded", async () => {
    const onLoaded = vi.fn();
    render(
      <ItemFileUpload
        token="tok"
        onSessionExpired={vi.fn()}
        onLoaded={onLoaded}
        uploadItemFile={async () => result({ itemsCreated: 0, itemsAlreadyThere: 2890, conversionsSkipped: [] })}
      />,
    );
    pick(xlsx());
    fireEvent.click(screen.getByRole("button", { name: "Load items" }));
    expect(await screen.findByRole("heading", { name: "Already loaded: nothing new to save" })).toBeInTheDocument();
    expect(onLoaded).not.toHaveBeenCalled();
  });

  it("refuses files that are not .xlsx or are too large, before sending", () => {
    const uploadItemFile = vi.fn();
    render(<ItemFileUpload token="tok" onSessionExpired={vi.fn()} uploadItemFile={uploadItemFile} />);
    pick(xlsx("items.csv"));
    expect(screen.getByText(/saved as an Excel workbook/, { selector: ".form-error" })).toBeInTheDocument();
    expect(screen.getByLabelText("Item file")).toHaveAccessibleDescription(/items\.csv.*Excel workbook/s);
    expect(screen.getByRole("button", { name: "Load items" })).toBeDisabled();
    pick(xlsx("big.xlsx", 11 * 1024 * 1024));
    expect(screen.getByText(/The limit is 10 MB/, { selector: ".form-error" })).toBeInTheDocument();
    expect(uploadItemFile).not.toHaveBeenCalled();
  });

  it.each([
    [new ApiError(422, "load_failed", "Unexpected columns. Expected ITEM_NAME, GRP."), "Unexpected columns"],
    [new ApiError(413, "payload_too_large", "x"), "The limit is 10 MB"],
    [new ApiError(400, "not_an_xlsx_file", "x"), "not an Excel workbook"],
    [new ApiError(403, "forbidden", "x"), "Only an Administrator"],
    [new ApiError(500, "internal_error", "x"), "The server could not load the file"],
    [new TypeError("Failed to fetch"), "Check your connection"],
  ])("explains a failed load (%s)", async (error, text) => {
    render(
      <ItemFileUpload
        token="tok"
        onSessionExpired={vi.fn()}
        uploadItemFile={async () => {
          throw error;
        }}
      />,
    );
    pick(xlsx());
    fireEvent.click(screen.getByRole("button", { name: "Load items" }));
    const message = await screen.findByText(new RegExp(text), { selector: ".form-error" });
    expect(message).toHaveFocus();
    expect(screen.getByRole("status")).toHaveTextContent(text);
  });

  it("takes a file dropped on the area", () => {
    render(<ItemFileUpload token="tok" onSessionExpired={vi.fn()} uploadItemFile={vi.fn()} />);
    const area = screen.getByText("Choose the item file").closest("label") as HTMLElement;
    fireEvent.dragOver(area);
    expect(area).toHaveClass("dropzone-active");
    fireEvent.drop(area, { dataTransfer: { files: [xlsx("dropped.xlsx")] } });
    expect(area).not.toHaveClass("dropzone-active");
    expect(screen.getByText("dropped.xlsx")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Load items" })).toBeEnabled();
  });

  it("signs the user out when the token is no longer accepted", async () => {
    const onSessionExpired = vi.fn();
    render(
      <ItemFileUpload
        token="tok"
        onSessionExpired={onSessionExpired}
        uploadItemFile={async () => {
          throw new ApiError(401, "unauthorized", "x");
        }}
      />,
    );
    pick(xlsx());
    fireEvent.click(screen.getByRole("button", { name: "Load items" }));
    await vi.waitFor(() => expect(onSessionExpired).toHaveBeenCalled());
  });

  it("downloads the row report with the token", async () => {
    const fetchReport = vi.fn(async () => new Blob(["row,outcome\n"], { type: "text/csv" }));
    vi.stubGlobal("URL", Object.assign(Object.create(URL), { createObjectURL: vi.fn(() => "blob:report"), revokeObjectURL: vi.fn() }));
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    render(
      <ItemFileUpload token="tok" onSessionExpired={vi.fn()} uploadItemFile={async () => result()} fetchReport={fetchReport} />,
    );
    pick(xlsx());
    fireEvent.click(screen.getByRole("button", { name: "Load items" }));
    fireEvent.click(await screen.findByRole("button", { name: "Download row report (CSV)" }));
    await vi.waitFor(() => expect(click).toHaveBeenCalled());
    expect(fetchReport).toHaveBeenCalledWith("tok", result().report);
    vi.unstubAllGlobals();
  });
});
