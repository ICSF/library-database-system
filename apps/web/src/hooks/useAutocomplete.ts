import { useEffect, useRef, useState } from 'react';

type UseAutocompleteOptions<T> = {
  query: string;
  enabled: boolean;
  search: (query: string) => Promise<T[]>;
  debounceMs: number;
  errorLogMessage: string;
};

export function useAutocomplete<T>({
  query,
  enabled,
  search,
  debounceMs,
  errorLogMessage,
}: UseAutocompleteOptions<T>) {
  const [suggestions, setSuggestions] = useState<T[]>([]);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef(search);

  useEffect(() => {
    searchRef.current = search;
  }, [search]);

  const trimmedQuery = query.trim();

  useEffect(() => {
    if (!trimmedQuery || !enabled) {
      return;
    }

    let isCurrent = true;

    const timeout = setTimeout(async () => {
      try {
        const results = await searchRef.current(trimmedQuery);
        if (isCurrent) {
          setSuggestions(results);
          setOpen(true);
        }
      } catch (error) {
        console.error(errorLogMessage, error);
        if (isCurrent) {
          setSuggestions([]);
        }
      }
    }, debounceMs);

    return () => {
      isCurrent = false;
      clearTimeout(timeout);
    };
  }, [trimmedQuery, enabled, debounceMs, errorLogMessage]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const visibleSuggestions =
    open && trimmedQuery !== '' && enabled ? suggestions : [];

  return { containerRef, setOpen, visibleSuggestions };
}
