import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import process from "node:process";

export default defineConfig(({ mode }) => {
    const backend = fileURLToPath(new URL("../backend/", import.meta.url));
    const port = process.env.PORT || loadEnv(mode, backend, "PORT").PORT || 3000;
    return {
        plugins: [react()],
        server: { proxy: { "/api": "http://127.0.0.1:" + port } },
    };
});
