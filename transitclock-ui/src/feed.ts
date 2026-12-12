const AGENCY = "transitclock.agencyId";

export function savedAgency() {
  return localStorage.getItem(AGENCY) ?? "";
}

export function saveAgency(agencyId: string) {
  localStorage.setItem(AGENCY, agencyId);
}

export function feedUrl(command: string, agencyId: string) {
  return `/api/v1/key/session/agency/${encodeURIComponent(agencyId)}/command/${command}`;
}

export type Vehicle = {
  id: string;
  routeId?: string;
  routeShortName?: string;
  headsign?: string;
  loc?: { lat: number; lon: number };
};

export async function loadVehicles(agencyId: string): Promise<Vehicle[]> {
  const response = await fetch(feedUrl("vehicles", agencyId), { credentials: "include" });
  if (!response.ok) {
    throw new Error(`Vehicle feed returned ${response.status}`);
  }
  const body = await response.json() as { vehicles?: Vehicle[]; vehicle?: Vehicle[] };
  return body.vehicles ?? body.vehicle ?? [];
}

export type Extent = {
  minLat: number;
  minLon: number;
  maxLat: number;
  maxLon: number;
};

export async function loadAgencyExtent(agencyId: string): Promise<Extent | null> {
  const response = await fetch(feedUrl("agencyGroup", agencyId), { credentials: "include" });
  if (!response.ok) {
    throw new Error(`Agency area returned ${response.status}`);
  }
  const body = await response.json() as { agency?: { extent?: Extent }[] };
  const extent = body.agency?.[0]?.extent;
  if (!extent || [extent.minLat, extent.minLon, extent.maxLat, extent.maxLon].some((value) => !Number.isFinite(value))) {
    return null;
  }
  if (extent.minLat === extent.maxLat && extent.minLon === extent.maxLon) return null;
  return extent;
}
