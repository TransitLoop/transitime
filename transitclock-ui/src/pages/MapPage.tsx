import { useEffect, useState } from "react";
import type { LatLngBoundsExpression } from "leaflet";
import { CircleMarker, MapContainer, Popup, TileLayer } from "react-leaflet";
import { useAgencies } from "../agencies";
import Shell from "../components/Shell";
import { loadAgencyExtent, loadVehicles, type Vehicle } from "../feed";
import "leaflet/dist/leaflet.css";

export default function MapPage() {
  const { agencyId, agencies } = useAgencies();
  const agency = agencies.find((item) => item.agencyId === agencyId);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [bounds, setBounds] = useState<LatLngBoundsExpression | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!agencyId) return;
    let stop = false;
    const pull = () => {
      loadVehicles(agencyId)
        .then((rows) => {
          if (!stop) {
            setVehicles(rows);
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
    return () => {
      stop = true;
    };
  }, [agencyId]);

  const positioned = vehicles.filter((vehicle) => vehicle.loc);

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
            {positioned.map((vehicle) => (
              <CircleMarker key={vehicle.id} center={[vehicle.loc!.lat, vehicle.loc!.lon]} radius={7} pathOptions={{ color: "#171717" }}>
                <Popup>
                  {vehicle.id} {vehicle.routeShortName ?? vehicle.routeId} {vehicle.headsign}
                </Popup>
              </CircleMarker>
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
