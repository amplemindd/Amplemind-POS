import React, { useCallback, useEffect, useRef, useState } from "react";
import { api, img } from "../lib/api";
import { navigate, useAuth, useFetch, useUI } from "../lib/store";
import CIcon from "../components/CallIcons";
import "../styles/gold.css";

// Gold package: the captain's phone. Shows only the calls of the captain's own zone and rings for them.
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
    if (!ok) navigate("/captain-login");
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
    document.title = waiting ? `(${waiting}) Calls · Captain` : "Captain";
    return () => {
      document.title = "Captain";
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
    navigate("/captain-login");
  };

  if (!ok) return null;
  const logoSrc = settings && settings.logo_url ? img(settings.logo_url) : `${process.env.PUBLIC_URL || ""}/amplemind-logo.png`;
  return (
    <main className="gw">
      <header className="gw-top">
        <div className="gw-who">
          <span className="gw-logo">
            <img src={logoSrc} alt="" onError={(e) => { e.currentTarget.style.display = "none"; }} />
          </span>
          <div>
            <b>{user.name}</b>
            <small>
              Captain
              {settings && settings.restaurant_name ? ` · ${settings.restaurant_name}` : ""}
            </small>
          </div>
        </div>
        <div className="acts">
          {soundOn && (
            <button className="gw-ib" onClick={() => setMuted(!muted)} aria-label={muted ? "Unmute" : "Mute"} title={muted ? "Unmute" : "Mute"}>
              <CIcon n={muted ? "bellOff" : "bell"} size={20} />
            </button>
          )}
          <button className="gw-ib txt" onClick={out}>
            <CIcon n="logout" size={18} />
            <span>Logout</span>
          </button>
        </div>
      </header>

      <div className="gw-strip">
        <span className="gw-zone">
          <CIcon n="pin" size={16} />
          {zone ? `Zone: ${zone.name}` : "No zone"}
        </span>
        <span className={`gw-live ${waiting ? "hot" : ""}`}>
          <i />
          {waiting ? `${waiting} waiting` : "Live"}
        </span>
      </div>

      {!soundOn && (
        <div className="gw-gate">
          <span className="gw-gate-ic">
            <CIcon n="volume" size={26} />
          </span>
          <b>Turn on sound to hear the customer calls</b>
          <button onClick={enableSound}>
            <CIcon n="bell" size={19} />
            Turn on sound
          </button>
          <small>Keep this page open and the screen on while you are working.</small>
        </div>
      )}

      <div className="gw-body">
        {feed.data && !feed.data.has_zone && (
          <div className="gw-warn">
            <CIcon n="alert" size={18} />
            <span>No zone is assigned to you yet, so you only get calls from tables that have no zone. Please ask the manager to set your zone.</span>
          </div>
        )}
        {feed.error && !feed.data && (
          <div className="gw-warn">
            <CIcon n="alert" size={18} />
            <span>{feed.error}</span>
          </div>
        )}

        {!calls.length ? (
          <div className="gw-empty">
            <span className="gw-empty-ic">
              <CIcon n="checkCircle" size={40} stroke={1.6} />
            </span>
            <b>All clear</b>
            <p>No customer is calling right now.</p>
          </div>
        ) : (
          calls.map((c) => (
            <article className={`gw-card ${c.kind === "bill" ? "bill" : ""}`} key={c.id}>
              <div className="r1">
                <span className="tb">
                  <small>Table</small>
                  {c.table_name}
                </span>
                <span className="ag">
                  <CIcon n="clock" size={14} />
                  {ago(c.age)}
                </span>
              </div>
              <div className={`nd ${c.kind === "bill" ? "bill" : ""}`}>
                <span className="nd-ic">
                  <CIcon n={c.kind === "bill" ? "receipt" : "bell"} size={20} />
                </span>
                <span>
                  {c.kind === "bill" ? "Wants the bill" : c.needs ? c.needs : "Needs a captain"}
                  {c.note ? ` · ${c.note}` : ""}
                </span>
              </div>
              <button className="gw-ok" disabled={busyId === c.id} onClick={() => attend(c)}>
                <CIcon n="check" size={20} stroke={2.4} />
                {busyId === c.id ? "Please wait…" : "I am going / Attended"}
              </button>
            </article>
          ))
        )}

        {recent.length > 0 && (
          <>
            <h4 className="gw-h">Attended in the last hour</h4>
            {recent.map((c) => (
              <div className="gw-done" key={c.id}>
                <b>
                  <CIcon n="checkCircle" size={16} />
                  Table {c.table_name}
                </b>
                <span>
                  {c.kind === "bill" ? "Bill" : c.needs || "Call"} · {c.acked_name}
                </span>
              </div>
            ))}
          </>
        )}

        <p className="gw-powered">Powered by Amplemind Technologies Pvt Ltd</p>
      </div>
    </main>
  );
}
