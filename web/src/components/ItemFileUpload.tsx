import { useEffect, useId, useRef, useState, type DragEvent, type RefObject } from "react";
import {
  ApiError,
  fetchReport as apiFetchReport,
  uploadItemFile as apiUploadItemFile,
  type ItemFileLoadResult,
} from "../lib/api";

/** Matches the API's limit (api/src/modules/loader/routes.ts). */
const MAX_BYTES = 10 * 1024 * 1024;

type State =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "done"; result: ItemFileLoadResult; fileName: string }
  | { kind: "error"; message: string };

const n = (value: number) => value.toLocaleString("en-IN");

function sizeLabel(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Why a chosen file can't be sent, or null when it can. */
function checkFile(file: File): string | null {
  if (!file.name.toLowerCase().endsWith(".xlsx")) return "Choose the item file saved as an Excel workbook (.xlsx).";
  if (file.size === 0) return "That file is empty.";
  if (file.size > MAX_BYTES) return `That file is ${sizeLabel(file.size)}. The limit is 10 MB.`;
  return null;
}

function messageFor(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 403) return "Only an Administrator can load the item file.";
    if (err.status === 413) return "That file is too large. The limit is 10 MB.";
    if (err.status === 400) return "That file is not an Excel workbook (.xlsx).";
    if (err.status === 422) return err.message;
    if (err.status >= 500) return "The server could not load the file just now. Try again in a few minutes; loading it twice is safe.";
  }
  return "The file could not be loaded. Check your connection and try again; loading it twice is safe.";
}

