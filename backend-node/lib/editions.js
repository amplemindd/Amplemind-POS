"use strict";

// Packages (editions) a cafe can buy.
//   silver   : POS billing, KOT, tables, menu, reports ... (cafe staff only, no QR / waiter)
//   gold     : Silver + table QR "call staff" (water, napkin, bill ...) + waiter login, zone-wise rings
//   platinum : everything (customer QR ordering, waiter ordering app, feedback ...)
const ORDER = ["silver", "gold", "platinum"];
const NAMES = { silver: "Silver", gold: "Gold", platinum: "Platinum" };

const norm = (e) => (ORDER.includes(String(e || "").toLowerCase()) ? String(e).toLowerCase() : "platinum");
const isEdition = (e) => ORDER.includes(String(e || "").toLowerCase());

// feature -> editions that have it
const FEATURES = {
  qr_codes: ["gold", "platinum"],       // table QR codes
  call: ["gold", "platinum"],           // customer calls staff from the QR page
  waiter_app: ["gold", "platinum"],     // waiter logins
  zones: ["gold"],                      // zone-wise rings to waiters (Gold calling system)
  qr_order: ["platinum"],               // customer orders from the QR page
  waiter_order: ["platinum"],           // waiter takes orders / sends KOT
  feedback: ["platinum"],               // customer feedback
};

const has = (edition, feature) => !!FEATURES[feature] && FEATURES[feature].includes(norm(edition));

// URL -> feature that is needed to use it
const RULES = [
  [/^\/api\/public\/qr\/[^/]+\/(status|seat|order|order\/\d+|feedback)$/, "qr_order"],
  [/^\/api\/public\/qr\/[^/]+\/call$/, "call"],
  [/^\/api\/public\/qr\/[^/]+$/, "qr_codes"],
  [/^\/api\/waiter\/(home|kot)$/, "waiter_order"],
  [/^\/api\/waiter\/calls(\/.*)?$/, "zones"],
  [/^\/api\/waiter\/login$/, "waiter_app"],
  [/^\/api\/waiters\/stats$/, "waiter_app"],
  [/^\/api\/zones(\/.*)?$/, "zones"],
  [/^\/api\/calls(\/.*)?$/, "zones"],
  [/^\/api\/feedback(\/.*)?$/, "feedback"],
];

function featureFor(pathname) {
  for (const [re, f] of RULES) if (re.test(pathname)) return f;
  return null;
}

const message = (edition, feature) => {
  const need = ORDER.filter((e) => FEATURES[feature].includes(e)).map((e) => NAMES[e]).join(" / ");
  return `This feature is not part of your ${NAMES[norm(edition)]} package. It is available in ${need}. Please upgrade your package.`;
};

module.exports = { ORDER, NAMES, FEATURES, norm, isEdition, has, featureFor, message };
