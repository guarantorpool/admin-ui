import { StatusPill } from './parts';
import { formatDateTime } from '@/lib/format';
import { kycPoints, verifiedByAdmin } from '@/lib/kyc';
import { kycStatus } from '@/lib/labels';
import type { Schemas } from '@/api/types';

type Details = Schemas['MemberDetails'] | undefined;

/** A member's KYC in a list: the status, then the points Lipa sent, or that an admin verified it. */
export function KycCell({ details }: { details: Details }) {
  return (
    <span className="flex flex-col items-start gap-0.5">
      <StatusPill label={kycStatus(details?.kycStatus)} />
      <span className="text-xs tabular-nums text-muted">{verifiedByAdmin(details?.kycStatus, details?.kycVerifiedByLipaAt) ? 'By an admin' : kycPoints(details?.kycPoints)}</span>
    </span>
  );
}

/** The points out of 100 that Lipa last sent, and when. */
export function LipaPoints({ points, at }: { points: number | null | undefined; at: string | null | undefined }) {
  const sent = points !== null && points !== undefined;
  return (
    <span className="flex flex-col gap-0.5">
      <span className="tabular-nums">{kycPoints(points)}</span>
      {sent && at ? <span className="text-[13px] text-muted">Last sent {formatDateTime(at, { zone: true })}</span> : null}
    </span>
  );
}
