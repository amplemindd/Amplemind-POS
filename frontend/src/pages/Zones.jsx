import React, { useState } from "react";
import Icon from "../lib/icons";
import { api } from "../lib/api";
import { useFetch, useUI } from "../lib/store";
import { Empty, ErrorBox, Loading } from "../lib/ui";
import "../styles/gold.css";

// Gold package: make zones, put tables into zones and choose which waiter works in which zone.
// A customer call from a table rings only the waiter(s) of that table's zone.
export default function Zones() {
  const { toast, ask } = useUI();
  const d = useFetch("/zones");
  const [name, setName] = useState("");
  const [sel, setSel] = useState([]);
  const [target, setTarget] = useState("");
  const [busy, setBusy] = useState(false);

  if (d.error && !d.data) return <div className="page"><ErrorBox msg={d.error} retry={d.reloadFull} /></div>;
  if (!d.data) return <div className="page"><Loading /></div>;
  const { zones, tables, waiters } = d.data;
  const zoneName = (id) => (zones.find((z) => z.id === id) || {}).name || "";

  const run = async (fn, okMsg) => {
    setBusy(true);
    try {
      const r = await fn();
      toast(okMsg || (r && r.message) || "Saved.");
      d.reload();
      return true;
    } catch (e) {
      toast(e.message, "err");
      return false;
    } finally {
      setBusy(false);
    }
  };
  const add = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (await run(() => api("/zones", { method: "POST", body: { name } }))) setName("");
  };
  const rename = async (z) => {
    const n = await ask("New name for this zone:", { input: true, okText: "Save", title: "Rename zone", placeholder: z.name });
    if (n) run(() => api(`/zones/${z.id}`, { method: "PUT", body: { name: n } }));
  };
  const remove = async (z) => {
    if (await ask(`Delete zone “${z.name}”? Its tables and captains will have no zone.`, { danger: true, okText: "Delete", title: "Delete zone" }))
      run(() => api(`/zones/${z.id}`, { method: "DELETE" }));
  };
  const move = async () => {
    if (!sel.length) return toast("Select at least one table.", "err");
    if (await run(() => api("/zones/assign/tables", { method: "PUT", body: { table_ids: sel, zone_id: target || null } }))) setSel([]);
  };
  const setWaiter = (w, zoneId) => run(() => api("/zones/assign/waiter", { method: "PUT", body: { user_id: w.id, zone_id: zoneId || null } }));
  const toggle = (id) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  return (
    <div className="page">
      <div className="ph">
        <div>
          <h1>Zones &amp; Captain Rings</h1>
          <p className="muted">
            Group your tables into zones and give every zone its captain(s). When a customer calls from a table, only the captain of that table&rsquo;s
            zone gets the ring. The POS only gets a silent notification.
          </p>
        </div>
      </div>

      <form className="zn-add" onSubmit={add}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New zone name (e.g. Zone 1, Garden, Terrace)" maxLength={60} />
        <button className="btn pri" disabled={busy || !name.trim()}>
          <Icon n="plus" size={15} /> Add zone
        </button>
      </form>

      {!zones.length ? (
        <Empty icon="table" text="No zones yet. Add your first zone above." />
      ) : (
        <div className="zn-grid">
          {zones.map((z) => {
            const zt = tables.filter((t) => t.zone_id === z.id);
            const zw = waiters.filter((w) => w.zone_id === z.id);
            return (
              <div className="zn-card" key={z.id}>
                <h3>
                  {z.name}
                  <span>
                    <button className="btn sm" onClick={() => rename(z)} aria-label="Rename"><Icon n="edit" size={14} /></button>{" "}
                    <button className="btn sm dng" onClick={() => remove(z)} aria-label="Delete"><Icon n="trash" size={14} /></button>
                  </span>
                </h3>
                <div className="zn-sub">Tables ({zt.length})</div>
                <div className="zn-chips">{zt.length ? zt.map((t) => <span className="zn-chip" key={t.id}>{t.name}</span>) : <span className="muted">No tables</span>}</div>
                <div className="zn-sub">Captains ({zw.length})</div>
                <div className="zn-chips">{zw.length ? zw.map((w) => <span className="zn-chip w" key={w.id}>{w.name}</span>) : <span className="muted">No captain</span>}</div>
              </div>
            );
          })}
        </div>
      )}

      <div className="card" style={{ marginTop: 20 }}>
        <div className="card-b">
          <h3 style={{ marginTop: 0 }}>Put tables into a zone</h3>
          <p className="muted">Tap the tables, choose a zone and press Move.</p>
          <div className="zn-tb">
            {tables.map((t) => (
              <button type="button" key={t.id} className={`zn-t ${sel.includes(t.id) ? "on" : ""}`} onClick={() => toggle(t.id)}>
                {t.name}
                <small>{zoneName(t.zone_id) || "No zone"}</small>
              </button>
            ))}
          </div>
          <div className="zn-add" style={{ marginBottom: 0 }}>
            <select className="zn-sel" value={target} onChange={(e) => setTarget(e.target.value)}>
              <option value="">No zone (remove from zone)</option>
              {zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
            </select>
            <button className="btn pri" onClick={move} disabled={busy || !sel.length}>Move {sel.length ? `${sel.length} table(s)` : "tables"}</button>
            <button className="btn" onClick={() => setSel(sel.length === tables.length ? [] : tables.map((t) => t.id))}>{sel.length === tables.length ? "Clear" : "Select all"}</button>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="card-b">
          <h3 style={{ marginTop: 0 }}>Captain &rarr; zone</h3>
          <p className="muted">Each captain gets the rings of the zone chosen here. Add captains from the Captains page first.</p>
          {!waiters.length ? (
            <Empty icon="users" text="No captains yet. Add a captain from the Captains page." />
          ) : (
            waiters.map((w) => (
              <div className="zn-w" key={w.id}>
                <div>
                  <b>{w.name}</b> <span className="muted">{w.phone || ""}{w.is_active ? "" : " · disabled"}</span>
                </div>
                <select className="zn-sel" value={w.zone_id || ""} onChange={(e) => setWaiter(w, e.target.value)} disabled={busy}>
                  <option value="">No zone</option>
                  {zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
                </select>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
