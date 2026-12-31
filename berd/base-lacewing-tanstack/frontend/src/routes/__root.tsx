import type { QueryClient } from "@tanstack/react-query";
import { createRootRouteWithContext, HeadContent, Link, Outlet } from "@tanstack/react-router";
import { loadSession, useLogout, useSession } from "../hooks/useAuth";
import { useHealth } from "../hooks/useHealth";
import styles from "./-layout.module.css";

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
	beforeLoad: async ({ context }) => ({ user: await loadSession(context.queryClient) }),
	head: () => ({ meta: [{ title: "BERD" }] }),
	component: Layout,
});

function Layout() {
	const user = useSession();
	const logout = useLogout();
	const status = useHealth();

	return (
		<main className={styles.page}>
			<HeadContent />

			<header className={styles.header}>
				<div>
					<h1>BERD</h1>
					<p>Bun, Elysia, React, and Drizzle - tRPC and gRPC, with JWT auth.</p>
					<p className={styles.status}>backend: {status}</p>
				</div>

				{user && (
					<div className={styles.session}>
						<span>
							{user.name} <span className="badge">{user.role}</span>
						</span>
						<button
							type="button"
							disabled={logout.isPending}
							onClick={() => logout.mutate()}
						>
							Sign out
						</button>
					</div>
				)}

				<nav className={styles.nav}>
					<Link to="/">Posts</Link>
					{user?.role === "admin" && <Link to="/admin">Users</Link>}
					{!user && <Link to="/login">Sign in</Link>}
				</nav>
			</header>

			{logout.error && (
				<p className="error" role="alert">
					{logout.error.message}
				</p>
			)}

			<Outlet />
		</main>
	);
}
