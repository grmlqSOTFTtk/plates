// First, so a CSS module can override the shared classes.
import "./style.css";

import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createAppRouter } from "./router";

const root = document.getElementById("root");

if (!root) throw new Error("index.html has no #root element");

createRoot(root).render(
	<StrictMode>
		<RouterProvider router={createAppRouter()} />
	</StrictMode>,
);
