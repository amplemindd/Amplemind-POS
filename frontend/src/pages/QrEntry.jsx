import React, { useEffect, useState } from "react";
import { API_URL } from "../lib/api";
import CustomerOrder from "./CustomerOrder";
import CustomerCall from "./CustomerCall";
import "../styles/gold.css";

// Table QR landing: opens the right page for the cafe's package.
//   Platinum -> full ordering app, Gold -> call-staff page, Silver -> not available
export default function QrEntry({ token }) {
  const [st, setSt] = useState({ loading: true, info: null, error: "" });
  useEffect(() => {
    let alive = true;
    fetch(`${API_URL}/public/qr/${token}/info`)
      .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
      .then(({ ok, d }) => {
        if (!alive) return;
        if (!ok || d.success === false) setSt({ loading: false, info: null, error: d.message || "This QR code is not valid." });
        else setSt({ loading: false, info: d, error: "" });
      })
      .catch(() => alive && setSt({ loading: false, info: null, error: "Cannot connect. Please check your internet and scan again." }));
    return () => {
      alive = false;
    };
  }, [token]);

  if (st.loading)
    return (
      <div className="gc-center">
        <div className="gc-spin" />
      </div>
    );
  if (st.error)
    return (
      <div className="gc-center">
        <h2>Sorry</h2>
        <p>{st.error}</p>
      </div>
    );
  if (st.info.edition === "platinum") return <CustomerOrder token={token} />;
  if (st.info.edition === "gold") return <CustomerCall token={token} info={st.info} />;
  return (
    <div className="gc-center">
      <h2>{st.info.restaurant}</h2>
      <p>This table QR is not active. Please ask our staff for help.</p>
    </div>
  );
}
