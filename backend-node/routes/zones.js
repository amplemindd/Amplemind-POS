"use strict";
// Gold package: zones (groups of tables) and which waiter looks after which zone.
const { api, q, one, fail, audit, str } = require("../lib/core");

const nameOf = (b) => {
  const n = str(b.name, 60);
  if (!n) throw fail(400, "Zone name is required.");
  return n;
};

// everything the Zones screen needs in one call
api.get("/api/zones", "tables.manage", async () => {
  const zones = await q("SELECT id, name, sort_order FROM bb_zones ORDER BY sort_order, id");
  const tables = await q("SELECT id, name, zone_id FROM bb_tables WHERE is_active = 1 ORDER BY sort_order, id");
  const waiters = await q("SELECT id, name, phone, zone_id, is_active FROM bb_users WHERE role = 'waiter' ORDER BY name");
  return { zones, tables, waiters };
});

api.post("/api/zones", "tables.manage", async (ctx) => {
  const name = nameOf(ctx.body);
  if (await one("SELECT id FROM bb_zones WHERE name = ?", [name])) throw fail(409, "A zone with this name already exists.");
  const [{ m }] = await q("SELECT COALESCE(MAX(sort_order),0)+1 m FROM bb_zones");
  await q("INSERT INTO bb_zones (name, sort_order) VALUES (?, ?)", [name, m]);
  const z = await one("SELECT id FROM bb_zones WHERE name = ?", [name]);
  await audit(ctx, { action: "Created", module: "Tables", details: `Added zone ${name}`, record_id: z.id });
  return { __status: 201, id: z.id, message: `Zone ${name} added.` };
});

api.put("/api/zones/:id", "tables.manage", async (ctx) => {
  const id = Number(ctx.params.id), name = nameOf(ctx.body);
  if (!(await one("SELECT id FROM bb_zones WHERE id = ?", [id]))) throw fail(404, "Zone not found.");
  if (await one("SELECT id FROM bb_zones WHERE name = ? AND id <> ?", [name, id])) throw fail(409, "A zone with this name already exists.");
  await q("UPDATE bb_zones SET name = ? WHERE id = ?", [name, id]);
  await audit(ctx, { action: "Updated", module: "Tables", details: `Renamed zone to ${name}`, record_id: id });
  return { message: "Zone updated." };
});

api.delete("/api/zones/:id", "tables.manage", async (ctx) => {
  const id = Number(ctx.params.id);
  const z = await one("SELECT id, name FROM bb_zones WHERE id = ?", [id]);
  if (!z) throw fail(404, "Zone not found.");
  await q("UPDATE bb_tables SET zone_id = NULL WHERE zone_id = ?", [id]);
  await q("UPDATE bb_users SET zone_id = NULL WHERE zone_id = ?", [id]);
  await q("DELETE FROM bb_zones WHERE id = ?", [id]);
  await audit(ctx, { action: "Deleted", module: "Tables", details: `Deleted zone ${z.name}`, record_id: id, level: "warning" });
  return { message: "Zone deleted. Its tables and captains are now without a zone." };
});

// put tables into a zone (zone_id null = remove from zone)
api.put("/api/zones/assign/tables", "tables.manage", async (ctx) => {
  const ids = (Array.isArray(ctx.body.table_ids) ? ctx.body.table_ids : []).map(Number).filter((n) => n > 0);
  if (!ids.length) throw fail(400, "Select at least one table.");
  const zid = ctx.body.zone_id ? Number(ctx.body.zone_id) : null;
  if (zid && !(await one("SELECT id FROM bb_zones WHERE id = ?", [zid]))) throw fail(404, "Zone not found.");
  await q("UPDATE bb_tables SET zone_id = ? WHERE id IN (?)", [zid, ids]);
  await audit(ctx, { action: "Updated", module: "Tables", details: `${ids.length} table(s) moved to ${zid ? "a zone" : "no zone"}` });
  return { message: "Tables updated." };
});

// which zone a waiter works in
api.put("/api/zones/assign/waiter", "staff", async (ctx) => {
  const uid = Number(ctx.body.user_id) || 0;
  const zid = ctx.body.zone_id ? Number(ctx.body.zone_id) : null;
  if (!(await one("SELECT id FROM bb_users WHERE id = ? AND role = 'waiter'", [uid]))) throw fail(404, "Captain not found.");
  if (zid && !(await one("SELECT id FROM bb_zones WHERE id = ?", [zid]))) throw fail(404, "Zone not found.");
  await q("UPDATE bb_users SET zone_id = ? WHERE id = ?", [zid, uid]);
  await audit(ctx, { action: "Updated", module: "Users", details: `Captain zone changed`, record_id: uid });
  return { message: "Captain zone saved." };
});
