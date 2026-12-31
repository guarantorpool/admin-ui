import type { Schemas } from '@/api/types';

/**
 * Whether a GP admin verified the member, rather than their stages from Lipa: a verified status with no time it came
 * from Lipa.
 */
export const verifiedByAdmin = (status: string | null | undefined, verifiedByLipaAt: string | null | undefined) => status === 'verified' && !verifiedByLipaAt;

export type IdentityStage = NonNullable<Schemas['MemberDetails']['identityStages']>[number];

// each stage and the Trust Score metric that scores it
const STAGE_METRICS: Readonly<Record<string, string>> = {
  basic_information: 'basic_information',
  identity_verified: 'identity',
  contact_verified: 'contact',
  residence_verified: 'residence',
  tax_and_income_verified: 'tax_and_income',
  next_of_kin_verified: 'next_of_kin'
};

/** The member's stage a Trust Score metric scores, or undefined for a metric that isn't a stage. */
export const stageOfMetric = (metric: string | null | undefined, stages: readonly IdentityStage[] | null | undefined) => {
  const stage = metric ? STAGE_METRICS[metric] : undefined;
  return stage ? stages?.find((s) => s.stage === stage) : undefined;
};

/** Whether contact was completed by a code alone, so nobody checked that the phone or email is in the member's name. */
export const contactNameNotChecked = (stage: IdentityStage, checked: boolean | null | undefined) => stage.stage === 'contact' && stage.status === 'verified' && checked === false;
