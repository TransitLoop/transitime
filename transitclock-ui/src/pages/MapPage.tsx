import { FormEvent, useEffect, useState } from "react";
import { CircleMarker, MapContainer, Popup, TileLayer } from "react-leaflet";
import Shell from "../components/Shell";
import { loadVehicles, saveFeed, savedAgency, savedToken, type Vehicle } from "../feed";
import "leaflet/dist/leaflet.css";

export default function MapPage() {
  const [agencyId, setAgencyId] = useState(savedAgency);
  const [token, setToken] = useState(savedToken);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!agencyId || !token) return;
    let stop = false;
    const pull = () => {
      loadVehicles(agencyId, token)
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
  }, [agencyId, token]);

  function onSave(event: FormEvent) {
    event.preventDefault();
    saveFeed(agencyId, token);
    setToken(token);
  }

  const positioned = vehicles.filter((vehicle) => vehicle.loc);
  const center: [number, number] = positioned[0]?.loc
    ? [positioned[0].loc.lat, positioned[0].loc.lon]
    : [33.57, -7.59];

  return (
    <Shell title="Live map">
      <form onSubmit={onSave} className="mb-4 grid gap-3 rounded-xl border border-[var(--border)] bg-white p-4 sm:grid-cols-[1fr_2fr_auto]">
        <input className="rounded-md border border-[var(--border)] px-3 py-2" placeholder="Agency id" value={agencyId} onChange={(event) => setAgencyId(event.target.value)} />
        <input className="rounded-md border border-[var(--border)] px-3 py-2 font-mono" placeholder="API token" value={token} onChange={(event) => setToken(event.target.value)} />
        <button className="rounded-md bg-neutral-900 px-3 py-2 text-sm text-white" type="submit">Connect</button>
      </form>
      {error && <p className="mb-3 text-sm text-red-600">{error}</p>}
      <div className="h-[70vh] overflow-hidden rounded-xl border border-[var(--border)]">
        <MapContainer center={center} zoom={12} className="h-full w-full">
          <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; OpenStreetMap' />
          {positioned.map((vehicle) => (
            <CircleMarker key={vehicle.id} center={[vehicle.loc!.lat, vehicle.loc!.lon]} radius={7} pathOptions={{ color: "#171717" }}>
              <Popup>
                {vehicle.id} {vehicle.routeShortName ?? vehicle.routeId} {vehicle.headsign}
              </Popup>
            </CircleMarker>
          ))}
        </MapContainer>
      </div>
    </Shell>
  );
}
