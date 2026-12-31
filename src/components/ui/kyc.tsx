import { Badge } from './badge';
import { Item, Items, Muted, SectionTitle, StatusPill } from './parts';
import { formatDateTime } from '@/lib/format';
import { contactNameNotChecked, verifiedByAdmin, type IdentityStage } from '@/lib/kyc';
import { kycStatus, stageName, stageSource, stageStatus } from '@/lib/labels';
import type { Schemas } from '@/api/types';

type Details = Schemas['MemberDetails'] | undefined;

/** A member's KYC in a list: the overall status, and that an admin verified it. */
export function KycCell({ details }: { details: Details }) {
  return (
    <span className="flex flex-col items-start gap-0.5">
      <StatusPill label={kycStatus(details?.kycStatus)} />
      {verifiedByAdmin(details?.kycStatus, details?.kycVerifiedByLipaAt) ? <span className="text-xs text-muted">By an admin</span> : null}
    </span>
  );
}

/** Where a stage's status came from and when, or that nothing has come yet. */
const cameFrom = (s: IdentityStage) => [s.source ? stageSource(s.source) : '', s.updatedAt ? `updated ${formatDateTime(s.updatedAt, { zone: true })}` : ''].filter(Boolean).join(' · ') || 'Nothing received yet';

/** The six Identity stages, one row each: its status, where that came from, when it last changed, and whether it's needed. */
export function IdentityStages({ stages, contactNameChecked }: { stages: readonly IdentityStage[] | null | undefined; contactNameChecked: boolean | null | undefined }) {
  return (
    <section aria-label="Identity stages" className="flex flex-col gap-2">
      <SectionTitle>Identity stages</SectionTitle>
      {stages?.length ? (
        <div className="overflow-hidden rounded-card border border-line bg-surface">
          <Items inset label="Identity stages">
            {stages.map((s) => (
              <Item
                key={s.stage}
                title={stageName(s.stage)}
                sub={
                  <span className="flex flex-col text-[13px]">
                    <span>{cameFrom(s)}</span>
                    {s.requiredForVerified ? <span>Needed for verified status</span> : null}
                  </span>
                }
                status={
                  <>
                    {contactNameNotChecked(s, contactNameChecked) ? <Badge tone="warn">Name not checked</Badge> : null}
                    <StatusPill label={stageStatus(s.status)} />
                  </>
                }
              />
            ))}
          </Items>
        </div>
      ) : (
        <Muted>No stages to show.</Muted>
      )}
    </section>
  );
}
