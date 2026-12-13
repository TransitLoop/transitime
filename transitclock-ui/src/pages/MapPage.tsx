import { useEffect, useMemo, useState } from "react";
import { divIcon, type LatLngBoundsExpression } from "leaflet";
import { CircleMarker, MapContainer, Marker, Polyline, Popup, TileLayer } from "react-leaflet";
import { useAgencies } from "../agencies";
import Shell from "../components/Shell";
import {
  loadAgencyExtent,
  loadArrivals,
  loadRouteMap,
  loadVehicles,
  type Arrival,
  type ArrivalGroup,
  type MapShape,
  type MapStop,
  type Vehicle,
} from "../feed";
import "leaflet/dist/leaflet.css";

function headingOf(vehicle: Vehicle) {
  const heading = vehicle.loc?.heading;
  return typeof heading === "number" && Number.isFinite(heading) ? heading : null;
}

function vehicleIcon(heading: number | null) {
  const arrow = heading == null ? "visibility:hidden" : `transform:rotate(${heading}deg)`;
  return divIcon({
    className: "vehicle-marker",
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -12],
    html: `<div class="vehicle-pin"><img class="vehicle-arrow-img" alt="" src="/map/arrow.png" style="${arrow}"><img class="vehicle-bus-img" alt="" src="/map/bus-24.png" srcset="/map/bus-24@2x.png 2x"></div>`,
  });
}

function VehicleMarker({ vehicle }: { vehicle: Vehicle }) {
  const heading = headingOf(vehicle);
  const icon = useMemo(() => vehicleIcon(heading), [heading]);
  const loc = vehicle.loc;
  if (!loc) return null;
  return (
    <Marker position={[loc.lat, loc.lon]} icon={icon} zIndexOffset={500}>
      <Popup>
        <p className="font-medium">{vehicle.routeShortName ?? vehicle.routeId ?? vehicle.id}</p>
        {vehicle.headsign && <p>To {vehicle.headsign}</p>}
        <p>{heading == null ? "No heading" : `Heading ${Math.round(heading)}°`}</p>
      </Popup>
    </Marker>
  );
}

function stopLabel(name: string, code?: number) {
  if (code == null || name.includes(`(${code})`)) return name;
  return `${name} (${code})`;
}

function ArrivalTimes({ times }: { times: Arrival[] }) {
  if (times.length === 0) return <div>No predictions</div>;
  return (
    <div>
      {times.map((time, index) => (
        <span key={`${time.minutes}-${time.vehicle ?? ""}-${index}`}>
          {index === 1 ? ", " : index > 1 ? " & " : ""}
          <b>{time.minutes}</b>
          {time.note && <sup>{time.note}</sup>}
          {time.vehicle ? ` (Vehicle ${time.vehicle})` : ""}
        </span>
      ))}
      {" "}
      <b>minutes</b>
    </div>
  );
}

function StopArrivals({ agencyId, stop }: { agencyId: string; stop: MapStop }) {
  const [stopName, setStopName] = useState(stop.name);
  const [groups, setGroups] = useState<ArrivalGroup[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let stopPolling = false;
    const pull = () => {
      loadArrivals(agencyId, stop)
        .then((result) => {
          if (stopPolling) return;
          setStopName(result.stopName);
          setGroups(result.groups);
          setError("");
        })
        .catch((caught: Error) => {
          if (!stopPolling) setError(caught.message);
        });
    };
    pull();
    const timer = window.setInterval(pull, 20000);
    return () => {
      stopPolling = true;
      window.clearInterval(timer);
    };
  }, [agencyId, stop]);

  return (
    <div className="stop-arrival">
      {error && <div>{error}</div>}
      {groups == null && !error && <div>Loading arrivals…</div>}
      {groups?.length === 0 && (
        <>
          <div><b>Stop:</b> {stopName}</div>
          <div><b>Stop Id:</b> {stop.id}</div>
          <div>No predictions</div>
        </>
      )}
      {groups?.map((group, index) => (
        <div key={`${group.stopId ?? stop.id}-${group.routeName ?? index}`} className={index > 0 ? "stop-arrival-next" : undefined}>
          <div><b>Route:</b> {group.routeName}</div>
          <div><b>Stop:</b> {stopLabel(group.stopName || stopName, group.stopCode)}</div>
          <div><b>Stop Id:</b> {group.stopId || stop.id}</div>
          {group.destinations.map((destination, destinationIndex) => (
            <div key={`${destination.headsign ?? "next"}-${destinationIndex}`}>
              {destination.headsign && <div><b>Destination:</b> {destination.headsign}</div>}
              <ArrivalTimes times={destination.times} />
            </div>
          ))}
          {group.destinations.length === 0 && <div>No predictions</div>}
        </div>
      ))}
    </div>
  );
}

