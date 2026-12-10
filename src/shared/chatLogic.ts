export type ChatTimeRangeFilter = 'all' | 'today' | 'month' | 'year' | 'older_than_year';

export const CHAT_TIME_FILTER_OPTIONS: Array<{
  id: ChatTimeRangeFilter;
  labelAr: string;
}> = [
  { id: 'all', labelAr: 'الكل' },
  { id: 'today', labelAr: 'اليوم / جديد' },
  { id: 'month', labelAr: 'خلال شهر' },
  { id: 'year', labelAr: 'خلال سنة' },
  { id: 'older_than_year', labelAr: 'أقدم من سنة' },
];

export const CUSTOMER_ONLINE_TTL_MS = 25000;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function matchesChatTimeRange(
  dateInput: string | null | undefined,
  filter: ChatTimeRangeFilter,
  nowMs = Date.now()
): boolean {
  if (filter === 'all') return true;
  if (!dateInput) return false;
  const parsedMs = Date.parse(dateInput);
  if (!Number.isFinite(parsedMs)) return false;

  const diffMs = Math.max(0, nowMs - parsedMs);

  switch (filter) {
    case 'today': {
      const d = new Date(parsedMs);
      const now = new Date(nowMs);
      const isSameLocalDay =
        d.getFullYear() === now.getFullYear() &&
        d.getMonth() === now.getMonth() &&
        d.getDate() === now.getDate();
      return isSameLocalDay || diffMs <= MS_PER_DAY;
    }
    case 'month':
      return diffMs <= 30 * MS_PER_DAY;
    case 'year':
      return diffMs <= 365 * MS_PER_DAY;
    case 'older_than_year':
      return diffMs > 365 * MS_PER_DAY;
    default:
      return true;
  }
}

export function isCustomerOnline(
  room: { customer_is_online?: boolean | null; customer_last_seen_at?: string | null } | null | undefined,
  nowMs = Date.now()
): boolean {
  if (!room || !room.customer_is_online) return false;
  if (!room.customer_last_seen_at) return false;
  const lastSeenMs = Date.parse(room.customer_last_seen_at);
  if (!Number.isFinite(lastSeenMs)) return false;
  return nowMs - lastSeenMs <= CUSTOMER_ONLINE_TTL_MS;
}
