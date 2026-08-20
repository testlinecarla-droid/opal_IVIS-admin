import type { ApiJob, ApiJobProviderEvent } from '@/types/job.interface';

/**
 * A completed job that holds a provider booking but never queued an event at
 * all.
 *
 * Distinct from `isProviderFilingOutstanding`, which reports on an event that
 * exists and has not landed. Here there is no event to retry: the submit path
 * gave up before queueing, and the only cause left once a booking is present is
 * that the job's centre is not mapped to a provider branch (see
 * JobService.queueInspectionResult). Without this the screen shows nothing,
 * because "no event" is also what a legitimate walk-in looks like — so a centre
 * that was never mapped silently files nothing, indefinitely.
 */
export function isProviderFilingMissing(
  job: Pick<ApiJob, 'status' | 'appointment'> | null | undefined,
  event: ApiJobProviderEvent | null | undefined,
): boolean {
  if (!job || event) return false;
  // Before completion there is nothing to file yet, so silence is correct.
  if (job.status !== 'Completed') return false;
  return Boolean(job.appointment?.provider_booking_id?.trim());
}

/**
 * Whether the operator still needs to act on a result's delivery to the
 * appointment provider — i.e. whether to show the warning marker and the
 * manual "push now" button.
 *
 * Two independent statuses have to be read together, because they answer
 * different questions (see TajdeedDeliveryStatus / TajdeedEventStatus on the
 * backend):
 *
 *   • delivery_status — OURS: did the event reach the provider?
 *   • event_status    — THEIRS: did their worker actually apply it?
 *
 * `Accepted` means the provider returned 202 and owns the event now; there is
 * nothing left for us to push, so it must not be flagged. It is not the same
 * as `Processed`, which is their confirmation that it was applied — but the
 * gap between the two is the provider's to close, not the operator's, and
 * treating "Accepted" as outstanding made every successfully-delivered job sit
 * behind a warning triangle indefinitely.
 *
 * The exception is the case the enum docs call out: a row can be Accepted (or
 * even Processed) while the provider reports the event itself FAILED. Delivery
 * succeeded, application did not, and a new event is required — so that stays
 * actionable regardless of delivery_status.
 */
export function isProviderFilingOutstanding(
  event: ApiJobProviderEvent | null | undefined,
): boolean {
  // Null means nothing was ever queued — a walk-in, or a job the provider
  // holds no booking for. A normal state, not a failure.
  if (!event) return false;

  // Their worker rejected it. Delivery is irrelevant; this needs a new event.
  if (event.event_status?.toUpperCase() === 'FAILED') return true;

  // Delivered and off our hands.
  return !(
    event.delivery_status === 'Accepted' || event.delivery_status === 'Processed'
  );
}

/**
 * The explanatory half of the same decision — why the marker is showing.
 * Kept beside the predicate so the two cannot describe different situations.
 */
export function describeProviderFiling(event: ApiJobProviderEvent): string {
  if (event.event_status?.toUpperCase() === 'FAILED') {
    return event.last_error
      ? `The appointment provider rejected this result — ${event.last_error}`
      : 'The appointment provider rejected this result. Re-send to file it again.';
  }

  return event.last_error
    ? `Result not filed with the appointment provider — ${event.last_error}`
    : 'Result not yet sent to the appointment provider.';
}