function shapeStyle(shape: MapShape) {
  return {
    color: shape.color,
    weight: shape.minor ? 2 : 4,
    opacity: shape.minor ? 0.35 : 0.9,
  };
}

export default function MapPage() {
  const { agencyId, agencies } = useAgencies();
  const agency = agencies.find((item) => item.agencyId === agencyId);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [stops, setStops] = useState<MapStop[]>([]);
  const [shapes, setShapes] = useState<MapShape[]>([]);
  const [bounds, setBounds] = useState<LatLngBoundsExpression | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!agencyId) return;
    let stop = false;
    const pull = () => {
      loadVehicles(agencyId)
        .then((rows) => {
          if (!stop) {
            setVehicles(rows.filter((vehicle) => vehicle.loc && !vehicle.scheduleBased));
            setError("");
          }
        })
        .catch((caught: Error) => {
          if (!stop) setError(caught.message);
        });
    };
    pull();
    const timer = window.setInterval(pull, 15000);
    return () => {
      stop = true;
      window.clearInterval(timer);
    };
  }, [agencyId]);

  useEffect(() => {
    if (!agencyId) return;
    let stop = false;
    setBounds(null);
    setStops([]);
    setShapes([]);
    loadAgencyExtent(agencyId)
      .then((extent) => {
        if (stop || !extent) return;
        setBounds([
          [extent.minLat, extent.minLon],
          [extent.maxLat, extent.maxLon],
        ]);
      })
      .catch((caught: Error) => {
        if (!stop) setError(caught.message);
      });
    loadRouteMap(agencyId)
      .then((map) => {
        if (stop) return;
        setStops(map.stops);
        setShapes([...map.shapes].sort((left, right) => Number(left.minor) - Number(right.minor)));
      })
      .catch((caught: Error) => {
        if (!stop) setError(caught.message);
      });
    return () => {
      stop = true;
    };
  }, [agencyId]);

  return (
    <Shell title="Live map">
      <p className="mb-4 text-sm text-[var(--muted-foreground)]">
        {agency ? agency.name : "Select an agency."}
      </p>
      {error && <p className="mb-3 text-sm text-red-600">{error}</p>}
      <div className="h-[70vh] overflow-hidden rounded-xl border border-[var(--border)]">
        {bounds ? (
          <MapContainer key={agencyId} bounds={bounds} boundsOptions={{ padding: [24, 24] }} className="h-full w-full">
            <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; OpenStreetMap' />
            {shapes.map((shape) => (
              <Polyline key={shape.id} positions={shape.positions} pathOptions={shapeStyle(shape)} />
            ))}
            {stops.map((stop) => (
              <CircleMarker
                key={stop.id}
                center={[stop.lat, stop.lon]}
                radius={stop.clickable ? 5 : 3}
                pathOptions={{
                  color: "#171717",
                  weight: 1,
                  fillColor: stop.clickable ? "#ffffff" : "#d4d4d4",
                  fillOpacity: 1,
                }}
              >
                {stop.clickable && agencyId && (
                  <Popup>
                    <StopArrivals agencyId={agencyId} stop={stop} />
                  </Popup>
                )}
              </CircleMarker>
            ))}
            {vehicles.map((vehicle) => (
              <VehicleMarker key={`${vehicle.id}:${headingOf(vehicle) ?? "none"}`} vehicle={vehicle} />
            ))}
          </MapContainer>
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-[var(--muted-foreground)]">
            {agencyId ? "Loading the agency area…" : "Select an agency."}
          </div>
        )}
      </div>
    </Shell>
  );
}
