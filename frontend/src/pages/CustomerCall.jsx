import React, { useEffect, useState } from "react";
import { API_URL, img } from "../lib/api";
import CIcon from "../components/CallIcons";
import "../styles/gold.css";

// Gold package: the customer scans the table QR and can only CALL the captain
// (water, napkin, bill ...). There is no menu and no ordering here.
const COOLDOWN = 15; // seconds between two calls (same as the server)
const OPTIONS = [
  ["water", "droplet", "Water"],
  ["napkin", "roll", "Paper Napkin"],
  ["cutlery", "utensils", "Cutlery"],
  ["tissues", "tissue", "Tissues"],
  ["clean", "sparkles", "Clean Table"],
  ["sauce", "sauce", "Sauce / Ketchup"],
  ["menu", "book", "Menu Card"],
  ["other", "message", "Something else"],
];
const POWERED_BY = "Powered by Amplemind Technologies Pvt Ltd";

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
        {info.logo_url ? (
          <img className="gc-logo" src={img(info.logo_url)} alt="" />
        ) : (
          <span className="gc-logo ph">
            <CIcon n="coffee" size={26} />
          </span>
        )}
        <div className="gc-id">
          <h1>{info.restaurant}</h1>
          <small>{POWERED_BY}</small>
        </div>
      </header>

      <section className="gc-table">
        <span className="gc-pin">
          <CIcon n="pin" size={20} />
        </span>
        <span className="gc-at">You are at</span>
        <b>Table {info.table.name}</b>
      </section>

      <h2 className="gc-q">How can we help you?</h2>
      <div className="gc-hint" role="note">
        <span className="gc-hint-ic">
          <CIcon n="pointer" size={22} />
        </span>
        <p>
          Tap what you need and press <b>&ldquo;Call Captain&rdquo;</b>
        </p>
      </div>

      <div className="gc-grid">
        {OPTIONS.map(([k, icon, label]) => (
          <button key={k} type="button" className={`gc-opt ${picked.includes(k) ? "on" : ""}`} onClick={() => toggle(k)} aria-pressed={picked.includes(k)}>
            <i className="gc-oi">
              <CIcon n={icon} size={22} />
            </i>
            <span>{label}</span>
            <em className="gc-tick">
              <CIcon n="check" size={13} stroke={3} />
            </em>
          </button>
        ))}
      </div>

      {picked.includes("other") && (
        <input className="gc-in" value={other} maxLength={80} onChange={(e) => setOther(e.target.value)} placeholder="Tell us what you need" autoFocus />
      )}

      <button type="button" className="gc-call" onClick={() => send()} disabled={blocked}>
        <span className="gc-bell">
          <CIcon n="bell" size={22} />
        </span>
        {left > 0 ? `Call again in ${left}s` : busy ? "Calling…" : picked.length ? `Call Captain (${picked.length})` : "Call Captain"}
      </button>
      <button type="button" className="gc-bill" onClick={() => send({ kind: "bill" })} disabled={blocked}>
        <CIcon n="receipt" size={20} />
        Request the Bill
      </button>

      {msg.text && (
        <div className={`gc-msg ${msg.bad ? "bad" : "ok"}`} role="status">
          <CIcon n={msg.bad ? "alert" : "checkCircle"} size={18} />
          <span>{msg.text}</span>
        </div>
      )}

      {info.phone ? (
        <footer className="gc-foot">
          <a href={`tel:${info.phone}`}>
            <CIcon n="phone" size={16} />
            {info.phone}
          </a>
        </footer>
      ) : null}
    </main>
  );
}
