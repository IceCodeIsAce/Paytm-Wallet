import PropTypes from "prop-types";
import { money } from "../wallet";

export function Balance({ balance, onSend }) {
    const [whole, fraction] = money(balance).split(".");
    return <section className="balance-panel">
        <div><h2>Available balance</h2><p className="big-amount">{whole}<span>.{fraction}</span></p></div>
        <button className="btn light" onClick={onSend}>Send money <span aria-hidden="true">↗</span></button>
    </section>;
}
Balance.propTypes = { balance: PropTypes.number.isRequired, onSend: PropTypes.func.isRequired };
