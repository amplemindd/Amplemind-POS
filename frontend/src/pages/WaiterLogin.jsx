import React, { useEffect, useState } from "react";
import CIcon from "../components/CallIcons";
import { api, setToken } from "../lib/api";
import { navigate, useAuth } from "../lib/store";
import "../styles/gold.css";
const LOGO = process.env.PUBLIC_URL + "/amplemind-logo.png"; // logo file: frontend/public/amplemind-logo.png
const POWERED_BY = "Powered by Amplemind Technologies Pvt Ltd";

// Captain login (the internal role / API name is still "waiter" so existing data keeps working).
export default function WaiterLogin() {
  const { user, can, refresh } = useAuth();
  const [f, setF] = useState({ phone: "", password: "" });
  const [show, setShow] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [logoOk, setLogoOk] = useState(true);
  useEffect(() => {
    if (user && !user.public && can("waiter")) navigate("/captain");
  }, [user, can]);
  useEffect(() => {
    const old = document.title;
    document.title = "Captain Login";
    return () => {
      document.title = old;
    };
  }, []);
  const submit = async (e) => {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      const d = await api("/waiter/login", { method: "POST", body: f });
      const pm = d.user?.permissions || [];
      if (!pm.includes("waiter") && !pm.includes("*"))
        throw new Error("Login is correct, but the Captain role has no access. Restart the backend once, or ask the admin to check the Captain role.");
      setToken(d.token);
      await refresh();
      navigate("/captain");
    } catch (x) {
      setErr(x.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="cl">
      <section className="cl-hero">
        <span className="cl-logo">{logoOk ? <img src={LOGO} alt="" onError={() => setLogoOk(false)} /> : <CIcon n="coffee" size={34} />}</span>
        <h1>Captain Portal</h1>
        <p>Receive table calls and serve your guests faster.</p>
        <i className="cl-sq a" />
        <i className="cl-sq b" />
      </section>

      <form className="cl-card" onSubmit={submit} noValidate>
        <div className="cl-badge">
          <CIcon n="shield" size={18} />
          <span>Captain Login</span>
        </div>
        <h2>Welcome back</h2>
        <p className="cl-sub">Sign in with your mobile number and password.</p>

        <label className="cl-field">
          <span>Mobile number</span>
          <div className="cl-in">
            <CIcon n="phone" size={19} />
            <input id="captain-phone" name="phone" inputMode="numeric" autoComplete="username" maxLength={14} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="10 digit mobile number" />
          </div>
        </label>

        <label className="cl-field">
          <span>Password</span>
          <div className="cl-in">
            <CIcon n="lock" size={19} />
            <input id="captain-password" name="password" type={show ? "text" : "password"} autoComplete="current-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} placeholder="Enter your password" />
            <button type="button" className="cl-eye" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"}>
              <CIcon n={show ? "eyeOff" : "eye"} size={20} />
            </button>
          </div>
        </label>

        {err && (
          <div className="cl-err" role="alert">
            <CIcon n="alert" size={18} />
            <span>{err}</span>
          </div>
        )}

        <button className="cl-btn" disabled={busy || f.phone.length < 10 || !f.password}>
          {busy ? "Signing in…" : "Sign In"}
          {!busy && <CIcon n="arrow" size={19} stroke={2.2} />}
        </button>
      </form>

      <footer className="cl-foot">{POWERED_BY}</footer>
    </main>
  );
}
