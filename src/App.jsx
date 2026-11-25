import { useEffect, useState } from "react";
import "./App.css";
import BusMap from "./busMap";
import Snowfall from "./Snowfall";
import Lights from "./Lights";

const API_URL = "/api/dpmp.csv";
const VEHICLE_NUMBER = "725";
const REFRESH_MS = 5000; // how often we ask for a new position
const MAX_BACKOFF_MS = 30000; // slow down after repeated errors

// Clean up names like "Jeľšová  *" -> "Jeľšová"
const cleanName = (s) => (s ?? "").replace(/\*/g, "").trim();

function parseCsv(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== "");
  if (lines.length < 2) return [];
  const headers = lines[0].split(";").map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const cells = line.split(";");
    const row = {};
    headers.forEach((h, i) => {
      row[h] = (cells[i] ?? "").trim();
    });
    return row;
  });
}

// Own component so the 1s ticker doesn't re-render the whole app/map
function UpdatedAgo({ date }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const s = Math.max(0, Math.round((now - date.getTime()) / 1000));
  return (
    <>
      Naposledy aktualizované o: {date.toLocaleTimeString("sk-SK")} · pred {s} s
    </>
  );
}

function App() {
  const [bus, setBus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [updated, setUpdated] = useState(null);

  useEffect(() => {
    let cancelled = false;
    let busy = false; // never run two requests at once
    let failures = 0;
    let timer = 0;
    let controller = null;

    const schedule = (delay) => {
      clearTimeout(timer);
      if (cancelled || document.hidden) return; // pause in background tab
      timer = setTimeout(load, delay);
    };

    async function load() {
      if (busy || cancelled) return;
      busy = true;
      controller = new AbortController();
      try {
        const res = await fetch(API_URL, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        // The file is Windows-1250 encoded (Slovak diacritics), not UTF-8
        const buffer = await res.arrayBuffer();
        const text = new TextDecoder("windows-1250").decode(buffer);
        const found = parseCsv(text).find(
          (r) => r.VEHICLE_NUMBER === VEHICLE_NUMBER,
        );

        if (cancelled) return;
        failures = 0;
        setBus(found || null);
        setError(null);
        setUpdated(new Date());
      } catch (err) {
        if (cancelled || err.name === "AbortError") return;
        failures += 1;
        setError(err.message);
      } finally {
        busy = false;
        if (!cancelled) {
          setLoading(false);
          schedule(
            failures
              ? Math.min(REFRESH_MS * 2 ** failures, MAX_BACKOFF_MS)
              : REFRESH_MS,
          );
        }
      }
    }

    // Refresh immediately when the user comes back to the tab
    const onVisibility = () => {
      if (!document.hidden) {
        clearTimeout(timer);
        load();
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    load();

    return () => {
      cancelled = true;
      clearTimeout(timer);
      controller?.abort();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const lat = bus ? parseFloat(bus.LATITUDE) : NaN;
  const lon = bus ? parseFloat(bus.LONGITUDE) : NaN;
  const hasPosition = Number.isFinite(lat) && Number.isFinite(lon);

  return (
    <main className="app">
      <Snowfall />
      <Lights />
      <div className="partners">
        <img className="partner-logo" src="/dpmp.png" alt="DPMP" />
        <span className="partner-x" aria-hidden="true">
          ×
        </span>
        <img
          className="partner-logo"
          src="/presovonline.png"
          alt="Prešov Online"
        />
      </div>

      <h1 className="heading">
        <span aria-hidden="true">🎄</span> Sledovanie polohy vianočného autobusu{" "}
        <span aria-hidden="true">🎁</span>
      </h1>

      <div className={`wrapper ${bus ? "wrapper--wide" : ""}`}>
        <div className="card">
          <header className="card-header">
            <div className="card-title">
              <span className="vehicle-label">Vozidlo</span>
              {!loading && (
                <span className={`live ${error ? "is-offline" : ""}`}>
                  <span className="live-dot" />
                  {error ? "Offline" : "Živé"}
                </span>
              )}
            </div>
            <span className="vehicle-number">{VEHICLE_NUMBER}</span>
          </header>

          {loading && <p className="status">Načítava sa…</p>}

          {!loading && error && !bus && (
            <p className="status status-error" key="error">
              Nepodarilo sa načítať údaje: {error}
            </p>
          )}

          {!loading && !error && !bus && (
            <p className="status status-idle" key="idle">
              <span className="sleepy" aria-hidden="true">
                😴
              </span>
              Vianočný autobus spinká. / Čaká sa na údaje
            </p>
          )}

          {!loading && bus && (
            <div className="info">
              <div className="details">
                <div className="route">
                  <span className="route-label">Číslo linky:</span>
                  <span className="route-number" key={bus.ROUTE_NUMBER}>
                    {bus.ROUTE_NUMBER}
                  </span>
                </div>

                <div className="stops">
                  <div className="stop stop-current">
                    <span className="stop-label">Posledná zastávka</span>
                    <span className="stop-name" key={bus.BUS_STOP_NAME_1}>
                      {cleanName(bus.BUS_STOP_NAME_1)}
                    </span>
                  </div>
                  <div className="stop-arrow" aria-hidden="true">
                    ↓
                  </div>
                  <div className="stop stop-next">
                    <span className="stop-label">Ďalšia zastávka</span>
                    <span className="stop-name" key={bus.BUS_STOP_NAME_2}>
                      {cleanName(bus.BUS_STOP_NAME_2)}
                    </span>
                  </div>
                </div>

                {error && (
                  <p className="status status-error status-inline">
                    Spojenie prerušené, skúšam znova…
                  </p>
                )}
              </div>

              {hasPosition && <BusMap lat={lat} lon={lon} />}
            </div>
          )}

          {updated && (
            <footer className="updated">
              <div className="refresh" aria-hidden="true">
                <span
                  key={updated.getTime()}
                  style={{ animationDuration: `${REFRESH_MS}ms` }}
                />
              </div>
              <span>
                <UpdatedAgo date={updated} />
              </span>
            </footer>
          )}
        </div>
      </div>
    </main>
  );
}

export default App;
