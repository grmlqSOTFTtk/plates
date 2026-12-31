import type { QueryClient } from "@tanstack/react-query";
import { createRootRouteWithContext, HeadContent, Link, Outlet } from "@tanstack/react-router";
import { useHealth } from "../hooks/useHealth";
import styles from "./-layout.module.css";

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
	head: () => ({ meta: [{ title: "BERD" }] }),
	component: Layout,
});

function Layout() {
	const status = useHealth();

	return (
		<main className={styles.page}>
			<HeadContent />

			<header className={styles.header}>
				<h1>BERD</h1>
				<p>Bun, Elysia, React, and Drizzle, wired together with tRPC.</p>
				<p className={styles.status}>backend: {status}</p>

				<nav className={styles.nav}>
					<Link to="/">Posts</Link>
				</nav>
			</header>

			<Outlet />
		</main>
	);
}
