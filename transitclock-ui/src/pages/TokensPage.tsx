import { FormEvent, useEffect, useState } from "react";
import { api, TokenRow } from "../api";
import Shell from "../components/Shell";
import { useAgencies } from "../agencies";

export default function TokensPage() {
  const [rows, setRows] = useState<TokenRow[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [created, setCreated] = useState("");
  const [error, setError] = useState("");

  async function load() {
    setRows(await api<TokenRow[]>("/api/v1/admin/tokens"));
  }

  useEffect(() => {
    load().catch((caught: Error) => setError(caught.message));
  }, []);

  async function onCreate(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      const result = await api<{ key: string }>("/api/v1/admin/tokens", {
        method: "POST",
        body: JSON.stringify({ applicationName: name, description }),
      });
      setCreated(result.key);
      setName("");
      setDescription("");
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not create the token");
    }
  }

  async function revoke(applicationName: string) {
    await api(`/api/v1/admin/tokens/${encodeURIComponent(applicationName)}`, { method: "DELETE" });
    await load();
  }

  return (
    <Shell title="API tokens">
      <div className="max-w-4xl space-y-6">
        <form onSubmit={onCreate} className="flex items-center gap-3 rounded-xl border border-[var(--border)] bg-white p-5">
          <input className="flex-1 rounded-md border border-[var(--border)]" placeholder="Consumer name" value={name} onChange={(event) => setName(event.target.value)} />
          <input className="flex-1 rounded-md border border-[var(--border)]" placeholder="Description" value={description} onChange={(event) => setDescription(event.target.value)} />
          <button className="rounded-md bg-neutral-900 text-white" type="submit">Create</button>
        </form>
        {created && <p className="rounded-md bg-amber-50 p-3 text-sm">Copy this token now. It will not be shown again. <span className="font-mono">{created}</span></p>}
        <TokenHelp token={created} />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-[var(--muted)] text-[var(--muted-foreground)]">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Prefix</th>
                <th className="px-4 py-3 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.applicationName} className="border-t border-[var(--border)]">
                  <td className="px-4 py-3">{row.applicationName}</td>
                  <td className="px-4 py-3 font-mono">{row.keyPrefix}</td>
                  <td className="px-4 py-3 text-right">
                    <button className="rounded-md border border-red-200 text-red-600" type="button" onClick={() => revoke(row.applicationName)}>Revoke</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Shell>
  );
}

function TokenHelp({ token }: { token: string }) {
  const { agencyId, agencies } = useAgencies();
  const selected = agencies.find((item) => item.agencyId === agencyId);
  const key = token || "{token}";
  const agency = agencyId || "{agency}";
  const base = `${window.location.origin}/api/v1/key/${key}/agency/${agency}/command`;
  const examples = [
    ["GTFS-realtime vehicle positions", `${base}/gtfs-rt/vehiclePositions`],
    ["GTFS-realtime vehicle positions, readable", `${base}/gtfs-rt/vehiclePositions?format=human`],
    ["GTFS-realtime trip updates", `${base}/gtfs-rt/tripUpdates`],
    ["SIRI vehicle monitoring", `${base}/siri/vehicleMonitoring?format=json`],
    ["SIRI stop monitoring", `${base}/siri/stopMonitoring?r={route}&s={stop}&format=json`],
  ];

  return (
    <section className="space-y-3 rounded-xl border border-[var(--border)] bg-white p-5">
      <h2 className="text-lg font-semibold">How to use a token</h2>
      <p className="text-sm text-[var(--muted-foreground)]">
        Put the token in the URL. It is not an Authorization header. A token can call only the GTFS-realtime and SIRI feeds. The live map, reports, and every other API command use your admin session instead.
        {selected ? ` These examples are for ${selected.name} on this site.` : ""}
      </p>
      <ul className="space-y-3">
        {examples.map(([label, url]) => (
          <li key={label}>
            <p className="text-sm font-medium">{label}</p>
            <p className="mt-1 break-all rounded-md bg-[var(--muted)] p-3 font-mono text-sm">{url}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
