import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
	// The router plugin has to come before React's.
	plugins: [tanstackRouter({ target: "react", autoCodeSplitting: true }), react()],
	server: {
		port: 5173,
	},
});
