import { useState } from "react";
import PropTypes from "prop-types";
import { Link, useNavigate } from "react-router-dom";
import { api, messageFor } from "../api";
import { BottomWarning } from "./BottomWarning";
import { InputBox } from "./InputBox";
import { Appbar } from "./Appbar";
import { Button } from "./Button";

export function AuthForm({ signup = false }) {
    const navigate = useNavigate();
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const label = signup ? "Sign up" : "Sign in";

    async function submit(event) {
        event.preventDefault();
        const details = Object.fromEntries(new FormData(event.currentTarget));
        setBusy(true);
        setError("");
        try {
            const { data } = await api.post(signup ? "/user/signup" : "/user/signin", details);
            sessionStorage.removeItem("demoToken");
            localStorage.setItem("token", data.token);
            navigate("/dashboard", { replace: true });
        } catch (err) {
            setError(messageFor(err));
        } finally {
            setBusy(false);
        }
    }

    return <><Appbar /><main className="narrow"><Link to="/" className="back">← Wallet home</Link>
        <form onSubmit={submit} className="sheet">
            <p className="overline">Personal wallet</p><h1>{signup ? "Create account" : "Sign in"}</h1>
            {signup && <>
                <InputBox label="First Name" name="firstName" maxLength={50} autoComplete="given-name" required />
                <InputBox label="Last Name" name="lastName" maxLength={50} autoComplete="family-name" required />
            </>}
            <InputBox label="Email" name="username" type="email" autoComplete="username" required />
            <InputBox label="Password" name="password" type="password" autoComplete={signup ? "new-password" : "current-password"}
                minLength={signup ? 6 : undefined} maxLength={signup ? 256 : undefined} required />
            {error && <p role="alert" className="my-2 text-sm text-red-700">{error}</p>}
            <div className="pt-4"><Button type="submit" disabled={busy} label={busy ? "Please wait…" : label} /></div>
            {signup ? <BottomWarning label="Already have an account?" buttonText="Sign in" to="/signin" />
                : <BottomWarning label="Don't have an account?" buttonText="Sign up" to="/signup" />}
        </form>
    </main></>;
}

AuthForm.propTypes = { signup: PropTypes.bool };
