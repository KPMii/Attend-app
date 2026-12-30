export const PAGE_SIZE = 20;

export function getRange(page: number, pageSize: number = PAGE_SIZE) {
  const from = page * pageSize;
  const to = from + pageSize - 1;
  return { from, to };
}

export type PageRange = {
  /** 1-based number of the first row on the page (0 when there are none). */
  start: number;
  /** 1-based number of the last row on the page (0 when there are none). */
  end: number;
  /** "1–20", or "7" for a single row, or "0" for an empty list. */
  label: string;
};

/**
 * The "1–20 of 40" text shown between the Previous / Next buttons. `page` is
 * 0-based and clamped to the last page, so a page that no longer exists (the
 * list shrank, or the total is only an estimate) never shows something like
 * "61–40".
 */
export function getPageRange(
  page: number,
  totalCount: number,
  pageSize: number = PAGE_SIZE,
): PageRange {
  if (totalCount <= 0 || pageSize <= 0) return { start: 0, end: 0, label: "0" };

  const lastPage = Math.max(0, Math.ceil(totalCount / pageSize) - 1);
  const current = Math.min(Math.max(0, page), lastPage);
  const start = current * pageSize + 1;
  const end = Math.min(start + pageSize - 1, totalCount);

  return { start, end, label: start === end ? `${start}` : `${start}–${end}` };
}

export type PageWindow = {
  /** Index of the first pinned (local, not synced) row on this page. */
  pinnedFrom: number;
  /** How many pinned rows this page shows. */
  pinnedCount: number;
  /** Offset of the first remote row this page needs. */
  remoteFrom: number;
  /** How many remote rows fit on this page. */
  remoteSlots: number;
};

/**
 * One page of a list that renders `pinnedTotal` local rows (not synced yet)
 * ahead of the remote rows. The pinned rows take up page slots, so the remote
 * offset shrinks by the same amount. That keeps the rows on screen aligned
 * with the range printed by `getPageRange()` and stops pinned rows from being
 * repeated on every page.
 */
export function getPageWindow(
  page: number,
  pinnedTotal: number,
  pageSize: number = PAGE_SIZE,
): PageWindow {
  const start = Math.max(0, page) * pageSize;
  const pinnedCount = Math.max(0, Math.min(pinnedTotal - start, pageSize));

  return {
    pinnedFrom: start,
    pinnedCount,
    remoteFrom: Math.max(0, start - pinnedTotal),
    remoteSlots: pageSize - pinnedCount,
  };
}
