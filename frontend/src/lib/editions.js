// Silver / Gold / Platinum packages. Keep in sync with backend-node/lib/editions.js
export const EDITION_NAMES = { silver: "Silver", gold: "Gold", platinum: "Platinum" };

const FEATURES = {
  qr_codes: ["gold", "platinum"], // table QR codes
  call: ["gold", "platinum"], // customer calls staff from QR
  waiter_app: ["gold", "platinum"], // waiter logins
  zones: ["gold"], // zone-wise rings to waiters
  qr_order: ["platinum"], // customer orders from QR
  waiter_order: ["platinum"], // waiter takes orders
  feedback: ["platinum"], // customer feedback
};

export const normEdition = (e) => (EDITION_NAMES[String(e || "").toLowerCase()] ? String(e).toLowerCase() : "platinum");
export const hasFeature = (edition, feature) => !!FEATURES[feature] && FEATURES[feature].includes(normEdition(edition));
export const featureEditions = (feature) => (FEATURES[feature] || []).map((e) => EDITION_NAMES[e]).join(" / ");

// Gold = the "Call Captain" package. Its admin only shows what the calling system needs:
// call history, tables (+ QR codes), captains, zones and settings. Everything else (POS, orders, menu ...) is hidden.
export const GOLD_ADMIN_PAGES = ["calls", "tables", "waiters", "zones", "settings"]; // sidebar keys
export const GOLD_ADMIN_PATHS = ["/admin/calls", "/admin/tables", "/admin/captains", "/admin/zones", "/admin/settings"];
export const GOLD_HOME = "/admin/calls";
export const isGold = (edition) => normEdition(edition) === "gold";
