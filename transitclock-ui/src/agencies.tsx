import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api } from "./api";
import { saveAgency, savedAgency } from "./feed";

export type Agency = {
  agencyId: string;
  name: string;
  active: boolean;
};

type AgencyState = {
  agencies: Agency[];
  agencyId: string;
  loading: boolean;
  error: string;
  select: (agencyId: string) => void;
};

const AgencyContext = createContext<AgencyState | null>(null);

export function AgencyProvider({ children }: { children: ReactNode }) {
  const [agencies, setAgencies] = useState<Agency[]>([]);
  const [agencyId, setAgencyId] = useState(savedAgency);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let current = true;
    api<Agency[]>("/api/v1/admin/agencies")
      .then((rows) => {
        if (!current) return;
        setAgencies(rows);
        const saved = savedAgency();
        const chosen = rows.find((agency) => agency.agencyId === saved) ?? (rows.length === 1 ? rows[0] : undefined);
        if (chosen) {
          saveAgency(chosen.agencyId);
          setAgencyId(chosen.agencyId);
        }
      })
      .catch((caught: Error) => {
        if (current) setError(caught.message);
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, []);

  function select(next: string) {
    saveAgency(next);
    setAgencyId(next);
  }

  return (
    <AgencyContext.Provider value={{ agencies, agencyId, loading, error, select }}>
      {children}
    </AgencyContext.Provider>
  );
}

export function useAgencies() {
  const state = useContext(AgencyContext);
  if (!state) {
    throw new Error("Agency list is only available after sign-in");
  }
  return state;
}
