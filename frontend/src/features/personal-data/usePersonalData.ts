import { useQuery } from '@tanstack/react-query';
import { documentKeys } from '@/entities/document';
import { api } from '@/shared/api';

/** Asked only when the user turns the check on: the scan goes to another service and is not free. */
export function usePersonalData(id: number, enabled: boolean, revision?: number) {
  return useQuery({
    queryKey: documentKeys.personalData(id, revision),
    queryFn: () => api().personalData(id, revision),
    enabled,
    staleTime: 60_000,
    retry: false,
  });
}
