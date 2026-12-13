import { useMutation, useQueryClient } from '@tanstack/react-query';
import { documentKeys } from '@/entities/document';
import { api, type Details } from '@/shared/api';
import { Button } from '@/shared/ui';

/** Takes the next number from the journal. The server allocates it, so two clerks never get the same one. */
export function RegisterButton({ id, onRegistered }: { id: number; onRegistered?: (d: Details) => void }) {
  const queries = useQueryClient();
  const register = useMutation({
    mutationFn: () => api().register(id),
    onSuccess: (details) => {
      queries.setQueryData(documentKeys.one(id), details);
      queries.invalidateQueries({ queryKey: documentKeys.all });
      queries.invalidateQueries({ queryKey: documentKeys.registry });
      onRegistered?.(details);
    },
  });
  return (
    <Button
      variant="primary"
      busy={register.isPending}
      onClick={() => register.mutate()}
      title={register.error?.message}
    >
      Зарегистрировать
    </Button>
  );
}
