import type { Schemas } from '@/api/types';
import { stageStatus } from './labels';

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

/**
 * How a stage reads beside the score it got, or undefined for a metric that isn't a stage. The score is the last one
 * worked out and the stage is as it is now, so when they differ the score's own reading is shown.
 */
export function scoredStage(metric: string | null | undefined, score: number | null | undefined, stages: readonly IdentityStage[] | null | undefined): string | undefined {
  const name = metric ? STAGE_METRICS[metric] : undefined;
  if (!name) return undefined;
  const complete = name === 'basic_information' ? 'given' : 'verified';
  if (score) return stageStatus(complete).text;
  const now = stages?.find((s) => s.stage === name)?.status;
  return now === complete ? `${stageStatus(complete).text}, not counted yet` : stageStatus(now ?? 'not_given').text;
}

/**
 * Whether contact was completed by a code alone, so nobody checked that the phone or email is in the member's name:
 * Lipa said so, or it rests on the phone and email the Guarantor Pool holds as verified, whose name is never checked.
 */
export const contactNameNotChecked = (stage: IdentityStage, checked: boolean | null | undefined) =>
  stage.stage === 'contact' && stage.status === 'verified' && (checked === false || (stage.source === 'guarantor_pool' && !checked));
