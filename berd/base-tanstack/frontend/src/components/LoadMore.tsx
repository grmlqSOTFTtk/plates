interface LoadMoreProps {
	list: {
		hasNextPage: boolean;
		isFetchingNextPage: boolean;
		isFetchNextPageError: boolean;
		error: { message: string } | null;
		fetchNextPage: () => unknown;
	};
}

/** Goes under a list. Shows nothing once the whole list is on the page. */
export function LoadMore({ list }: LoadMoreProps) {
	if (!list.hasNextPage) return null;

	return (
		<>
			{list.isFetchNextPageError && (
				<p className="error" role="alert">
					{list.error?.message}
				</p>
			)}
			<button
				type="button"
				disabled={list.isFetchingNextPage}
				onClick={() => list.fetchNextPage()}
			>
				{list.isFetchingNextPage ? "Loading..." : "Load more"}
			</button>
		</>
	);
}
