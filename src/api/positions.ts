import { api } from './client';
import type { Schemas } from './types';

// The pool's investment positions (BlockCoop #203, #208): money invested in a bank fixed deposit, a fund or DeFi,
// recorded and never held. Movements and value updates wait for a second admin; only approved ones count.

export type Position = Schemas['PoolPositionResponse'];
export type PositionKind = NonNullable<Position['kind']>;
export type Liquidity = NonNullable<Position['liquidity']>;
export type PositionMovement = Schemas['PositionMovementResponse'];
export type MovementEnd = Schemas['PositionMovementEnd'];
export type ValueUpdate = Schemas['PositionValueResponse'];
export type PositionsPending = Schemas['PositionPendingResponse'];
export type Nav = Schemas['PoolNavResponse'];
export type RequiredReserve = Schemas['RequiredReserveResponse'];
export type LiquidityRequest = Schemas['PositionLiquidityRequest'];

/** One end of a movement: the pool Safe, or a position's ID. */
export const SAFE = 'safe';

export const positionsKey = ['pool', 'positions'];
export const navKey = ['pool', 'nav'];
export const pendingPositionsKey = ['pool', 'positions', 'pending'];

/** Every position with its figures, oldest first; `status` open or closed, or both when left out. */
export const listPositions = (status?: 'open' | 'closed') => api.get<Position[]>('/pool/positions', { query: { status } });

/** The movements and value updates waiting for a second admin. */
export const getPendingPositions = () => api.get<PositionsPending>('/pool/positions/pending');

/** NAV = the pool Safe's USDT + open positions − what the pool owes, with Liquid Funds, the reserve and the surplus. */
export const getNav = () => api.get<Nav>('/pool/nav');

export const createPosition = (p: Schemas['PoolPositionRequest']) => api.post<Position>('/pool/positions', p);

/** Sets how quickly a position's money can come back; every field empty clears it. */
export const setLiquidity = (id: string, l: LiquidityRequest) => api.patch<Position>(`/pool/positions/${encodeURIComponent(id)}/liquidity`, l);

/** Closes a position worth 0 with nothing waiting on it. */
export const closePosition = (id: string, note?: string) =>
  api.patch<Position>(`/pool/positions/${encodeURIComponent(id)}/close`, (note ? { note } : {}) satisfies Schemas['DecisionRequest']);

/** Enters a movement between the Safe and a position, or two positions, for a second admin to approve. */
export const enterPositionMovement = (m: Schemas['PositionMovementRequest']) => api.post<PositionMovement>('/pool/position-movements', m);

export const decidePositionMovement = (id: string, approval: 'approve' | 'reject', note?: string) =>
  api.patch<PositionMovement>(`/pool/position-movements/${encodeURIComponent(id)}/${approval}`, (note ? { note } : {}) satisfies Schemas['DecisionRequest']);

/** Enters what a position was worth at the end of a day, for a second admin to approve. */
export const enterValueUpdate = (positionId: string, v: Schemas['PositionValueRequest']) =>
  api.post<ValueUpdate>(`/pool/positions/${encodeURIComponent(positionId)}/value-updates`, v);

export const decideValueUpdate = (id: string, approval: 'approve' | 'reject', note?: string) =>
  api.patch<ValueUpdate>(`/pool/position-value-updates/${encodeURIComponent(id)}/${approval}`, (note ? { note } : {}) satisfies Schemas['DecisionRequest']);
