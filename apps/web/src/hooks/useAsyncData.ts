import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type DependencyList,
  type Dispatch,
  type SetStateAction,
} from 'react';

type AsyncData<T> = {
  data: T | null;
  loading: boolean;
  error: boolean;
  setData: Dispatch<SetStateAction<T | null>>;
  reload: () => void;
};

export function useAsyncData<T>(
  load: () => Promise<T>,
  deps: DependencyList,
  errorLogMessage: string,
): AsyncData<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const loadRef = useRef(load);

  useEffect(() => {
    loadRef.current = load;
  });

  useEffect(() => {
    let isCurrent = true;

    async function run() {
      setLoading(true);
      setError(false);

      try {
        const result = await loadRef.current();
        if (isCurrent) {
          setData(result);
        }
      } catch (loadError) {
        console.error(errorLogMessage, loadError);
        if (isCurrent) {
          setData(null);
          setError(true);
        }
      } finally {
        if (isCurrent) {
          setLoading(false);
        }
      }
    }

    void run();

    return () => {
      isCurrent = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, reloadKey, errorLogMessage]);

  const reload = useCallback(() => {
    setReloadKey((key) => key + 1);
  }, []);

  return { data, loading, error, setData, reload };
}
