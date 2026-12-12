import { useEffect, useState, type ReactNode } from "react";
import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { AgencyProvider } from "./agencies";
import { api, SessionResult } from "./api";
import EnrollPage from "./pages/EnrollPage";
import LoginPage from "./pages/LoginPage";
import MapPage from "./pages/MapPage";
import ReportsPage from "./pages/ReportsPage";
import StatusPage from "./pages/StatusPage";
import TokensPage from "./pages/TokensPage";

function RequireSession({ children }: { children: ReactNode }) {
  const [state, setState] = useState<"loading" | "in" | "out">("loading");

  useEffect(() => {
    api<SessionResult>("/api/v1/admin/session")
      .then(() => setState("in"))
      .catch(() => setState("out"));
  }, []);

  if (state === "loading") return <p className="p-8 text-sm text-[var(--muted-foreground)]">Loading…</p>;
  if (state === "out") return <Navigate to="/" replace />;
  return children;
}

function Admin() {
  return (
    <RequireSession>
      <AgencyProvider>
        <Outlet />
      </AgencyProvider>
    </RequireSession>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LoginPage />} />
      <Route element={<Admin />}>
        <Route path="/enroll" element={<EnrollPage />} />
        <Route path="/tokens" element={<TokensPage />} />
        <Route path="/map" element={<MapPage />} />
        <Route path="/status" element={<StatusPage />} />
        <Route path="/reports" element={<ReportsPage />} />
      </Route>
    </Routes>
  );
}
