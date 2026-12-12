import { useCallback, useState } from 'react';
import type { SelectOption } from '../components/settings/AnimatedSelect';

export type RowsPerPageValue = '10' | '50' | '100' | 'all';

export const ROWS_PER_PAGE_COOKIE_KEY = 'devflow_rows_per_page';

export const ROWS_PER_PAGE_OPTIONS: SelectOption[] = [
  { value: '10', label: '10 rows' },
  { value: '50', label: '50 rows' },
  { value: '100', label: '100 rows' },
  { value: 'all', label: 'All rows' },
];

const VALID_VALUES = new Set<string>(['10', '50', '100', 'all']);

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

function writeCookie(name: string, value: string, days = 365): void {
  if (typeof document === 'undefined') return;
  const maxAge = days * 24 * 60 * 60;
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAge}; SameSite=Lax`;
}

export function useRowsPerPageCookie(
  defaultValue: RowsPerPageValue = '10',
  cookieKey: string = ROWS_PER_PAGE_COOKIE_KEY
) {
  const [rowsPerPage, setRowsPerPageState] = useState<RowsPerPageValue>(() => {
    const saved = readCookie(cookieKey);
    return saved && VALID_VALUES.has(saved) ? (saved as RowsPerPageValue) : defaultValue;
  });

  const setRowsPerPage = useCallback(
    (next: RowsPerPageValue) => {
      const safe = VALID_VALUES.has(next) ? next : defaultValue;
      setRowsPerPageState(safe);
      writeCookie(cookieKey, safe);
    },
    [cookieKey, defaultValue]
  );

  const numericLimit = rowsPerPage === 'all' ? Infinity : Number(rowsPerPage);

  return {
    rowsPerPage,
    setRowsPerPage,
    numericLimit,
  };
}
