import type { Schemas } from '@/api/types';
import { kycItemStatus } from './labels';

/**
 * Whether a GP admin verified the member, rather than their KYC items from Lipa: a verified status with no time it came
 * from Lipa.
 */
export const verifiedByAdmin = (status: string | null | undefined, verifiedByLipaAt: string | null | undefined) => status === 'verified' && !verifiedByLipaAt;

export type KycItem = NonNullable<Schemas['MemberDetails']['kycItems']>[number];

// each Trust Score metric that scores a KYC item, and the item
const ITEM_METRICS: Readonly<Record<string, string>> = {
  basic_information: 'basic_information',
  identity_verified: 'identity',
  contact_verified: 'contact',
  residence_verified: 'residence',
  tax_and_income_verified: 'tax_and_income',
  next_of_kin_verified: 'next_of_kin'
};

/**
 * How a KYC item reads beside the score it got, or undefined for a metric that isn't one. The score is the last one
 * worked out and the item is as it is now, so when they differ the score's own reading is shown.
 */
export function scoredKycItem(metric: string | null | undefined, score: number | null | undefined, items: readonly KycItem[] | null | undefined): string | undefined {
  const name = metric ? ITEM_METRICS[metric] : undefined;
  if (!name) return undefined;
  if (score) return kycItemStatus(true).text;
  const now = items?.find((i) => i.item === name)?.complete;
  return now ? `${kycItemStatus(true).text}, not counted yet` : kycItemStatus(false).text;
}
