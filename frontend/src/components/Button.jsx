import PropTypes from "prop-types";
export function Button({ label, type = "button", ...props }) {
    return <button type={type} {...props} className="btn primary wide">{label}</button>;
}
Button.propTypes = { label: PropTypes.string.isRequired, type: PropTypes.string };
