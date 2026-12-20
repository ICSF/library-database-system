import { trpc } from '../../lib/trpc';
import { useAsyncData } from '../../lib/useAsyncData';
import type { DropdownOption } from '../../lib/formOptions';

type ItemFormOptions = {
  mediaTypes: DropdownOption[];
  locations: DropdownOption[];
};

let cachedOptions: ItemFormOptions | null = null;
let optionsRequest: Promise<ItemFormOptions> | null = null;

// Share options between item forms and deduplicate simultaneous requests during
// navigation or when multiple item forms are mounted.
async function loadItemFormOptions(): Promise<ItemFormOptions> {
  if (cachedOptions) {
    return cachedOptions;
  }

  if (!optionsRequest) {
    optionsRequest = Promise.all([
      trpc.mediaTypeList.query(),
      trpc.locationList.query(),
    ])
      .then(([mediaTypes, locations]) => {
        const options = { mediaTypes, locations };
        cachedOptions = options;
        return options;
      })
      .finally(() => {
        optionsRequest = null;
      });
  }

  return optionsRequest;
}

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
