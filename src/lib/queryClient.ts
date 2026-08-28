import { QueryClient } from '@tanstack/react-query';

/**
 * Screens here are operational, not editorial: an appointment queue or a job
 * list that is thirty seconds out of date is actively misleading, because the
 * capture pipeline moves rows underneath the operator while they are looking
 * at another page.
 *
 * So both refresh triggers are set to 'always', which ignores staleTime rather
 * than respecting it:
 *
 *   refetchOnMount     — navigating back to a page re-reads it, instead of
 *                        replaying whatever was cached when you left.
 *   refetchOnWindowFocus — returning to the browser tab does the same.
 *
 * This removes the manual page refresh operators had been doing by hand. An
 * individual query that genuinely should not re-run this often overrides it
 * locally — see the job detail poller, which has its own interval.
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        refetchOnMount: 'always',
        refetchOnWindowFocus: 'always',
        retry: false,
      },
    },
  });
}
