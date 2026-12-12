import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { useAgencies } from "../agencies";

const links = [
  { to: "/map", label: "Live map" },
  { to: "/status", label: "Status" },
  { to: "/reports", label: "Reports" },
  { to: "/tokens", label: "API tokens" },
];

export default function Shell({ title, children }: { title: string; children: ReactNode }) {
  const { agencies, agencyId, loading, error, select } = useAgencies();

  return (
    <div className="min-h-screen md:grid md:grid-cols-[240px_1fr]">
      <aside className="border-b border-[var(--border)] bg-[var(--background)] md:border-b-0 md:border-r">
        <div className="px-4 py-5 text-sm font-semibold">TransitClock</div>
        <div className="px-3 pb-4">
          <p className="px-3 pb-2 text-xs font-medium uppercase tracking-wide text-[var(--muted-foreground)]">Agencies</p>
          {loading && <p className="px-3 text-sm text-[var(--muted-foreground)]">Loading…</p>}
          {error && <p className="px-3 text-sm text-red-600">{error}</p>}
          {!loading && agencies.length === 0 && <p className="px-3 text-sm text-[var(--muted-foreground)]">No agencies configured.</p>}
          <div className="space-y-1">
            {agencies.map((agency) => (
              <button
                key={agency.agencyId}
                type="button"
                className="agency rounded-md"
                aria-pressed={agency.agencyId === agencyId}
                onClick={() => select(agency.agencyId)}
              >
                <span className="truncate">{agency.name || agency.agencyId}</span>
              </button>
            ))}
          </div>
        </div>
        <nav className="flex gap-2 px-3 pb-4 md:block md:space-y-1">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                `block rounded-md px-3 py-3 text-base ${isActive ? "bg-[var(--muted)] font-medium" : "text-[var(--muted-foreground)]"}`
              }
            >
              {link.label}
            </NavLink>
          ))}
          <a
            href="http://127.0.0.1:8080/web/"
            className="block rounded-md px-3 py-3 text-base text-[var(--muted-foreground)]"
          >
            Web interface
          </a>
        </nav>
      </aside>
      <main className="min-w-0 p-4 sm:p-6 lg:p-8">
        <h1 className="mb-6 text-2xl font-semibold tracking-tight">{title}</h1>
        {children}
      </main>
    </div>
  );
}
