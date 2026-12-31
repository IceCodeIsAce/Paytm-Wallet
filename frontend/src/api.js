import axios from "axios";

export const getToken = () => sessionStorage.getItem("demoToken") || localStorage.getItem("token");
export function clearSession() {
    if (sessionStorage.getItem("demoToken")) sessionStorage.removeItem("demoToken");
    else localStorage.removeItem("token");
}

export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || "/api/v1" });
api.interceptors.request.use(config => {
    const token = getToken();
    if (token) config.headers.Authorization = "Bearer " + token;
    return config;
});

api.interceptors.response.use(response => response, error => {
    if (error.response?.status === 401 && error.config.headers.Authorization === "Bearer " + getToken() &&
        !["/user/signin", "/user/signup"].includes(error.config.url)) {
        clearSession();
        window.location.replace("/");
    }
    return Promise.reject(error);
});

export function messageFor(error) {
    return error.response?.data?.message || "Could not reach the wallet service. Please try again.";
}
