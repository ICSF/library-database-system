import { trpc } from '../../lib/trpc';
import { createCachedQuery } from '../../lib/cachedQuery';
import { useAsyncData } from '../../hooks/useAsyncData';
import type { DropdownOption } from '../../lib/formOptions';

type MemberFormOptions = {
  memberTypes: DropdownOption[];
  departments: DropdownOption[];
};

// Share options between forms and deduplicate simultaneous requests during
// navigation or when multiple member forms are mounted.
const loadMemberFormOptions = createCachedQuery<MemberFormOptions>(() =>
  trpc.memberFormOptions.query(),
);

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
