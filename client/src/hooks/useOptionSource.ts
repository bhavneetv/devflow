import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { customModuleService, OptionSourceResponse } from '../services/customModule.service';
import type { CustomStaticOption, OptionSourceConfig, ResolvedOptionItem } from '../types/customModule';

interface CacheEntry {
  items: ResolvedOptionItem[];
  total: number;
  hasMore: boolean;
  page: number;
  error?: string;
  ts: number;
}

const OPTION_CACHE = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 45_000;

export function invalidateOptionSourceCache(prefix?: string) {
  if (!prefix) {
    OPTION_CACHE.clear();
    return;
  }
  for (const key of Array.from(OPTION_CACHE.keys())) {
    if (key.startsWith(prefix)) {
      OPTION_CACHE.delete(key);
    }
  }
}

export interface UseOptionSourceArgs {
  projectId: number;
  submoduleId: number;
  fieldKey?: string;
  source?: OptionSourceConfig | null;
  targetSubmoduleIdOverride?: number | null;
  enabled?: boolean;
  pageSize?: number;
}

export function useOptionSource({
  projectId,
  submoduleId,
  fieldKey,
  source,
  targetSubmoduleIdOverride,
  enabled = true,
  pageSize = 25,
}: UseOptionSourceArgs) {
  const kind = targetSubmoduleIdOverride ? 'submodule_items' : source?.kind || 'custom';
  const targetSubmoduleId = targetSubmoduleIdOverride ?? source?.targetSubmoduleId ?? null;
  const targetRepoId = source?.targetRepoId ?? null;
  const customOptions = source?.customOptions;

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [items, setItems] = useState<ResolvedOptionItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reqIdRef = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query), 200);
    return () => clearTimeout(t);
  }, [query]);

  // Custom static options run purely client-side without an HTTP roundtrip
  const localCustomItems = useMemo<ResolvedOptionItem[]>(() => {
    if (kind !== 'custom') return [];
    const list: CustomStaticOption[] = customOptions || [];
    const sorted = [...list].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
    const q = debouncedQuery.trim().toLowerCase();
    return sorted
      .filter((o) => !q || o.label.toLowerCase().includes(q))
      .map((o) => ({
        value: o.id,
        label: o.label,
        color: o.color,
        status: 'active',
      }));
  }, [kind, customOptions, debouncedQuery]);

  const cacheKeyBase = useMemo(
    () =>
      `${projectId}:${submoduleId}:${kind}:${targetSubmoduleId ?? ''}:${targetRepoId ?? ''}:${debouncedQuery}`,
    [projectId, submoduleId, kind, targetSubmoduleId, targetRepoId, debouncedQuery]
  );

  const loadPage = useCallback(
    async (targetPage: number, append: boolean, force = false) => {
      if (!enabled) return;
      if (kind === 'custom') {
        setItems(localCustomItems);
        setTotal(localCustomItems.length);
        setHasMore(false);
        setError(null);
        setLoading(false);
        return;
      }

      if (kind === 'submodule_items' && !targetSubmoduleId) {
        setItems([]);
        setTotal(0);
        setHasMore(false);
        setError(null);
        setLoading(false);
        return;
      }

      const fullKey = `${cacheKeyBase}:p${pageSize}`;
      if (!force && !append) {
        const cached = OPTION_CACHE.get(fullKey);
        if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
          setItems(cached.items);
          setTotal(cached.total);
          setHasMore(cached.hasMore);
          setPage(cached.page);
          setError(cached.error || null);
          setLoading(false);
          return;
        }
      }

      const currentReq = ++reqIdRef.current;
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError(null);

      const res = await customModuleService.fetchOptionSource(projectId, submoduleId, {
        kind,
        targetSubmoduleId,
        targetRepoId,
        fieldKey,
        q: debouncedQuery || undefined,
        page: targetPage,
        limit: pageSize,
      });

      if (currentReq !== reqIdRef.current) return;

      if (!res.success || !res.data) {
        setError(res.error || 'Failed to load options');
        setLoading(false);
        setLoadingMore(false);
        return;
      }

      const data: OptionSourceResponse = res.data;
      setItems((prev) => {
        const nextList = append
          ? [...prev, ...data.items.filter((n) => !prev.some((p) => p.value === n.value))]
          : data.items;
        OPTION_CACHE.set(fullKey, {
          items: nextList,
          total: data.total,
          hasMore: data.hasMore,
          page: data.page,
          error: data.error,
          ts: Date.now(),
        });
        return nextList;
      });
      setTotal(data.total);
      setHasMore(data.hasMore);
      setPage(data.page);
      setError(data.error || null);
      setLoading(false);
      setLoadingMore(false);
    },
    [
      enabled,
      kind,
      localCustomItems,
      targetSubmoduleId,
      targetRepoId,
      fieldKey,
      debouncedQuery,
      cacheKeyBase,
      projectId,
      submoduleId,
      pageSize,
    ]
  );

  useEffect(() => {
    loadPage(1, false);
  }, [loadPage]);

  const loadMore = useCallback(() => {
    if (!hasMore || loadingMore || loading) return;
    loadPage(page + 1, true);
  }, [hasMore, loadingMore, loading, loadPage, page]);

  const refresh = useCallback(() => {
    invalidateOptionSourceCache(`${projectId}:${submoduleId}:${kind}`);
    loadPage(1, false, true);
  }, [projectId, submoduleId, kind, loadPage]);

  return {
    items: kind === 'custom' ? localCustomItems : items,
    total: kind === 'custom' ? localCustomItems.length : total,
    hasMore: kind === 'custom' ? false : hasMore,
    loading,
    loadingMore,
    error,
    query,
    setQuery,
    loadMore,
    refresh,
  };
}
