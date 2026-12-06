import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";

const links = [
  { to: "/map", label: "Live map" },
  { to: "/status", label: "Status" },
  { to: "/reports", label: "Reports" },
  { to: "/tokens", label: "API tokens" },
];

export default function Shell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-h-screen md:grid md:grid-cols-[240px_1fr]">
      <aside className="border-b border-[var(--border)] bg-[var(--background)] md:border-b-0 md:border-r">
        <div className="px-4 py-5 text-sm font-semibold">TransitClock</div>
        <nav className="flex gap-2 px-3 pb-4 md:block md:space-y-1">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                `block rounded-md px-3 py-2 text-sm ${isActive ? "bg-[var(--muted)] font-medium" : "text-[var(--muted-foreground)]"}`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="min-w-0 p-4 sm:p-6 lg:p-8">
        <h1 className="mb-6 text-2xl font-semibold tracking-tight">{title}</h1>
        {children}
      </main>
    </div>
  );
}
