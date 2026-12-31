import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, messageFor } from "../api";
import { Appbar } from "../components/Appbar";
import { dateTime } from "../wallet";
import { InputBox } from "../components/InputBox";
import { Button } from "../components/Button";

export const Me = () => {
    const [user, setUser] = useState(null);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const navigate = useNavigate();

    useEffect(() => {
        const controller = new AbortController();
        api.get("/user/me", { signal: controller.signal }).then(response => setUser(response.data.user))
            .catch(err => { if (!controller.signal.aborted) setError(messageFor(err)); });
        return () => controller.abort();
    }, []);

    async function submit(event) {
        event.preventDefault();
        const deleting = event.nativeEvent.submitter?.value === "delete";
        const details = Object.fromEntries(new FormData(event.currentTarget));
        if (deleting && !window.confirm("Delete your account and wallet balance permanently?")) return;
        setBusy(true);
        setError("");
        try {
            if (deleting) {
                await api.delete("/user/deleteMe", { data: { currentPassword: details.currentPassword } });
                localStorage.removeItem("token");
                navigate("/signup", { replace: true });
            } else {
                if (!details.password) delete details.password;
                await api.put("/user/update", details);
                navigate("/dashboard", { state: { notice: "Details updated successfully." } });
            }
        } catch (err) {
            setError(messageFor(err));
        } finally {
            setBusy(false);
        }
    }

    return <><Appbar user={user} /><main className="narrow"><Link to="/dashboard" className="back">← Wallet overview</Link>
        <section className="sheet"><p className="overline">{user?.demo ? "Demo wallet" : "Personal wallet"}</p><h1>Account</h1>
            {error && <p role="alert" className="text-red-700">{error}</p>}
            {user?.demo ? <dl className="details"><div><dt>Account holder</dt><dd>Demo visitor</dd></div><div><dt>Session expires</dt><dd>{dateTime(user.expiresAt)}</dd></div><div><dt>Currency</dt><dd>INR · simulated funds</dd></div></dl> : user ? <form onSubmit={submit}>
                <p>{user.username}</p>
                <InputBox label="First Name" name="firstName" defaultValue={user.firstName} maxLength={50} required />
                <InputBox label="Last Name" name="lastName" defaultValue={user.lastName} maxLength={50} required />
                <InputBox label="New Password" name="password" type="password" minLength={6} maxLength={256}
                    autoComplete="new-password" placeholder="Leave blank to keep your password" />
                <InputBox label="Current Password" name="currentPassword" type="password" autoComplete="current-password" required />
                <div className="mt-6 space-y-2">
                    <Button type="submit" disabled={busy} label="Update details" />
                    <Button type="submit" value="delete" formNoValidate disabled={busy} label="Delete Account" />
                </div>
            </form> : !error && <p>Loading profile…</p>}
        </section>
    </main></>;
};
