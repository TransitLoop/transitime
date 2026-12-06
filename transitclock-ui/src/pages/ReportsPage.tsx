import { FormEvent, useState } from "react";
import Shell from "../components/Shell";
import { savedAgency } from "../feed";

type Row = Record<string, string | number | null>;

export default function ReportsPage() {
  const [agencyId, setAgencyId] = useState(savedAgency);
  const [beginDate, setBeginDate] = useState("");
  const [vehicleId, setVehicleId] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState("");

  async function run(path: string) {
    setError("");
    const params = new URLSearchParams({ agencyId, beginDate, vehicleId, numDays: "1" });
    const response = await fetch(`/api/v1/admin/reports/${path}?${params.toString()}`, { credentials: "include" });
    const body = await response.json() as { data?: Row[]; error?: string };
    if (!response.ok) {
      setError(body.error ?? "Report failed");
      setRows([]);
      return;
    }
    setRows(body.data ?? []);
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    run("avl").catch((caught: Error) => setError(caught.message));
  }

  const columns = rows[0] ? Object.keys(rows[0]) : [];

  return (
    <Shell title="Reports">
      <form onSubmit={onSubmit} className="mb-4 grid gap-3 rounded-xl border border-[var(--border)] bg-white p-4 md:grid-cols-4">
        <input className="rounded-md border border-[var(--border)] px-3 py-2" placeholder="Agency id" value={agencyId} onChange={(event) => setAgencyId(event.target.value)} />
        <input className="rounded-md border border-[var(--border)] px-3 py-2" placeholder="MM-dd-yyyy" value={beginDate} onChange={(event) => setBeginDate(event.target.value)} />
        <input className="rounded-md border border-[var(--border)] px-3 py-2" placeholder="Vehicle id" value={vehicleId} onChange={(event) => setVehicleId(event.target.value)} />
        <div className="flex gap-2">
          <button className="rounded-md bg-neutral-900 px-3 py-2 text-sm text-white" type="submit">AVL</button>
          <button className="rounded-md border border-[var(--border)] px-3 py-2 text-sm" type="button" onClick={() => run("last-avl")}>Last positions</button>
          <button className="rounded-md border border-[var(--border)] px-3 py-2 text-sm" type="button" onClick={() => run("schedule-adherence")}>Adherence</button>
        </div>
      </form>
      {error && <p className="mb-3 text-sm text-red-600">{error}</p>}
      <div className="overflow-auto rounded-xl border border-[var(--border)] bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-[var(--muted)] text-[var(--muted-foreground)]">
            <tr>{columns.map((column) => <th key={column} className="px-3 py-2 font-medium">{column}</th>)}</tr>
          </thead>
          <tbody>
            {rows.slice(0, 200).map((row, index) => (
              <tr key={index} className="border-t border-[var(--border)]">
                {columns.map((column) => <td key={column} className="px-3 py-2">{String(row[column] ?? "")}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Shell>
  );
}
