import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { api, getToken, messageFor } from "../api";
import { Appbar } from "../components/Appbar";

export function Welcome() {
    const navigate = useNavigate();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    if (getToken()) return <Navigate to="/dashboard" replace />;
    async function demo() {
        setBusy(true);
        setError("");
        try {
            const { data } = await api.post("/demo");
            sessionStorage.setItem("demoToken", data.token);
            navigate("/dashboard", { replace: true });
        } catch (err) { setError(messageFor(err)); }
        finally { setBusy(false); }
    }
    return <><Appbar /><main className="frame welcome">
        <div className="welcome-copy">
            <h1>Open your wallet.</h1>
            <p>Send a payment and follow it from your balance to the receipt. Try a private wallet with simulated funds.</p>
            <button className="btn primary" onClick={demo} disabled={busy}>{busy ? "Opening wallet…" : "Try Live Demo"} <span aria-hidden="true">→</span></button>
            <div className="entry-links"><Link to="/signin">Sign In</Link><span aria-hidden="true">/</span><Link to="/signup">Create Account</Link></div>
            {error && <p role="alert">{error}</p>}
        </div>
        <aside className="pass" aria-label="Demo wallet details">
            <div className="pass-head"><span>Demo wallet</span><span className="mono">INR</span></div>
            <div className="pass-value"><p>Opening balance</p><strong>₹10,000<span>.00</span></strong></div>
            <dl className="pass-spec"><div><dt>Recipients</dt><dd>5 contacts</dd></div><div><dt>Session</dt><dd>1 hour</dd></div></dl>
        </aside>
    </main></>;
}
