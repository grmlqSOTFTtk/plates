import { type FormEvent, useState } from "react";
import { useLogin, useRegister } from "../hooks/useAuth";
import styles from "./AuthPanel.module.css";

export function AuthPanel() {
	const login = useLogin();
	const register = useRegister();

	const [mode, setMode] = useState<"login" | "register">("login");
	const [email, setEmail] = useState("");
	const [name, setName] = useState("");
	const [password, setPassword] = useState("");

	const { error, isPending } = mode === "login" ? login : register;

	function submit(event: FormEvent) {
		event.preventDefault();

		if (mode === "login") {
			login.mutate({ email, password });
		} else {
			register.mutate({ email, name, password });
		}
	}

	return (
		<section className={styles.panel}>
			<div className={styles.modes}>
				<button
					type="button"
					aria-pressed={mode === "login"}
					onClick={() => setMode("login")}
				>
					Sign in
				</button>
				<button
					type="button"
					aria-pressed={mode === "register"}
					onClick={() => setMode("register")}
				>
					Register
				</button>
			</div>

			<form onSubmit={submit}>
				<label>
					Email
					<input
						type="email"
						value={email}
						onChange={(event) => setEmail(event.target.value)}
						required
						autoComplete="email"
					/>
				</label>

				{mode === "register" && (
					<label>
						Name
						<input
							value={name}
							onChange={(event) => setName(event.target.value)}
							required
							maxLength={100}
							autoComplete="name"
						/>
					</label>
				)}

				<label>
					Password
					<input
						type="password"
						value={password}
						onChange={(event) => setPassword(event.target.value)}
						required
						minLength={8}
						autoComplete={mode === "login" ? "current-password" : "new-password"}
					/>
				</label>

				<button type="submit" disabled={isPending}>
					{mode === "login" ? "Sign in" : "Create account"}
				</button>
			</form>

			{error && (
				<p className="error" role="alert">
					{error.message}
				</p>
			)}

			<p className="hint">
				Seeded accounts: <code>alice@example.com</code> (admin) and{" "}
				<code>bob@example.com</code>, both <code>password123</code>.
			</p>
		</section>
	);
}