export function ItemFileUpload({
  token,
  onSessionExpired,
  onLoaded,
  uploadItemFile = apiUploadItemFile,
  fetchReport = apiFetchReport,
}: {
  token: string;
  onSessionExpired: () => void;
  /** Called after a load that saved at least one new item, so the item list can refresh. */
  onLoaded?: () => void;
  uploadItemFile?: typeof apiUploadItemFile;
  fetchReport?: typeof apiFetchReport;
}) {
  const inputId = useId();
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [state, setState] = useState<State>({ kind: "idle" });
  const [reportError, setReportError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  // One live region that is always on the page, so screen readers announce every change to it.
  const [announcement, setAnnouncement] = useState("");
  const resultHeadingRef = useRef<HTMLHeadingElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const loading = state.kind === "loading";

  // Stop a running load if the screen goes away (for example on sign out).
  useEffect(() => () => controllerRef.current?.abort(), []);

  // The Load button is disabled while loading, so give focus to the outcome when it arrives.
  useEffect(() => {
    if (state.kind === "done") resultHeadingRef.current?.focus();
    if (state.kind === "error") errorRef.current?.focus();
  }, [state.kind]);

  function choose(next: File | undefined) {
    if (!next || loading) return;
    const problem = checkFile(next);
    setFile(next);
    setFileError(problem);
    setState({ kind: "idle" });
    setAnnouncement(problem ?? `${next.name} chosen.`);
  }

  function onDrop(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    setDragging(false);
    choose(e.dataTransfer.files[0]);
  }

  async function load() {
    if (!file || fileError || loading) return;
    const controller = new AbortController();
    controllerRef.current = controller;
    setState({ kind: "loading" });
    setReportError(null);
    setAnnouncement("Loading items. This can take a minute.");
    try {
      const result = await uploadItemFile(token, file, controller.signal);
      if (controller.signal.aborted) return;
      setState({ kind: "done", result, fileName: file.name });
      setAnnouncement(
        result.saved.itemsCreated > 0
          ? `Items loaded: ${n(result.saved.itemsCreated)} new items.`
          : "Already loaded: nothing new to save.",
      );
      if (result.saved.itemsCreated > 0) onLoaded?.();
    } catch (err) {
      if (controller.signal.aborted) return;
      if (err instanceof ApiError && err.status === 401) {
        onSessionExpired();
        return;
      }
      const message = messageFor(err);
      setState({ kind: "error", message });
      setAnnouncement(message);
    }
  }

  async function downloadReport(result: ItemFileLoadResult) {
    if (downloading) return;
    setDownloading(true);
    setReportError(null);
    try {
      const blob = await fetchReport(token, result.report);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `item-file-report-${result.fileSha256.slice(0, 12)}.csv`;
      document.body.append(a);
      a.click();
      a.remove();
      // Some browsers still read the file after click() returns, so free it a little later.
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onSessionExpired();
        return;
      }
      setReportError("The report could not be downloaded. Try again.");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <section aria-labelledby="upload-heading" className="card upload-card">
      <h2 id="upload-heading">Load item file</h2>
      <p className="upload-intro">
        Load the item master exported from the old system. Each row is checked against the correction rules;
        every change is listed in the row report for Accounts to check.
      </p>
      <ul className="upload-facts">
        <li>Loading the same file again is safe: items already loaded are left as they are.</li>
        <li>Opening stock is not loaded yet. It waits for the yard file marked in kg or bundles.</li>
      </ul>

      <label
        htmlFor={inputId}
        className={`dropzone${dragging ? " dropzone-active" : ""}${loading ? " dropzone-disabled" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          if (!loading) setDragging(true);
        }}
        onDragLeave={(e) => {
          // Moving over the icon or text inside the area is not leaving it.
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
        }}
        onDrop={onDrop}
      >
        <svg className="dropzone-icon" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 16V4m0 0-4.5 4.5M12 4l4.5 4.5M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
        </svg>
        {file ? (
          <span className="dropzone-file" id={`${inputId}-chosen`}>
            <strong>{file.name}</strong>
            <span className="muted"> · {sizeLabel(file.size)}</span>
          </span>
        ) : (
          <span>
            <strong>Choose the item file</strong> <span className="muted">or drop it here</span>
          </span>
        )}
        <span className="dropzone-hint">Excel workbook (.xlsx), up to 10 MB</span>
        <input
          id={inputId}
          className="visually-hidden"
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          disabled={loading}
          aria-label="Item file"
          aria-describedby={[file && `${inputId}-chosen`, fileError && `${inputId}-error`].filter(Boolean).join(" ") || undefined}
          onChange={(e) => {
            choose(e.target.files?.[0]);
            // Let the same file be chosen again after a load.
            e.target.value = "";
          }}
        />
      </label>
      {fileError && (
        <p id={`${inputId}-error`} className="form-error">
          {fileError}
        </p>
      )}

      <div className="upload-actions">
        <button type="button" className="button-primary" onClick={load} disabled={!file || !!fileError || loading}>
          {loading && <span className="spinner" aria-hidden="true" />}
          {loading ? "Loading items…" : "Load items"}
        </button>
        {loading && <p className="status-line">This can take a minute for the full file. Keep this page open.</p>}
      </div>

      {state.kind === "error" && (
        <p className="form-error upload-error" ref={errorRef} tabIndex={-1}>
          {state.message}
        </p>
      )}

      {state.kind === "done" && (
        <LoadResult
          result={state.result}
          fileName={state.fileName}
          onDownload={() => void downloadReport(state.result)}
          downloading={downloading}
          reportError={reportError}
          headingRef={resultHeadingRef}
        />
      )}

      <p className="visually-hidden" role="status">
        {announcement}
      </p>
    </section>
  );
}

function LoadResult({
  result,
  fileName,
  onDownload,
  downloading,
  reportError,
  headingRef,
}: {
  result: ItemFileLoadResult;
  fileName: string;
  onDownload: () => void;
  downloading: boolean;
  reportError: string | null;
  headingRef: RefObject<HTMLHeadingElement>;
}) {
  const { summary, saved } = result;
  const reload = saved.itemsCreated === 0 && saved.itemsAlreadyThere > 0;
  return (
    <div className="load-result">
      <h3 ref={headingRef} tabIndex={-1}>
        {reload ? "Already loaded: nothing new to save" : "Items loaded"}
      </h3>
      <p className="muted load-file">{fileName}</p>
      <dl className="stats">
        <div className="stat">
          <dt>Rows read</dt>
          <dd>{n(summary.rows)}</dd>
        </div>
        <div className="stat stat-strong">
          <dt>New items</dt>
          <dd>{n(saved.itemsCreated)}</dd>
        </div>
        <div className="stat">
          <dt>Already there</dt>
          <dd>{n(saved.itemsAlreadyThere)}</dd>
        </div>
        <div className="stat">
          <dt>Rows corrected</dt>
          <dd>{n(summary.corrected)}</dd>
        </div>
        <div className="stat">
          <dt>Rows skipped</dt>
          <dd>{n(summary.skipped)}</dd>
        </div>
      </dl>
      <ul className="load-details">
        <li>
          New groups {n(saved.categoriesCreated)}, brands {n(saved.brandsCreated)}, suppliers{" "}
          {n(saved.suppliersCreated)}, second units {n(saved.conversionsSaved)}.
        </li>
        <li>
          Opening stock is not loaded yet: {n(summary.quantitiesLoaded)} site quantities are ready and wait for
          the marked yard file; {n(summary.quantitiesHeld)} more are held for the client to confirm.
        </li>
      </ul>
      {saved.conversionsSkipped.length > 0 && (
        <details className="load-skipped">
          <summary>{n(saved.conversionsSkipped.length)} second units not saved</summary>
          <ul>
            {saved.conversionsSkipped.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </details>
      )}
      <button type="button" className="button-secondary" onClick={onDownload} disabled={downloading}>
        {downloading ? "Downloading…" : "Download row report (CSV)"}
      </button>
      {reportError && (
        <p className="form-error" role="alert">
          {reportError}
        </p>
      )}
    </div>
  );
}
