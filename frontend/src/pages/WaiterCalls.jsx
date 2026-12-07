import React, { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import { navigate, useAuth, useFetch, useUI } from "../lib/store";
import "../styles/gold.css";

// Gold package: the waiter's phone. Shows only the calls of the waiter's own zone and rings for them.
// (Opening the page and tapping "Turn on sound" once is needed - phones block sound until a tap.)
const REPEAT_MS = 8000; // keeps ringing every 8 seconds until the call is marked attended

const ago = (s) => {
  const n = Math.max(0, Number(s) || 0);
  if (n < 60) return `${n}s ago`;
  return `${Math.floor(n / 60)} min ago`;
};

export default function WaiterCalls() {
  const { user, can, logout, settings } = useAuth();
  const { toast } = useUI();
  const ok = !!user && !user.public && can("waiter");
  useEffect(() => {
    if (!ok) navigate("/waiter-login");
  }, [ok]);

  const feed = useFetch(ok ? "/waiter/calls" : "", null, [], 2000);
  const calls = (feed.data && feed.data.calls) || [];
  const recent = (feed.data && feed.data.recent) || [];
  const zone = feed.data ? feed.data.zone : null;

  const [soundOn, setSoundOn] = useState(false);
  const [muted, setMuted] = useState(false);
  const [busyId, setBusyId] = useState(0);
  const audio = useRef(null);
  const seen = useRef("");
  const live = useRef({ soundOn: false, muted: false });
  live.current = { soundOn, muted };

  const ring = useCallback(() => {
    const { soundOn: on, muted: m } = live.current;
    if (on && !m && audio.current) {
      try {
        audio.current.currentTime = 0;
        const p = audio.current.play();
        if (p && p.catch) p.catch(() => {});
      } catch {
        /* sound is optional */
      }
    }
    if (navigator.vibrate) navigator.vibrate([300, 150, 300]);
  }, []);

  const enableSound = () => {
    const a = new Audio(`${process.env.PUBLIC_URL || ""}/sounds/bell.mp3`);
    audio.current = a;
    a.play()
      .then(() => {
        a.pause();
        a.currentTime = 0;
        setSoundOn(true);
      })
      .catch(() => {
        setSoundOn(true);
        toast("Sound could not start. Check the phone is not on silent.", "err");
      });
  };

  // a call that was not on the screen before -> ring at once
  const idsKey = calls.map((c) => c.id).join(",");
  useEffect(() => {
    const before = seen.current ? seen.current.split(",") : [];
    if (calls.some((c) => !before.includes(String(c.id)))) ring();
    seen.current = idsKey;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsKey, ring]);

  // keep ringing while calls are waiting
  const waiting = calls.length;
  useEffect(() => {
    if (!waiting) return undefined;
    const t = setInterval(ring, REPEAT_MS);
    return () => clearInterval(t);
  }, [waiting, ring]);

  // phone title shows how many are waiting
  useEffect(() => {
    document.title = waiting ? `(${waiting}) Calls · Waiter` : "Waiter";
    return () => {
      document.title = "Waiter";
    };
  }, [waiting]);

  const attend = async (c) => {
    setBusyId(c.id);
    try {
      const r = await api(`/waiter/calls/${c.id}/ack`, { method: "POST" });
      toast(r.message || "Done.");
    } catch (e) {
      toast(e.message, "err");
    } finally {
      setBusyId(0);
      feed.reload();
    }
  };
  const out = async () => {
    await logout();
    navigate("/waiter-login");
  };

  if (!ok) return null;
  return (
    <main className="gw">
      <header className="gw-top">
        <div>
          <b>{zone ? `Zone: ${zone.name}` : "No zone"}</b>
          <small>
            {(settings && settings.restaurant_name) || "Cafe"} · {user.name}
          </small>
        </div>
        <div className="acts">
          {soundOn && (
            <button className="gw-ib" onClick={() => setMuted(!muted)} aria-label={muted ? "Unmute" : "Mute"}>
              {muted ? "🔇" : "🔔"}
            </button>
          )}
          <button className="gw-ib" onClick={out}>
            Logout
          </button>
        </div>
      </header>

      {!soundOn && (
        <div className="gw-gate">
          <b>Turn on sound to hear the customer calls</b>
          <div>
            <button onClick={enableSound}>🔔 Turn on sound</button>
          </div>
          <small>Keep this page open and the screen on while you are working.</small>
        </div>
      )}

      <div className="gw-body">
        {feed.data && !feed.data.has_zone && (
          <div className="gw-warn">
            No zone is assigned to you yet, so you only get calls from tables that have no zone. Please ask the manager to set your zone.
          </div>
        )}
        {feed.error && !feed.data && <div className="gw-warn">{feed.error}</div>}

        {!calls.length ? (
          <div className="gw-empty">
            <i>✅</i>
            No customer is calling right now.
          </div>
        ) : (
          calls.map((c) => (
            <article className="gw-card" key={c.id}>
              <div className="r1">
                <span className="tb">Table {c.table_name}</span>
                <span className="ag">{ago(c.age)}</span>
              </div>
              <div className={`nd ${c.kind === "bill" ? "bill" : ""}`}>
                {c.kind === "bill" ? "🧾 Wants the bill" : c.needs ? c.needs : "🔔 Needs a waiter"}
                {c.note ? ` · ${c.note}` : ""}
              </div>
              <button className="gw-ok" disabled={busyId === c.id} onClick={() => attend(c)}>
                {busyId === c.id ? "Please wait…" : "✔ I am going / Attended"}
              </button>
            </article>
          ))
        )}

        {recent.length > 0 && (
          <>
            <h4 className="gw-h">Attended in the last hour</h4>
            {recent.map((c) => (
              <div className="gw-done" key={c.id}>
                <b>Table {c.table_name}</b>
                <span>{c.kind === "bill" ? "Bill" : c.needs || "Call"} · {c.acked_name}</span>
              </div>
            ))}
          </>
        )}
      </div>
    </main>
  );
}
