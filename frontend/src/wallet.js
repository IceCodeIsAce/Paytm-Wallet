const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
const timestamp = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" });
export const money = paise => currency.format(paise / 100);
export const dateTime = date => timestamp.format(new Date(date));
export const fullName = user => user.firstName + " " + user.lastName;
export const initials = user => user.firstName[0] + user.lastName[0];
