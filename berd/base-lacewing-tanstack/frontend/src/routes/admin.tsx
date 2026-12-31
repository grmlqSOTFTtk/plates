import { createFileRoute, redirect } from "@tanstack/react-router";
import { AdminPanel } from "../components/AdminPanel";
import { usersQuery } from "../hooks/useUsers";

export const Route = createFileRoute("/admin")({
	beforeLoad: ({ context, location }) => {
		if (!context.user) throw redirect({ to: "/login", search: { redirect: location.href } });
		if (context.user.role !== "admin") throw redirect({ to: "/" });
	},
	loader: ({ context }) =>
		context.queryClient.infiniteQuery({ ...usersQuery, staleTime: "static" }),
	head: () => ({ meta: [{ title: "Users - BERD" }] }),
	component: AdminPanel,
});
