/** A BNB Smart Chain address as typed: 0x and 40 hexadecimal characters. */
export const ADDRESS = /^0x[0-9a-fA-F]{40}$/;

/** An address cut to its ends for lists, as wallets show it: 0x91ab…7e0b. */
export const shortAddress = (a: string | null | undefined) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : '—');

/** The address's page on BscScan. */
export const bscScanUrl = (a: string) => `https://bscscan.com/address/${encodeURIComponent(a)}`;

export const sameAddress = (a: string | null | undefined, b: string | null | undefined) => !!a && !!b && a.toLowerCase() === b.toLowerCase();
