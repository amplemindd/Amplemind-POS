"use strict";
// Advertisements: the Platform Admin uploads banner images (each with a website link).
// They slide automatically at the very end of the page a customer sees after scanning a table QR code.
//   public   : GET  /api/public/ads             -> active ads (image, link)
//              POST /api/public/ads/:id/click   -> counts a tap
//   platform : GET/POST/PUT/DELETE /api/platform/ads ...  (owner panel, "Advertisements")
const { api, q, one, fail, str, saveUpload, removeUpload } = require("../lib/core");

const MAX_ADS = 20;

function cleanLink(v) {
  const s = str(v, 500);
  if (!s) return null;
  if (!/^https?:\/\//i.test(s)) throw fail(400, "The link must start with http:// or https://");
  try {
    new URL(s);
  } catch {
    throw fail(400, "Please enter a valid website link.");
  }
  return s;
}

const publicAd = (a) => ({ id: a.id, title: a.title || "", image: a.image_url, link: a.link_url || "" });

/* ---------------- public (customer page) ---------------- */

api.get("/api/public/ads", null, async () => {
  const ads = await q("SELECT id, title, image_url, link_url FROM platform_ads WHERE is_active = 1 ORDER BY sort_order, id");
  if (ads.length) q("UPDATE platform_ads SET views = views + 1 WHERE is_active = 1").catch(() => {});
  return { ads: ads.map(publicAd) };
});

api.post("/api/public/ads/:id/click", null, async (ctx) => {
  await q("UPDATE platform_ads SET clicks = clicks + 1 WHERE id = ?", [Number(ctx.params.id) || 0]);
  return { message: "ok" };
});

/* ---------------- platform admin ---------------- */

api.get("/api/platform/ads", "platform", async () => {
  const ads = await q("SELECT id, title, image_url, link_url, sort_order, is_active, views, clicks, created_at FROM platform_ads ORDER BY sort_order, id");
  return { ads, max: MAX_ADS };
});

api.post("/api/platform/ads", "platform.write", async (ctx) => {
  const B = ctx.body || {};
  if (!B.image_data) throw fail(400, "Please choose an image.");
  const [{ n }] = await q("SELECT COUNT(*) n FROM platform_ads");
  if (Number(n) >= MAX_ADS) throw fail(400, `You can keep up to ${MAX_ADS} advertisements. Delete one first.`);
  const link = cleanLink(B.link_url);
  const url = saveUpload(B.image_data, { maxBytes: 3 * 1024 * 1024 });
  const [{ m }] = await q("SELECT COALESCE(MAX(sort_order),0)+1 m FROM platform_ads");
  await q("INSERT INTO platform_ads (title, image_url, link_url, sort_order) VALUES (?,?,?,?)", [str(B.title, 120) || null, url, link, m]);
  return { __status: 201, message: "Advertisement added." };
});

api.put("/api/platform/ads/:id", "platform.write", async (ctx) => {
  const id = Number(ctx.params.id), B = ctx.body || {};
  const ad = await one("SELECT * FROM platform_ads WHERE id = ?", [id]);
  if (!ad) throw fail(404, "Advertisement not found.");
  const title = B.title !== undefined ? str(B.title, 120) || null : ad.title;
  const link = B.link_url !== undefined ? cleanLink(B.link_url) : ad.link_url;
  const active = B.is_active !== undefined ? (B.is_active ? 1 : 0) : ad.is_active;
  let image = ad.image_url;
  if (B.image_data) {
    image = saveUpload(B.image_data, { maxBytes: 3 * 1024 * 1024 });
    removeUpload(ad.image_url);
  }
  await q("UPDATE platform_ads SET title = ?, link_url = ?, is_active = ?, image_url = ? WHERE id = ?", [title, link, active, image, id]);
  return { message: "Advertisement saved." };
});

// move one step up / down in the sliding order
api.post("/api/platform/ads/:id/move", "platform.write", async (ctx) => {
  const id = Number(ctx.params.id), up = ctx.body && ctx.body.dir === "up";
  const list = await q("SELECT id FROM platform_ads ORDER BY sort_order, id");
  const i = list.findIndex((x) => x.id === id), j = up ? i - 1 : i + 1;
  if (i < 0) throw fail(404, "Advertisement not found.");
  if (j < 0 || j >= list.length) return { message: "Already there." };
  [list[i], list[j]] = [list[j], list[i]];
  for (let k = 0; k < list.length; k++) await q("UPDATE platform_ads SET sort_order = ? WHERE id = ?", [k + 1, list[k].id]);
  return { message: "Order updated." };
});

api.delete("/api/platform/ads/:id", "platform.write", async (ctx) => {
  const id = Number(ctx.params.id);
  const ad = await one("SELECT image_url FROM platform_ads WHERE id = ?", [id]);
  if (!ad) throw fail(404, "Advertisement not found.");
  await q("DELETE FROM platform_ads WHERE id = ?", [id]);
  removeUpload(ad.image_url);
  return { message: "Advertisement deleted." };
});
