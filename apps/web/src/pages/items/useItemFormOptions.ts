import { trpc } from '../../lib/trpc';
import { createCachedQuery } from '../../lib/cachedQuery';
import { useAsyncData } from '../../hooks/useAsyncData';
import type { DropdownOption } from '../../lib/formOptions';

type ItemFormOptions = {
  mediaTypes: DropdownOption[];
  locations: DropdownOption[];
};

// Share options between item forms and deduplicate simultaneous requests during
// navigation or when multiple item forms are mounted.
const loadItemFormOptions = createCachedQuery<ItemFormOptions>(() =>
  Promise.all([trpc.mediaTypeList.query(), trpc.locationList.query()]).then(
    ([mediaTypes, locations]) => ({ mediaTypes, locations }),
  ),
);

export function useItemFormOptions() {
  const { data, loading, error } = useAsyncData(
    loadItemFormOptions,
    [],
    'Failed to load item form options:',
  );

  return {
    mediaTypeOptions: data?.mediaTypes ?? [],
    locationOptions: data?.locations ?? [],
    loading,
    error,
  };
}
