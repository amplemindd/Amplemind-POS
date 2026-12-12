import React, { useCallback, useEffect, useRef, useState } from "react";
import { API_URL, img } from "../lib/api";
import "../styles/ads.css";

// Advertisements chosen by the Platform Admin. Shown at the very END of the customer's QR page.
// - slides automatically (pauses while the customer touches it, swipe left / right works)
// - tapping an advertisement opens its website in a new tab
// - nothing is shown when there is no advertisement
const EVERY = 4000; // ms between slides

export default function AdSlider() {
  const [ads, setAds] = useState([]);
  const [i, setI] = useState(0);
  const hold = useRef(false);
  const touch = useRef(null);
  const moved = useRef(false);

  useEffect(() => {
    let alive = true;
    fetch(`${API_URL}/public/ads`)
      .then((r) => r.json())
      .then((d) => {
        if (alive && d && Array.isArray(d.ads)) setAds(d.ads.filter((a) => a.image));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const n = ads.length;
  const go = useCallback((to) => setI((x) => (n ? (to + n) % n : 0)), [n]);

  useEffect(() => {
    if (n < 2) return undefined;
    const t = setInterval(() => {
      if (!hold.current && !document.hidden) setI((x) => (x + 1) % n);
    }, EVERY);
    return () => clearInterval(t);
  }, [n]);

  if (!n) return null;

  const onStart = (e) => {
    hold.current = true;
    moved.current = false;
    touch.current = e.touches ? e.touches[0].clientX : null;
  };
  const onMove = (e) => {
    if (touch.current !== null && Math.abs(e.touches[0].clientX - touch.current) > 8) moved.current = true;
  };
  const onEnd = (e) => {
    hold.current = false;
    if (touch.current === null) return;
    const x = e.changedTouches ? e.changedTouches[0].clientX : touch.current;
    const dx = x - touch.current;
    touch.current = null;
    if (Math.abs(dx) > 40) go(i + (dx < 0 ? 1 : -1));
  };
  const count = (a) => {
    try {
      const url = `${API_URL}/public/ads/${a.id}/click`;
      if (navigator.sendBeacon) navigator.sendBeacon(url, new Blob(["{}"], { type: "text/plain" }));
      else fetch(url, { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: "{}" });
    } catch {
      /* counting is optional */
    }
  };

  return (
    <section className="ads" aria-label="Advertisement" onMouseEnter={() => (hold.current = true)} onMouseLeave={() => (hold.current = false)}>
      <div className="ads-view" onTouchStart={onStart} onTouchMove={onMove} onTouchEnd={onEnd} onTouchCancel={onEnd}>
        <div className="ads-track" style={{ transform: `translateX(-${i * 100}%)` }}>
          {ads.map((a) => {
            const pic = <img src={img(a.image)} alt={a.title || "Advertisement"} draggable={false} loading="lazy" />;
            return a.link ? (
              <a
                key={a.id}
                className="ads-slide"
                href={a.link}
                target="_blank"
                rel="noopener noreferrer sponsored"
                onClick={(e) => {
                  if (moved.current) e.preventDefault();
                  else count(a);
                }}
              >
                {pic}
              </a>
            ) : (
              <div key={a.id} className="ads-slide">
                {pic}
              </div>
            );
          })}
        </div>
        <span className="ads-tag">Ad</span>
      </div>
      {n > 1 && (
        <div className="ads-dots">
          {ads.map((a, k) => (
            <button key={a.id} type="button" className={k === i ? "on" : ""} onClick={() => go(k)} aria-label={`Show advertisement ${k + 1}`} />
          ))}
        </div>
      )}
    </section>
  );
}
