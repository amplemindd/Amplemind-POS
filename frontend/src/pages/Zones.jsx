import React, { useState } from "react";
import Icon from "../lib/icons";
import { api } from "../lib/api";
import { useFetch, useUI } from "../lib/store";
import { Empty, ErrorBox, Loading, Modal } from "../lib/ui";
import "../styles/gold.css";

// Gold package: zones, their tables and their waiters - made simple.
// 1) make a zone  2) pick its tables  3) pick its waiters.
// A customer call from a table rings only the waiter(s) of that table's zone.

const COLORS = ["#16a34a", "#2563eb", "#d97706", "#9333ea", "#dc2626", "#0891b2"];
const SUGGEST = ["Ground Floor", "First Floor", "Terrace", "Garden", "AC Hall"];

export default function Zones() {
  const { toast, ask } = useUI();
  const d = useFetch("/zones");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [picker, setPicker] = useState(null); // { kind: "tables" | "waiters", zone }

  if (d.error && !d.data) return <div className="page"><ErrorBox msg={d.error} retry={d.reloadFull} /></div>;
  if (!d.data) return <div className="page"><Loading /></div>;
  const { zones, tables, waiters } = d.data;
  const activeWaiters = waiters.filter((w) => w.is_active);
  const zoneName = (id) => (zones.find((z) => z.id === id) || {}).name || "";
  const colorOf = (i) => COLORS[i % COLORS.length];

  const freeTables = tables.filter((t) => !t.zone_id);
  const freeWaiters = activeWaiters.filter((w) => !w.zone_id);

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
  const addZone = async (nm) => {
    const n = String(nm || "").trim();
    if (!n) return false;
    return run(() => api("/zones", { method: "POST", body: { name: n } }));
  };
  const submit = async (e) => {
    e.preventDefault();
    if (await addZone(name)) setName("");
  };
  const rename = async (z) => {
    const n = await ask("New name for this zone:", { input: true, okText: "Save", title: "Rename zone", placeholder: z.name });
    if (n) run(() => api(`/zones/${z.id}`, { method: "PUT", body: { name: n } }));
  };
  const remove = async (z) => {
    if (await ask(`Delete zone “${z.name}”? Its tables and waiters will have no zone.`, { danger: true, okText: "Delete", title: "Delete zone" }))
      run(() => api(`/zones/${z.id}`, { method: "DELETE" }));
  };

  // save the picker: ids = everything that should be in this zone afterwards
  const savePick = async (ids) => {
    const { kind, zone } = picker;
    const list = kind === "tables" ? tables : activeWaiters;
    const before = list.filter((x) => x.zone_id === zone.id).map((x) => x.id);
    const add = ids.filter((i) => !before.includes(i));
    const del = before.filter((i) => !ids.includes(i));
    if (!add.length && !del.length) return setPicker(null);
    const ok = await run(async () => {
      if (kind === "tables") {
        if (add.length) await api("/zones/assign/tables", { method: "PUT", body: { table_ids: add, zone_id: zone.id } });
        if (del.length) await api("/zones/assign/tables", { method: "PUT", body: { table_ids: del, zone_id: null } });
      } else {
        for (const id of add) await api("/zones/assign/waiter", { method: "PUT", body: { user_id: id, zone_id: zone.id } });
        for (const id of del) await api("/zones/assign/waiter", { method: "PUT", body: { user_id: id, zone_id: null } });
      }
      return { message: `${zone.name} updated.` };
    });
    if (ok) setPicker(null);
  };

  const step1 = zones.length > 0;
  const step2 = step1 && tables.length > 0 && freeTables.length === 0;
  const step3 = step1 && activeWaiters.length > 0 && freeWaiters.length === 0;
  const steps = [
    { n: 1, t: "Zone banao", s: "Jaise Ground Floor, Terrace", done: step1 },
    { n: 2, t: "Tables chuno", s: "Har zone me uske tables", done: step2 },
    { n: 3, t: "Waiter chuno", s: "Har zone ka waiter", done: step3 },
  ];

  return (
    <div className="page zx">
      <div className="ph">
        <div>
          <h1>Zones &amp; Waiter Rings</h1>
          <p className="muted">Customer jis table se call karega, ring sirf us table ke zone ke waiter ko jayegi.</p>
        </div>
      </div>

      <div className="zx-steps">
        {steps.map((s) => (
          <div key={s.n} className={`zx-step ${s.done ? "ok" : ""}`}>
            <span className="zx-n">{s.done ? <Icon n="check" size={16} /> : s.n}</span>
            <div><b>{s.t}</b><small>{s.s}</small></div>
          </div>
        ))}
      </div>

      <form className="zx-new" onSubmit={submit}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Naye zone ka naam likho…" maxLength={60} />
        <button className="btn pri" disabled={busy || !name.trim()}><Icon n="plus" size={15} /> Zone banao</button>
      </form>
      {SUGGEST.filter((s) => !zones.some((z) => z.name.toLowerCase() === s.toLowerCase())).length > 0 && (
        <div className="zx-sug">
          <span>Jaldi banao:</span>
          {SUGGEST.filter((s) => !zones.some((z) => z.name.toLowerCase() === s.toLowerCase())).map((s) => (
            <button type="button" key={s} disabled={busy} onClick={() => addZone(s)}>+ {s}</button>
          ))}
        </div>
      )}

      {zones.length > 0 && (freeTables.length > 0 || freeWaiters.length > 0) && (
        <div className="zx-warn">
          <Icon n="alert" size={18} />
          <div>
            {freeTables.length > 0 && <div><b>{freeTables.length} table</b> kisi zone me nahi hai – inki call <b>sab waiters</b> ko jayegi.</div>}
            {freeWaiters.length > 0 && <div><b>{freeWaiters.length} waiter</b> kisi zone me nahi hai – ye sirf bina-zone wale tables ki call sunega.</div>}
          </div>
        </div>
      )}

      {!zones.length ? (
        <Empty icon="table" text="Abhi koi zone nahi hai. Upar naam likh kar pehla zone banao." />
      ) : (
        <div className="zx-grid">
          {zones.map((z, i) => {
            const zt = tables.filter((t) => t.zone_id === z.id);
            const zw = waiters.filter((w) => w.zone_id === z.id);
            return (
              <section className="zx-card" key={z.id} style={{ "--zc": colorOf(i) }}>
                <header>
                  <h3><i />{z.name}</h3>
                  <span>
                    <button className="btn sm" onClick={() => rename(z)} aria-label="Rename"><Icon n="edit" size={14} /></button>{" "}
                    <button className="btn sm dng" onClick={() => remove(z)} aria-label="Delete"><Icon n="trash" size={14} /></button>
                  </span>
                </header>

                <div className="zx-sec">
                  <div className="zx-lbl"><Icon n="table" size={14} /> Tables <em>{zt.length}</em></div>
                  <div className="zx-chips">
                    {zt.length ? zt.map((t) => <span className="zx-chip" key={t.id}>{t.name}</span>) : <span className="zx-none">Koi table nahi</span>}
                  </div>
                  <button className="zx-pick" onClick={() => setPicker({ kind: "tables", zone: z })}>
                    <Icon n={zt.length ? "edit" : "plus"} size={15} /> {zt.length ? "Tables badlo" : "Tables chuno"}
                  </button>
                </div>

                <div className="zx-sec">
                  <div className="zx-lbl"><Icon n="users" size={14} /> Waiters <em>{zw.length}</em></div>
                  <div className="zx-chips">
                    {zw.length ? zw.map((w) => <span className="zx-chip w" key={w.id}>{w.name}</span>) : <span className="zx-none">Koi waiter nahi</span>}
                  </div>
                  <button className="zx-pick" onClick={() => setPicker({ kind: "waiters", zone: z })}>
                    <Icon n={zw.length ? "edit" : "plus"} size={15} /> {zw.length ? "Waiter badlo" : "Waiter chuno"}
                  </button>
                </div>
              </section>
            );
          })}

          {(freeTables.length > 0 || freeWaiters.length > 0) && (
            <section className="zx-card free">
              <header><h3>Kisi zone me nahi</h3></header>
              <p className="zx-hint">Inhe kisi zone ke card me jaakar “chuno” se daalo.</p>
              {freeTables.length > 0 && (
                <div className="zx-sec">
                  <div className="zx-lbl"><Icon n="table" size={14} /> Tables <em>{freeTables.length}</em></div>
                  <div className="zx-chips">{freeTables.map((t) => <span className="zx-chip" key={t.id}>{t.name}</span>)}</div>
                </div>
              )}
              {freeWaiters.length > 0 && (
                <div className="zx-sec">
                  <div className="zx-lbl"><Icon n="users" size={14} /> Waiters <em>{freeWaiters.length}</em></div>
                  <div className="zx-chips">{freeWaiters.map((w) => <span className="zx-chip w" key={w.id}>{w.name}</span>)}</div>
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {!waiters.length && zones.length > 0 && (
        <p className="zx-hint" style={{ marginTop: 14 }}>Waiter abhi add nahi hue. Pehle <b>Waiters</b> page se waiter add karo.</p>
      )}

      {picker && (
        <Picker
          key={picker.kind + picker.zone.id}
          kind={picker.kind}
          zone={picker.zone}
          items={picker.kind === "tables" ? tables : activeWaiters}
          zoneName={zoneName}
          busy={busy}
          onClose={() => setPicker(null)}
          onSave={savePick}
        />
      )}
    </div>
  );
}

// one popup for both tables and waiters: tap to tick, press Save
function Picker({ kind, zone, items, zoneName, busy, onClose, onSave }) {
  const isT = kind === "tables";
  const [sel, setSel] = useState(() => items.filter((x) => x.zone_id === zone.id).map((x) => x.id));
  const toggle = (id) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const all = items.length > 0 && sel.length === items.length;
  const sub = (x) => {
    if (x.zone_id === zone.id) return "Isi zone me";
    if (x.zone_id) return `${zoneName(x.zone_id)} se aayega`;
    return "Free";
  };
  return (
    <Modal
      title={isT ? `${zone.name} ke tables` : `${zone.name} ke waiters`}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn pri" disabled={busy} onClick={() => onSave(sel)}>Save ({sel.length})</button>
        </>
      }
    >
      {!items.length ? (
        <p className="muted">{isT ? "Abhi koi table nahi hai. Pehle Tables page se table banao." : "Abhi koi waiter nahi hai. Pehle Waiters page se waiter add karo."}</p>
      ) : (
        <>
          <div className="zx-pk-top">
            <span>{isT ? "Jo tables is zone me chahiye un par tap karo." : "Jo waiter is zone me kaam karega us par tap karo."}</span>
            <button type="button" className="zx-link" onClick={() => setSel(all ? [] : items.map((x) => x.id))}>{all ? "Sab hatao" : "Sab chuno"}</button>
          </div>
          <div className={isT ? "zx-tiles" : "zx-rows"}>
            {items.map((x) => {
              const on = sel.includes(x.id);
              return (
                <button type="button" key={x.id} className={`zx-opt ${on ? "on" : ""}`} onClick={() => toggle(x.id)}>
                  <span className="zx-tick">{on && <Icon n="check" size={13} />}</span>
                  <b>{x.name}</b>
                  <small>{isT ? sub(x) : `${x.phone ? x.phone + " · " : ""}${sub(x)}`}</small>
                </button>
              );
            })}
          </div>
        </>
      )}
    </Modal>
  );
}
