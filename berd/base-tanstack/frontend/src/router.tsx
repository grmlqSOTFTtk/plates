import { QueryClientProvider } from "@tanstack/react-query";
import { createRouter, Link, type RouterHistory } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { LoadError } from "./components/LoadError";
import { queryClient } from "./lib/trpc";
import { routeTree } from "./routeTree.gen";

function Providers({ children }: { children: ReactNode }) {
	return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

function Pending() {
	return <p className="hint">Loading...</p>;
}

function NotFound() {
	return (
		<p>
			There is nothing here. <Link to="/">Back to the posts</Link>
		</p>
	);
}

/** Tests pass a memory history; the browser's own is the default. */
export function createAppRouter(history?: RouterHistory) {
	return createRouter({
		routeTree,
		history,
		context: { queryClient },
		scrollRestoration: true,
		defaultPreload: "intent",
		// TanStack Query decides what is stale, so the router keeps no copy of its own.
		defaultPreloadStaleTime: 0,
		defaultPendingComponent: Pending,
		defaultErrorComponent: LoadError,
		defaultNotFoundComponent: NotFound,
		Wrap: Providers,
	});
}

declare module "@tanstack/react-router" {
	interface Register {
		router: ReturnType<typeof createAppRouter>;
	}
}
