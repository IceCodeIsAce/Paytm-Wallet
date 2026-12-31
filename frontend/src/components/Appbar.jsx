import { Link, useNavigate } from "react-router-dom";
import PropTypes from "prop-types";
import { api, clearSession, messageFor } from "../api";
import { useState } from "react";

export function Brand() {
    return <Link className="brand" aria-label="Fold Wallet home" to="/">
        <span aria-hidden="true" className="fold-mark" />Fold<span className="brand-kind">Wallet</span>
    </Link>;
}

export function Appbar({ user }) {
    const navigate = useNavigate();
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    async function exit() {
        setBusy(true);
        try {
            if (user.demo) await api.delete("/demo");
            clearSession();
            navigate("/", { replace: true });
        } catch (err) { setError(messageFor(err)); }
        finally { setBusy(false); }
    }
    return <><header className="topbar"><div className="frame bar-inner">
        <Brand />
        {user && <nav aria-label="Wallet navigation">
            <Link className="nav-item" to="/me">Account</Link>
            <button className="nav-item" onClick={exit} disabled={busy}>{user.demo ? "Exit demo" : "Log out"} <span aria-hidden="true">↗</span></button>
        </nav>}
    </div></header>{error && <p role="alert" className="frame">{error}</p>}</>;
}
Appbar.propTypes = { user: PropTypes.object };
