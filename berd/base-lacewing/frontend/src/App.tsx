import styles from "./App.module.css";
import { AdminPanel } from "./components/AdminPanel";
import { AuthPanel } from "./components/AuthPanel";
import { PostsPanel } from "./components/PostsPanel";
import { useLogout, useSession } from "./hooks/useAuth";
import { useHealth } from "./hooks/useHealth";

export function App() {
	const { user, ready } = useSession();
	const logout = useLogout();
	const status = useHealth();

	return (
		<main className={styles.page}>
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
			</header>

			{logout.error && (
				<p className="error" role="alert">
					{logout.error.message}
				</p>
			)}

			{/* Nothing until the session settles, or a signed-in user sees the login form flash. */}
			{ready && (
				<>
					{!user && <AuthPanel />}
					{user?.role === "admin" && <AdminPanel />}
					<PostsPanel />
				</>
			)}
		</main>
	);
}
