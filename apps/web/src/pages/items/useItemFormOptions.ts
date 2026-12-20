import { useEffect, useState } from 'react';
import { trpc } from '../../lib/trpc';
import type { DropdownOption } from './itemsUtils';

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
  const [mediaTypeOptions, setMediaTypeOptions] = useState<DropdownOption[]>(
    [],
  );
  const [locationOptions, setLocationOptions] = useState<DropdownOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let isCurrent = true;

    async function loadOptions() {
      try {
        const options = await loadItemFormOptions();
        if (isCurrent) {
          setMediaTypeOptions(options.mediaTypes);
          setLocationOptions(options.locations);
        }
      } catch (loadError) {
        console.error('Failed to load item form options:', loadError);
        if (isCurrent) {
          setError(true);
        }
      } finally {
        if (isCurrent) {
          setLoading(false);
        }
      }
    }

    void loadOptions();

    return () => {
      isCurrent = false;
    };
  }, []);

  return { mediaTypeOptions, locationOptions, loading, error };
}
