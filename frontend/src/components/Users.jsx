import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, messageFor } from "../api";
import { fullName, initials } from "../wallet";

export const Users = () => {
    const [users, setUsers] = useState(null);
    const [filter, setFilter] = useState("");
    const [error, setError] = useState("");
    useEffect(() => {
        const controller = new AbortController();
        setError("");
        setUsers(null);
        const timer = setTimeout(() => {
            api.get("/user/bulk", { params: { filter }, signal: controller.signal })
                .then(response => setUsers(response.data.user))
                .catch(err => { if (!controller.signal.aborted) setError(messageFor(err)); });
        }, filter ? 120 : 0);
        return () => { clearTimeout(timer); controller.abort(); };
    }, [filter]);
    return <section className="directory" aria-labelledby="contacts">
        <h2 id="contacts">Recipients</h2>
        <input id="recipient-search" aria-label="Search recipients" type="search" placeholder="Search by name" maxLength={100}
            value={filter} onChange={e => setFilter(e.target.value)} />
        {error ? <p role="alert">{error}</p> : !users ? <p role="status">Finding recipients…</p> : users.length === 0 ?
            <p className="muted">{filter ? "No matching recipients." : "No other wallets yet."}</p> :
            <ul className="contacts">{users.map(user => <li key={user._id}>
                <Link to={"/send?id=" + user._id} aria-label={"Send money to " + fullName(user)}>
                    <span className="initials" aria-hidden="true">{initials(user)}</span>
                    <span>{fullName(user)}</span><span className="row-arrow" aria-hidden="true">↗</span>
                </Link></li>)}</ul>}
    </section>;
};
