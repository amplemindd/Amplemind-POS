import React, { useState } from "react";
import { fmtDT } from "../lib/api";
import { useFetch } from "../lib/store";
import { Badge, Empty, ErrorBox, Loading, Panel, Stat, Tabs } from "../lib/ui";

// Gold package: every "Call Captain" request from a table, who answered it and how fast.
const RANGES = [["today", "Today"], ["week", "Last 7 days"], ["month", "Last 30 days"]];
const NEED = { water: "Water", napkin: "Paper Napkin", cutlery: "Cutlery", tissues: "Tissues", clean: "Clean Table", sauce: "Sauce / Ketchup", menu: "Menu Card", other: "Something else" };

const dur = (s) => {
  if (s === null || s === undefined) return "—";
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  return m < 60 ? `${m}m ${s % 60}s` : `${Math.floor(m / 60)}h ${m % 60}m`;
};
const what = (c) => {
  if (c.kind === "bill") return "Bill requested";
  const t = String(c.needs || "")
    .split(/[,·]/)
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => NEED[x] || x)
    .join(", ");
  return [t || "Captain call", c.note].filter(Boolean).join(" · ");
};

export default function CallHistory() {
  const [range, setRange] = useState("today");
  const d = useFetch("/calls", { range }, [range], 15000);
  if (d.error && !d.data) return <div className="page"><ErrorBox msg={d.error} retry={d.reloadFull} /></div>;
  if (!d.data) return <div className="page"><Loading /></div>;
  const { calls, stats } = d.data;

  return (
    <div className="page ch">
      <div className="ph">
        <div>
          <h1>Call History</h1>
          <p className="muted">Every “Call Captain” request from your tables, who answered it and how quickly.</p>
        </div>
        <Tabs items={RANGES} value={range} onChange={setRange} />
      </div>

      <div className="kpis">
        <Stat icon="bell" label="Calls" value={stats.total} sub={RANGES.find((r) => r[0] === range)[1]} tone="green" />
        <Stat icon="clock" label="Waiting now" value={stats.pending} sub="not answered yet" tone="amber" />
        <Stat icon="receipt" label="Bill requests" value={stats.bills} tone="blue" />
        <div className="kpi t-purple">
          <div className="kpi-i"><span className="ch-ic">⏱</span></div>
          <div className="kpi-t"><small>Average response</small><b>{dur(stats.avg_sec)}</b><span className="kpi-d">time to answer a call</span></div>
        </div>
      </div>

      <Panel title="All calls" pad={false}>
        {!calls.length ? (
          <Empty icon="bell" text="No calls in this period." />
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table className="tbl">
              <thead>
                <tr><th>Time</th><th>Table</th><th>Zone</th><th>Request</th><th>Status</th><th>Answered by</th><th>Response</th></tr>
              </thead>
              <tbody>
                {calls.map((c) => (
                  <tr key={c.id}>
                    <td>{fmtDT(c.created_at)}</td>
                    <td><b>{c.table_name}</b></td>
                    <td>{c.zone_name || <span className="muted">—</span>}</td>
                    <td>{what(c)}</td>
                    <td>{c.status === "done" ? <Badge kind="green">Answered</Badge> : <Badge kind="amber">Waiting</Badge>}</td>
                    <td>{c.acked_name || <span className="muted">—</span>}</td>
                    <td>{dur(c.response_sec)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
