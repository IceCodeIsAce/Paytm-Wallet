import PropTypes from "prop-types";
import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { api, messageFor } from "../api";
import { money, fullName, initials, dateTime } from "../wallet";
import { Appbar } from "../components/Appbar";

export const SendMoney = () => {
    const [params] = useSearchParams();
    const id = params.get("id");
    return id ? <TransferForm key={id} id={id} /> : <Navigate to="/dashboard" replace />;
};

function TransferForm({ id }) {
    const [details, setDetails] = useState(null);
    const [amount, setAmount] = useState("");
    const [paise, setPaise] = useState(null);
    const [receipt, setReceipt] = useState(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const reference = useRef(null);
    useEffect(() => {
        const controller = new AbortController();
        const config = { signal: controller.signal };
        Promise.all([api.get("/user/recipient/" + encodeURIComponent(id), config), api.get("/account/balance", config)])
            .then(([recipient, wallet]) => setDetails({ user: recipient.data.user, balance: wallet.data.balance }))
            .catch(err => { if (!controller.signal.aborted) setError(messageFor(err)); });
        return () => controller.abort();
    }, [id]);

    function review(event) {
        event.preventDefault();
        const [whole, fraction = ""] = amount.trim().split(".");
        const value = Number(whole + fraction.padEnd(2, "0"));
        if (!/^\d*(?:\.\d{1,2})?$/.test(amount.trim()) || !Number.isSafeInteger(value) || value < 1) {
            setError("Enter a positive amount with up to two decimal places."); return;
        }
        if (value > details.balance) { setError("Insufficient balance."); return; }
        setError("");
        setPaise(value);
        if (reference.current?.amount !== value) reference.current = { amount: value, key: Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-") };
    }
    async function confirm() {
        setBusy(true); setError("");
        try {
            const { data } = await api.post("/account/transfer", { to: id, amount: paise },
                { headers: { "Idempotency-Key": reference.current.key } });
            setReceipt({ ...data.receipt, balance: data.balance });
        } catch (err) { setError(messageFor(err)); }
        finally { setBusy(false); }
    }
    return <><Appbar /><main className="narrow">
        <Link className="back" to="/dashboard">← Wallet overview</Link>
        <section className="sheet">
            <p className="overline">{receipt ? "Transaction receipt" : paise ? "Transfer review" : "Wallet transfer"}</p>
            <h1>{receipt ? "Payment sent" : paise ? "Review payment" : "Send money"}</h1>
            {error && <p role="alert">{error}</p>}
            {!details ? !error && <p role="status">Loading recipient…</p> : <>
                {receipt ? <>
                    <p className="receipt-amount">{money(receipt.amount)}</p>
                    <dl className="details"><div><dt>Sent to</dt><dd>{receipt.otherParty}</dd></div>
                    <div><dt>Available balance</dt><dd>{money(receipt.balance)}</dd></div><div><dt>Date</dt><dd>{dateTime(receipt.date)}</dd></div><div><dt>Reference</dt><dd className="mono">{receipt.id}</dd></div></dl>
                    <Link className="btn primary wide" to="/dashboard" replace>Back to wallet</Link>
                </> : <>
                    <div className="recipient-line"><span className="initials">{initials(details.user)}</span><div><small>Recipient</small><strong>{fullName(details.user)}</strong></div></div>
                    {paise ? <>
                        <dl className="details"><div><dt>Amount</dt><dd>{money(paise)}</dd></div><div><dt>Balance after transfer</dt><dd>{money(details.balance - paise)}</dd></div></dl>
                        <button className="btn primary wide" onClick={confirm} disabled={busy}>{busy ? "Sending…" : "Confirm transfer"}</button>
                        <button className="text-btn edit" disabled={busy} onClick={() => { setPaise(null); setError(""); }}>Edit amount</button>
                    </> : <form onSubmit={review}>
                        <label className="field">Amount (INR)<input inputMode="decimal" placeholder="0.00" value={amount}
                            onChange={e => setAmount(e.target.value)} required maxLength={18} /></label>
                        <p className="balance-note">Available balance <strong>{money(details.balance)}</strong></p>
                        <button className="btn primary wide" type="submit">Review transfer <span aria-hidden="true">→</span></button>
                    </form>}
                </>}
            </>}
        </section></main></>;
}
TransferForm.propTypes = { id: PropTypes.string.isRequired };
