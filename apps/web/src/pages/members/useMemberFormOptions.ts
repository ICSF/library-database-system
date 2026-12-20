import { trpc } from '../../lib/trpc';
import { useAsyncData } from '../../lib/useAsyncData';
import type { DropdownOption } from '../../lib/formOptions';

type MemberFormOptions = {
  memberTypes: DropdownOption[];
  departments: DropdownOption[];
};

let cachedOptions: MemberFormOptions | null = null;
let optionsRequest: Promise<MemberFormOptions> | null = null;

// Share options between forms and deduplicate simultaneous requests during
// navigation or when multiple member forms are mounted.
async function loadMemberFormOptions(): Promise<MemberFormOptions> {
  if (cachedOptions) {
    return cachedOptions;
  }

  if (!optionsRequest) {
    optionsRequest = trpc.memberFormOptions
      .query()
      .then((options) => {
        cachedOptions = options;
        return options;
      })
      .finally(() => {
        optionsRequest = null;
      });
  }

  return optionsRequest;
}

export function useMemberFormOptions() {
  const { data, loading, error } = useAsyncData(
    loadMemberFormOptions,
    [],
    'Failed to load member form options:',
  );

  return {
    memberTypeOptions: data?.memberTypes ?? [],
    departmentOptions: data?.departments ?? [],
    loading,
    error,
  };
}
