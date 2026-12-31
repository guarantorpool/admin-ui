import { formatNumber } from './format';

/**
 * Whether a GP admin verified the member, rather than the points Lipa sent: a verified status with no time it came
 * from Lipa. An admin's verification leaves Lipa's points as they are.
 */
export const verifiedByAdmin = (status: string | null | undefined, verifiedByLipaAt: string | null | undefined) => status === 'verified' && !verifiedByLipaAt;

/** The points Lipa last sent: "60 of 100", or "No points yet" when it has sent none. 0 is a number Lipa sent. */
export const kycPoints = (points: number | null | undefined) => (points === null || points === undefined ? 'No points yet' : `${formatNumber(points)} of 100`);
