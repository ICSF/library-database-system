import { useEffect, useState } from 'react';

// Keeps the raw search input separate from the debounced query and resets
// pagination whenever the debounced query changes.
export function usePagedSearch(debounceMs: number) {
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, debounceMs);

    return () => {
      clearTimeout(timeout);
    };
  }, [searchInput, debounceMs]);

  return { searchInput, setSearchInput, search, page, setPage };
}
