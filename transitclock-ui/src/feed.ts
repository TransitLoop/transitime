const AGENCY = "transitclock.agencyId";
const TOKEN = "transitclock.apiToken";

export function savedAgency() {
  return localStorage.getItem(AGENCY) ?? "";
}

export function savedToken() {
  return localStorage.getItem(TOKEN) ?? "";
}

export function saveFeed(agencyId: string, token: string) {
  localStorage.setItem(AGENCY, agencyId);
  localStorage.setItem(TOKEN, token);
}

export function feedUrl(command: string, agencyId: string, token: string) {
  return `/api/v1/key/${encodeURIComponent(token)}/agency/${encodeURIComponent(agencyId)}/command/${command}`;
}

export type Vehicle = {
  id: string;
  routeId?: string;
  routeShortName?: string;
  headsign?: string;
  loc?: { lat: number; lon: number };
};

export async function loadVehicles(agencyId: string, token: string): Promise<Vehicle[]> {
  const response = await fetch(feedUrl("vehicles", agencyId, token));
  if (!response.ok) {
    throw new Error(`Vehicle feed returned ${response.status}`);
  }
  const body = await response.json() as { vehicles?: Vehicle[]; vehicle?: Vehicle[] };
  return body.vehicles ?? body.vehicle ?? [];
}
