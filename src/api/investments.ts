import { api } from './client';
import type { Schemas } from './types';

// The Investments NAV and the Pool NAV (BlockCoop #238). The investment system manages each investment; the GP API
// keeps only their total value, recorded by one admin and approved or rejected by a different one in the approvals
// inbox. Pool NAV = Liquid Funds (every coin in the pool Safe, in USDT) + the latest approved Investments NAV − what the pool owes.

export type InvestmentsNav = Schemas['InvestmentsNavResponse'];
export type InvestmentsNavHistory = Schemas['InvestmentsNavHistoryResponse'];
export type Nav = Schemas['PoolNavResponse'];
export type RequiredReserve = Schemas['RequiredReserveResponse'];

export const navKey = ['pool', 'nav'];
export const investmentsNavKey = ['pool', 'investments-nav'];

/** Pool NAV, with Liquid Funds (every coin in the pool Safe) by asset, the Liquid Reserve and the investable surplus. */
export const getNav = () => api.get<Nav>('/pool/nav');

/** The current Investments NAV and every record, newest first. */
export const getInvestmentsNav = () => api.get<InvestmentsNavHistory>('/pool/investments-nav');

/** Records an Investments NAV for a second admin to approve. */
export const proposeInvestmentsNav = (n: Schemas['InvestmentsNavRequest']) => api.post<InvestmentsNav>('/pool/investments-nav', n);
