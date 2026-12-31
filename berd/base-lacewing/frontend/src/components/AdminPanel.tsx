import { useSession } from "../hooks/useAuth";
import { type ManagedUser, useDeleteUser, useSetRole, useUsers } from "../hooks/useUsers";
import styles from "./AdminPanel.module.css";
import { LoadMore } from "./LoadMore";

export function AdminPanel() {
	const list = useUsers();
	const users = list.data?.pages.flat();

	return (
		<section className={styles.panel}>
			<h2>
				Users <span className="badge">admin only</span>
			</h2>

			{!users && list.error && (
				<p className="error" role="alert">
					{list.error.message}
				</p>
			)}

			{list.isPending && <p className="hint">Loading users...</p>}

			<ul className={styles.users}>
				{users?.map((managed) => (
					<UserItem key={managed.id} managed={managed} />
				))}
			</ul>

			<LoadMore list={list} />
		</section>
	);
}

function UserItem({ managed }: { managed: ManagedUser }) {
	const { user } = useSession();
	const setRole = useSetRole();
	const remove = useDeleteUser();

	const busy = setRole.isPending || remove.isPending;
	const error = setRole.error ?? remove.error;

	function toggleRole() {
		remove.reset();
		setRole.mutate({ userId: managed.id, role: managed.role === "user" ? "admin" : "user" });
	}

	function confirmRemove() {
		if (!window.confirm(`Delete ${managed.name} and all their posts? This cannot be undone.`))
			return;

		setRole.reset();
		remove.mutate({ userId: managed.id });
	}

	return (
		<li className={styles.user}>
			<div className={styles.identity}>
				<strong>{managed.name}</strong> <span className="badge">{managed.role}</span>
				<p>{managed.email}</p>
				{error && (
					<p className="error" role="alert">
						{error.message}
					</p>
				)}
			</div>

			{/* The server refuses to let the last admin demote themselves, so do not offer
			    the button that would only earn a 400. */}
			{managed.id === user?.id ? (
				<span className="hint">you</span>
			) : (
				<div className={styles.actions}>
					<button type="button" disabled={busy} onClick={toggleRole}>
						{managed.role === "user" ? "Make admin" : "Demote"}
					</button>
					<button type="button" disabled={busy} onClick={confirmRemove}>
						Delete
					</button>
				</div>
			)}
		</li>
	);
}
