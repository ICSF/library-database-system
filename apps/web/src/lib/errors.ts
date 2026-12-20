import { TRPCClientError } from '@trpc/client';

export function getTRPCErrorMessage(err: unknown, fallback: string): string {
  return err instanceof TRPCClientError ? err.message : fallback;
}
