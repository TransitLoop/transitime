import { FormEvent, useEffect, useState } from "react";
import { api, TokenRow } from "../api";
import Shell from "../components/Shell";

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
        <form onSubmit={onCreate} className="grid gap-3 rounded-xl border border-[var(--border)] bg-white p-5 sm:grid-cols-[1fr_1fr_auto]">
          <input className="rounded-md border border-[var(--border)] px-3 py-2" placeholder="Consumer name" value={name} onChange={(event) => setName(event.target.value)} />
          <input className="rounded-md border border-[var(--border)] px-3 py-2" placeholder="Description" value={description} onChange={(event) => setDescription(event.target.value)} />
          <button className="rounded-md bg-neutral-900 px-3 py-2 text-sm text-white" type="submit">Create</button>
        </form>
        {created && <p className="rounded-md bg-amber-50 p-3 text-sm">Copy this token now. It will not be shown again. <span className="font-mono">{created}</span></p>}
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
                    <button className="text-red-600" type="button" onClick={() => revoke(row.applicationName)}>Revoke</button>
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
