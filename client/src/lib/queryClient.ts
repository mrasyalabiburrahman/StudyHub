import { QueryClient } from '@tanstack/react-query';
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 7 * 24 * 60 * 60 * 1000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0,
    },
  },
});

export const CACHE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;
export const CACHE_BUSTER = 'studyhub-v2';

export const persister = createSyncStoragePersister({
  storage: typeof window !== 'undefined' ? window.localStorage : undefined,
  key: 'studyhub_query_cache',
  throttleTime: 1000,
});

export function clearAppCache() {
  queryClient.clear();
  if (typeof window !== 'undefined') {
    persister.removeClient();
  }
}
