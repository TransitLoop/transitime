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
  scheduleBased?: boolean;
  loc?: { lat: number; lon: number; heading?: number };
};

function asList<T>(value: T | T[] | undefined | null): T[] {
  if (value == null) return [];
  return Array.isArray(value) ? value : [value];
}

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

export type MapStop = {
  id: string;
  name: string;
  lat: number;
  lon: number;
  clickable: boolean;
  routes: { key: string; label: string }[];
};

export type MapShape = {
  id: string;
  color: string;
  minor: boolean;
  positions: [number, number][];
};

type RawLoc = { lat: number; lon: number };
type RawStop = { id: string; name?: string; lat: number; lon: number; minor?: boolean };
type RawDirection = { stop?: RawStop | RawStop[] };
type RawShape = { loc?: RawLoc | RawLoc[]; minor?: boolean };
type RawRoute = {
  id?: string;
  name?: string;
  shortName?: string;
  color?: string;
  direction?: RawDirection | RawDirection[];
  shape?: RawShape | RawShape[];
};

function routeColor(color: string | undefined, index: number) {
  const palette = ["#2563eb", "#dc2626", "#059669", "#d97706", "#7c3aed", "#0891b2"];
  if (!color) return palette[index % palette.length];
  return color.startsWith("#") ? color : `#${color}`;
}

export async function loadRouteMap(agencyId: string): Promise<{ stops: MapStop[]; shapes: MapShape[] }> {
  const response = await fetch(feedUrl("routesDetails", agencyId), { credentials: "include" });
  if (!response.ok) {
    throw new Error(`Route map returned ${response.status}`);
  }
  const body = await response.json() as { routes?: RawRoute | RawRoute[] };
  const stops = new Map<string, MapStop>();
  const shapes: MapShape[] = [];
  asList(body.routes).forEach((route, index) => {
    const color = routeColor(route.color, index);
    asList(route.shape).forEach((shape, shapeIndex) => {
      const positions = asList(shape.loc)
        .filter((loc) => Number.isFinite(loc.lat) && Number.isFinite(loc.lon))
        .map((loc): [number, number] => [loc.lat, loc.lon]);
      if (positions.length > 1) {
        shapes.push({
          id: `${route.id ?? index}-${shapeIndex}`,
          color,
          minor: Boolean(shape.minor),
          positions,
        });
      }
    });
    const routeKey = route.shortName || route.id || "";
    const routeLabel = route.shortName || route.name || route.id || "";
    for (const direction of asList(route.direction)) {
      for (const stop of asList(direction.stop)) {
        if (!Number.isFinite(stop.lat) || !Number.isFinite(stop.lon)) continue;
        const existing = stops.get(stop.id);
        if (existing) {
          if (!stop.minor) existing.clickable = true;
          if (routeKey && !existing.routes.some((item) => item.key === routeKey)) {
            existing.routes.push({ key: routeKey, label: routeLabel });
          }
          continue;
        }
        stops.set(stop.id, {
          id: stop.id,
          name: stop.name || stop.id,
          lat: stop.lat,
          lon: stop.lon,
          clickable: !stop.minor,
          routes: routeKey ? [{ key: routeKey, label: routeLabel }] : [],
        });
      }
    }
  });
  return { stops: [...stops.values()], shapes };
}

export type Arrival = {
  minutes: number;
  vehicle?: string;
  note?: "sched" | "not yet left" | "delayed";
};

export type ArrivalDestination = {
  headsign?: string;
  times: Arrival[];
};

export type ArrivalGroup = {
  routeName?: string;
  stopName?: string;
  stopId?: string;
  stopCode?: number;
  destinations: ArrivalDestination[];
};

type RawPrediction = {
  min?: number;
  vehicle?: string;
  scheduleBased?: boolean;
  notYetDeparted?: boolean;
  delayed?: boolean;
};

function arrivalNote(item: RawPrediction): Arrival["note"] {
  if (item.scheduleBased) return "sched";
  if (item.notYetDeparted) return "not yet left";
  if (item.delayed) return "delayed";
  return undefined;
}

export async function loadArrivals(agencyId: string, stop: MapStop): Promise<{ stopName: string; groups: ArrivalGroup[] }> {
  const query = stop.routes.length
    ? stop.routes.map((route) => `rs=${encodeURIComponent(`${route.key}|${stop.id}`)}`).join("&")
    : `s=${encodeURIComponent(stop.id)}`;
  const response = await fetch(
    `${feedUrl("predictions", agencyId)}?${query}&numPreds=2`,
    { credentials: "include" },
  );
  if (!response.ok) {
    throw new Error(`Arrivals returned ${response.status}`);
  }
  const body = await response.json() as {
    predictions?: {
      routeName?: string;
      routeShortName?: string;
      stopName?: string;
      stopId?: string;
      stopCode?: number;
      dest?: { headsign?: string; pred?: RawPrediction | RawPrediction[] } | { headsign?: string; pred?: RawPrediction | RawPrediction[] }[];
    }[];
  };
  const groups: ArrivalGroup[] = [];
  let stopName = stop.name;
  for (const prediction of body.predictions ?? []) {
    if (prediction.stopName) stopName = prediction.stopName;
    groups.push({
      routeName: prediction.routeName || prediction.routeShortName,
      stopName: prediction.stopName,
      stopId: prediction.stopId || stop.id,
      stopCode: prediction.stopCode,
      destinations: asList(prediction.dest).map((destination) => ({
        headsign: destination.headsign,
        times: asList(destination.pred).map((item) => ({
          minutes: item.min ?? 0,
          vehicle: item.vehicle,
          note: arrivalNote(item),
        })),
      })),
    });
  }
  return { stopName, groups };
}
