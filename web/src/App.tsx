import { SystemStatus } from "./components/SystemStatus";

export default function App() {
  return (
    <main className="shell">
      <header>
        <p className="eyebrow">Kovai Build Mart</p>
        <h1>StockRoom</h1>
        <p className="lede">Stock control for the yards and showrooms. Release 1.0 is in progress.</p>
      </header>
      <section aria-labelledby="status-heading" className="card">
        <h2 id="status-heading">System status</h2>
        <SystemStatus />
      </section>
    </main>
  );
}
