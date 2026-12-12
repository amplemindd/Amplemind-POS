import React, { useEffect, useState } from "react";
import { API_URL, img } from "../lib/api";
import CIcon, { ICON_PATHS } from "../components/CallIcons";
import AdSlider from "../components/AdSlider";
import "../styles/gold.css";

// Gold package: the customer scans the table QR and can only CALL the captain
// (water, napkin, bill ...). There is no menu and no ordering here.
const COOLDOWN = 15; // seconds between two calls (same as the server)
// [key, icon, label lines] in clockwise order, starting at the top-left slice of the wheel
const OPTIONS = [
  ["water", "droplet", ["Water"]],
  ["napkin", "roll", ["Paper", "Napkin"]],
  ["tissues", "tissue", ["Tissues"]],
  ["sauce", "sauce", ["Sauce /", "Ketchup"]],
  ["other", "message", ["Something", "else"]],
  ["menu", "book", ["Menu", "Card"]],
  ["clean", "sparkles", ["Clean", "Table"]],
  ["cutlery", "utensils", ["Cutlery"]],
];
const POWERED_BY = "Powered by Amplemind Technologies Pvt Ltd";

// ---- wheel geometry (SVG units; the picture scales to the screen width) ----
const CX = 200;
const CY = 200;
const RO = 194; // outer radius
const RI = 72; // inner radius (the Call Captain button sits inside)
const GAP = 1.8; // degrees between two slices
const CR = 5; // rounded corners
const rad = (d) => (d * Math.PI) / 180;
const pt = (a, r) => `${(CX + r * Math.cos(rad(a))).toFixed(2)} ${(CY + r * Math.sin(rad(a))).toFixed(2)}`;
function slicePath(start) {
  const a1 = start + GAP / 2;
  const a2 = start + 45 - GAP / 2;
  const dO = (CR / RO) * (180 / Math.PI);
  const dI = (CR / RI) * (180 / Math.PI);
  return (
    `M${pt(a1 + dO, RO)} A${RO} ${RO} 0 0 1 ${pt(a2 - dO, RO)} Q${pt(a2, RO)} ${pt(a2, RO - CR)} L${pt(a2, RI + CR)} ` +
    `Q${pt(a2, RI)} ${pt(a2 - dI, RI)} A${RI} ${RI} 0 0 0 ${pt(a1 + dI, RI)} Q${pt(a1, RI)} ${pt(a1, RI + CR)} L${pt(a1, RO - CR)} Q${pt(a1, RO)} ${pt(a1 + dO, RO)}Z`
  );
}
const SLICES = OPTIONS.map(([key, icon, lines], i) => {
  const start = -135 + i * 45;
  const mid = rad(start + 22.5);
  const R = (RI + RO) / 2 + 6;
  return { key, icon, lines, d: slicePath(start), x: CX + R * Math.cos(mid), y: CY + R * Math.sin(mid) };
});
const Glyph = ({ n, x, y, size }) => (
  <svg x={x} y={y} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    {ICON_PATHS[n]}
  </svg>
);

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

  const centre = left > 0 ? ["Wait", `${left}s`] : busy ? ["Calling", "…"] : ["Call", "Captain"];
  const onKey = (fn) => (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      fn();
    }
  };

  return (
    <main className="gc">
      <div className="gc-wave" aria-hidden="true" />
      <header className="gc-head">
        <img
          className="gc-logo"
          src={info.logo_url ? img(info.logo_url) : `${process.env.PUBLIC_URL || ""}/amplemind-logo.png`}
          alt=""
          onError={(e) => {
            e.currentTarget.style.visibility = "hidden";
          }}
        />
        <i className="gc-vl" />
        <div className="gc-id">
          <h1>{info.restaurant}</h1>
          <small>{POWERED_BY}</small>
        </div>
      </header>

      <section className="gc-table">
        <span className="gc-at">
          <CIcon n="pin" size={30} stroke={1.6} />
          You are at
        </span>
        <b>Table {info.table.name}</b>
      </section>

      <h2 className="gc-q">How can we help you?</h2>
      <i className="gc-ul" />
      <div className="gc-hint" role="note">
        <p>
          Tap what you need or press <b>&ldquo;Call Captain&rdquo;</b> for assistance.
        </p>
      </div>

      <svg className="gc-wheel" viewBox="0 0 400 400" role="group" aria-label="What do you need?">
        <defs>
          <radialGradient id="gcBtn" cx="50%" cy="35%" r="75%">
            <stop offset="0" stopColor="#3fb04a" />
            <stop offset="1" stopColor="#0f7a1f" />
          </radialGradient>
          <filter id="gcShadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="6" stdDeviation="7" floodColor="#0f7a1f" floodOpacity=".35" />
          </filter>
        </defs>
        <circle cx={CX} cy={CY} r={RO + 6} className="gc-rim" />
        {SLICES.map((s) => {
          const on = picked.includes(s.key);
          const h = s.lines.length * 19 + 36 + 4;
          const top = s.y - h / 2;
          return (
            <g key={s.key} className={`gc-sec ${on ? "on" : ""}`} role="button" tabIndex={0} aria-pressed={on} aria-label={s.lines.join(" ")} onClick={() => toggle(s.key)} onKeyDown={onKey(() => toggle(s.key))}>
              <path d={s.d} />
              <g className="gc-glyph">
                <Glyph n={s.icon} x={s.x - 19} y={top - 2} size={38} />
              </g>
              <text textAnchor="middle" className="gc-lab">
                {s.lines.map((t, k) => (
                  <tspan key={t} x={s.x} y={top + 38 + 18 + k * 19}>
                    {t}
                  </tspan>
                ))}
              </text>
              {on && (
                <g className="gc-chk" transform={`translate(${s.x + 24} ${top - 6})`}>
                  <circle r="11" />
                  <path d="M-5 0.5 -1.5 4 5.5 -3.5" />
                </g>
              )}
            </g>
          );
        })}
        <g className={`gc-centre ${blocked ? "off" : ""}`} role="button" tabIndex={blocked ? -1 : 0} aria-disabled={blocked} aria-label="Call Captain" onClick={() => send()} onKeyDown={onKey(() => send())}>
          {!blocked && <circle cx={CX} cy={CY} r="66" className="gc-pulse" />}
          <circle cx={CX} cy={CY} r="66" className="gc-ring" />
          <circle cx={CX} cy={CY} r="58" fill="url(#gcBtn)" filter="url(#gcShadow)" />
          <g className="gc-bellg">
            <Glyph n="bell" x={CX - 18} y={CY - 46} size={36} />
          </g>
          <text textAnchor="middle" className="gc-ct">
            <tspan x={CX} y={CY + 17}>
              {centre[0]}
            </tspan>
            <tspan x={CX} y={CY + 39}>
              {centre[1]}
            </tspan>
          </text>
          {picked.length > 0 && !blocked && (
            <g transform={`translate(${CX + 40} ${CY - 44})`}>
              <circle r="12" className="gc-cnt" />
              <text textAnchor="middle" y="4.5" className="gc-cnt-t">
                {picked.length}
              </text>
            </g>
          )}
        </g>
      </svg>

      {picked.includes("other") && (
        <input className="gc-in" value={other} maxLength={80} onChange={(e) => setOther(e.target.value)} placeholder="Tell us what you need" autoFocus />
      )}

      <button type="button" className="gc-bill" onClick={() => send({ kind: "bill" })} disabled={blocked}>
        Request the Bill
      </button>

      {msg.text && (
        <div className={`gc-msg ${msg.bad ? "bad" : "ok"}`} role="status">
          <CIcon n={msg.bad ? "alert" : "checkCircle"} size={18} />
          <span>{msg.text}</span>
        </div>
      )}

      {/* advertisements chosen by the Platform Admin: always the very last thing on the page */}
      <AdSlider />
    </main>
  );
}
