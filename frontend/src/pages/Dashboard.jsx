import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { api, messageFor } from "../api";
import { money, dateTime } from "../wallet";
import { Appbar } from "../components/Appbar";
import { Balance } from "../components/Balance";
import { Users } from "../components/Users";

export const Dashboard = () => {
    const { state } = useLocation();
    const [wallet, setWallet] = useState(null);
    const [history, setHistory] = useState([]);
    const [more, setMore] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState(state?.notice || "");
    const [busy, setBusy] = useState(false);
    const [revision, setRevision] = useState(0);
    useEffect(() => {
        const controller = new AbortController();
        const config = { signal: controller.signal };
        Promise.all([api.get("/user/me", config), api.get("/account/balance", config), api.get("/account/history", config)])
            .then(([profile, account, activity]) => {
                setWallet({ ...profile.data.user, balance: account.data.balance });
                setHistory(activity.data.transactions);
                setMore(activity.data.more);
            }).catch(err => { if (!controller.signal.aborted) setError(messageFor(err)); });
        return () => controller.abort();
    }, [revision]);

    async function reset() {
        if (!window.confirm("Restore ₹10,000 and clear this demo’s transactions?")) return;
        setBusy(true);
        setError("");
        try {
            const { data } = await api.post("/demo/reset");
            setWallet({ ...wallet, balance: data.balance });
            setHistory([]); setMore(false); setNotice("Demo reset. Your opening balance has been restored.");
        } catch (err) { setError(messageFor(err)); }
        finally { setBusy(false); }
    }
    async function older() {
        setBusy(true);
        setError("");
        try {
            const { data } = await api.get("/account/history", { params: { before: history.at(-1).id } });
            setHistory(items => [...items, ...data.transactions]); setMore(data.more);
        } catch (err) { setError(messageFor(err)); }
        finally { setBusy(false); }
    }
    return <><Appbar user={wallet} /><main className="frame desk">
        {error && <p role="alert">{error} {!wallet && <button onClick={() => { setError(""); setRevision(revision + 1); }}>Retry</button>}</p>}
        {!wallet ? !error && <p role="status">Loading wallet…</p> : <>
            <div className="page-head"><div><p className="overline">{wallet.demo ? "Demo wallet" : "Personal wallet"}</p>
                <h1>Wallet overview</h1></div>
                <div className="wallet-owner"><span className="status-dot" />Simulated funds</div>
            </div>
            {notice && <p role="status" className="notice">{notice}</p>}
            <Balance balance={wallet.balance} onSend={() => document.getElementById("recipient-search")?.focus()} />
            <div className="ledger-grid"><section className={history.length ? "ledger has-history" : "ledger"} aria-labelledby="activity">
                <div className="section-head"><h2 id="activity">Transactions</h2>{history.length > 1 && <span className="muted">Newest first</span>}</div>
                {history.length ? <ul className="transactions">{history.map(item => <li key={item.id}>
                    <span className="flow-icon" aria-hidden="true">{item.direction === "sent" ? "↗" : "↙"}</span>
                    <div><strong>{item.otherParty}</strong><small>{item.direction === "sent" ? "Sent" : "Received"} · {dateTime(item.date)}</small></div>
                    <b className={"tx-amount " + item.direction}>{item.direction === "sent" ? "−" : "+"}{money(item.amount)}</b>
                </li>)}</ul> : <div className="empty"><h3>No transactions yet</h3><p>Your first transfer will appear here.</p></div>}
                {more && <button className="text-btn" disabled={busy} onClick={older}>Show older transactions</button>}
            </section><Users /></div>
            <footer className="account-foot"><div><span className="muted">Account holder</span> <Link to="/me">{wallet.demo ? "Demo visitor" : wallet.firstName + " " + wallet.lastName}</Link></div>
                {wallet.demo && <button disabled={busy} className="text-btn" onClick={reset}>Reset demo</button>}
            </footer>
        </>}
    </main></>;
};
