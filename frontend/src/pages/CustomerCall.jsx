import React, { useEffect, useState } from "react";
import { API_URL, img } from "../lib/api";
import "../styles/gold.css";

// Gold package: the customer scans the table QR and can only CALL the waiter
// (water, napkin, bill ...). There is no menu and no ordering here.
const COOLDOWN = 15; // seconds between two calls (same as the server)
const OPTIONS = [
  ["water", "💧", "Water"],
  ["napkin", "🧻", "Paper Napkin"],
  ["cutlery", "🍴", "Cutlery"],
  ["tissues", "🤧", "Tissues"],
  ["clean", "🧽", "Clean Table"],
  ["sauce", "🥫", "Sauce / Ketchup"],
  ["menu", "📖", "Menu Card"],
  ["other", "✍️", "Something else"],
];

async function post(path, body) {
  const res = await fetch(API_URL + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false) throw new Error(data.message || "Request failed.");
  return data;
}

export default function CustomerCall({ token, info }) {
  const key = `bb_call_until_${token}`;
  const [picked, setPicked] = useState([]);
  const [other, setOther] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ text: "", bad: false });
  const [now, setNow] = useState(Date.now());
  const [until, setUntil] = useState(() => {
    try {
      return Number(localStorage.getItem(key)) || 0;
    } catch {
      return 0;
    }
  });
  const left = Math.max(0, Math.ceil((until - now) / 1000));
  useEffect(() => {
    if (left <= 0) return undefined;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [left]);

  const toggle = (k) => setPicked((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]));
  const startCooldown = (sec = COOLDOWN) => {
    const end = Date.now() + sec * 1000;
    setNow(Date.now());
    setUntil(end);
    try {
      localStorage.setItem(key, String(end));
    } catch {
      /* storage is optional */
    }
  };
  const send = async (extra = {}) => {
    if (busy || left > 0) return;
    if (!extra.kind && picked.includes("other") && !other.trim()) return setMsg({ text: "Please type what you need.", bad: true });
    setBusy(true);
    setMsg({ text: "", bad: false });
    try {
      const r = await post(`/public/qr/${token}/call`, { requests: extra.kind ? [] : picked, other_text: other.trim(), ...extra });
      setMsg({ text: r.message || "Our staff has been notified.", bad: false });
      setPicked([]);
      setOther("");
      startCooldown();
    } catch (e) {
      const wait = /(\d+)\s*s/i.exec(e.message || "");
      if (wait) startCooldown(Number(wait[1]));
      setMsg({ text: e.message, bad: true });
    } finally {
      setBusy(false);
    }
  };
  const blocked = busy || left > 0;

  return (
    <main className="gc">
      <header className="gc-head">
        {info.logo_url ? <img className="gc-logo" src={img(info.logo_url)} alt="" /> : <span className="gc-logo ph">☕</span>}
        <div>
          <h1>{info.restaurant}</h1>
          {info.show_tagline && info.tagline ? <small>{info.tagline}</small> : null}
        </div>
      </header>

      <section className="gc-table">
        <span>You are at</span>
        <b>Table {info.table.name}</b>
      </section>

      <h2 className="gc-q">How can we help you?</h2>
      <p className="gc-sub">Tap what you need and press “Call Waiter”.</p>

      <div className="gc-grid">
        {OPTIONS.map(([k, emoji, label]) => (
          <button key={k} type="button" className={`gc-opt ${picked.includes(k) ? "on" : ""}`} onClick={() => toggle(k)} aria-pressed={picked.includes(k)}>
            <i>{emoji}</i>
            <span>{label}</span>
          </button>
        ))}
      </div>

      {picked.includes("other") && (
        <input className="gc-in" value={other} maxLength={80} onChange={(e) => setOther(e.target.value)} placeholder="Tell us what you need" autoFocus />
      )}

      <button type="button" className="gc-call" onClick={() => send()} disabled={blocked}>
        <span className="gc-bell">🔔</span>
        {left > 0 ? `Call again in ${left}s` : busy ? "Calling…" : picked.length ? `Call Waiter (${picked.length})` : "Call Waiter"}
      </button>
      <button type="button" className="gc-bill" onClick={() => send({ kind: "bill" })} disabled={blocked}>
        🧾 Request the Bill
      </button>

      {msg.text && (
        <div className={`gc-msg ${msg.bad ? "bad" : "ok"}`} role="status">
          {msg.text}
        </div>
      )}

      <footer className="gc-foot">{info.phone ? <a href={`tel:${info.phone}`}>📞 {info.phone}</a> : null}</footer>
    </main>
  );
}
