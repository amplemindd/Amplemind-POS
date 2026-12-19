import React, { useEffect, useState } from "react";
import { API_URL, img } from "../lib/api";
import "../styles/ads.css";

// Advertisement chosen by the Platform Admin. Shown at the very END of the customer's QR page.
// Static: it never slides, never moves and has no dots. The first (top) advertisement is shown.
// Tapping it opens its website in a new tab. Nothing is shown when there is no advertisement.
export default function AdSlider() {
  const [ad, setAd] = useState(null);

  useEffect(() => {
    let alive = true;
    fetch(`${API_URL}/public/ads`)
      .then((r) => r.json())
      .then((d) => {
        if (alive && d && Array.isArray(d.ads)) setAd(d.ads.find((a) => a.image) || null);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  if (!ad) return null;

  const count = () => {
    try {
      const url = `${API_URL}/public/ads/${ad.id}/click`;
      if (navigator.sendBeacon) navigator.sendBeacon(url, new Blob(["{}"], { type: "text/plain" }));
      else fetch(url, { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: "{}" });
    } catch {
      /* counting is optional */
    }
  };

  const pic = <img src={img(ad.image)} alt={ad.title || "Advertisement"} draggable={false} />;

  return (
    <section className="ads" aria-label="Advertisement">
      <div className="ads-view">
        {ad.link ? (
          <a className="ads-slide" href={ad.link} target="_blank" rel="noopener noreferrer sponsored" onClick={count}>
            {pic}
          </a>
        ) : (
          <div className="ads-slide">{pic}</div>
        )}
        <span className="ads-tag">Ad</span>
      </div>
    </section>
  );
}
