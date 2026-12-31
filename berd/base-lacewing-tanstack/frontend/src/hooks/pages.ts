import type { InfiniteData } from "@tanstack/react-query";

export const PAGE_SIZE = 20;

/**
 * The cursor for the page after this one. At least, not exactly: a new post is put into the
 * first page and makes it longer.
 */
export function nextCursor(page: { id: string }[]): string | undefined {
	return page.length >= PAGE_SIZE ? page.at(-1)?.id : undefined;
}

/** Changes cached rows in place, page by page. */
export function mapPages<Row, Cursor>(
	data: InfiniteData<Row[], Cursor> | undefined,
	change: (rows: Row[]) => Row[],
): InfiniteData<Row[], Cursor> | undefined {
	return data && { ...data, pages: data.pages.map(change) };
}
