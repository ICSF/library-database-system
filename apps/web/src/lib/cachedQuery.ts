// Caches the resolved value and deduplicates simultaneous requests.
export function createCachedQuery<T>(
  query: () => Promise<T>,
): () => Promise<T> {
  let cached: T | null = null;
  let inFlight: Promise<T> | null = null;

  return function load(): Promise<T> {
    if (cached !== null) {
      return Promise.resolve(cached);
    }

    if (!inFlight) {
      inFlight = query()
        .then((result) => {
          cached = result;
          return result;
        })
        .finally(() => {
          inFlight = null;
        });
    }

    return inFlight;
  };
}
