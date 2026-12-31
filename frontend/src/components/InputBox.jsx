import PropTypes from "prop-types";
export function InputBox({ label, ...props }) {
    return <label className="field">{label}<input {...props} /></label>;
}
InputBox.propTypes = { label: PropTypes.string.isRequired };
