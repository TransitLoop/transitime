import { FormEvent, useState } from "react";
import { useAgencies } from "../agencies";
import Shell from "../components/Shell";

type Row = Record<string, string | number | null>;

function today() {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function toApiDate(iso: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return match ? `${match[2]}-${match[3]}-${match[1]}` : "";
}

export default function ReportsPage() {
  const { agencyId, agencies } = useAgencies();
  const agency = agencies.find((item) => item.agencyId === agencyId);
  const [beginDate, setBeginDate] = useState(today);
  const [vehicleId, setVehicleId] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState("");

  async function run(path: string) {
    setError("");
    if (!agencyId) {
      setError("Select an agency.");
      return;
    }
    const apiDate = toApiDate(beginDate);
    if ((path === "avl" || path === "schedule-adherence") && !apiDate) {
      setError("Choose a date.");
      return;
    }
    const params = new URLSearchParams({ agencyId, beginDate: apiDate, vehicleId, numDays: "1" });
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
      <form onSubmit={onSubmit} className="mb-4 space-y-3 rounded-xl border border-[var(--border)] bg-white p-4">
        <p className="text-sm text-[var(--muted-foreground)]">{agency ? agency.name : "Select an agency."}</p>
        <div className="grid gap-3 md:grid-cols-2">
          <label className="block text-sm">
            Date
            <input className="mt-1 rounded-md border border-[var(--border)]" type="date" value={beginDate} onChange={(event) => setBeginDate(event.target.value)} />
          </label>
          <label className="block text-sm">
            Vehicle id
            <input className="mt-1 rounded-md border border-[var(--border)]" placeholder="Optional" value={vehicleId} onChange={(event) => setVehicleId(event.target.value)} />
          </label>
        </div>
        <div className="flex gap-2">
          <button className="rounded-md bg-neutral-900 text-white" type="submit">AVL</button>
          <button className="rounded-md border border-[var(--border)] bg-white" type="button" onClick={() => run("last-avl")}>Last positions</button>
          <button className="rounded-md border border-[var(--border)] bg-white" type="button" onClick={() => run("schedule-adherence")}>Adherence</button>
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
