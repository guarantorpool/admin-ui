import { api } from './client';
import type { Page } from './members';
import type { Schemas } from './types';

export type Contract = Schemas['ContractResponse'];
export type ContractChange = Schemas['ContractChangeResponse'];
export type ContractAmount = Schemas['ContractAmount'];

export const contractsKey = ['contracts'];
export const contractKey = (key: string) => ['contracts', 'one', key];

const at = (key: string) => `/contracts/${encodeURIComponent(key)}`;

/** Every contract and wallet address the GP API reads or checks payments against, grouped by purpose. */
export const listContracts = () => api.get<Schemas['ContractsResponse']>('/contracts');

export const getContract = (key: string) => api.get<Contract>(at(key));

/** Checks a new address as proposing it would, changing nothing; a refused one is an error saying why. */
export const checkContract = (key: string, address: string) => api.post<Schemas['ContractCheckResponse']>(`${at(key)}/check`, { address } satisfies Schemas['ContractCheckRequest']);

/** Proposes a new address; it takes effect once a different admin approves it. */
export const proposeContractChange = (key: string, address: string, reason: string) =>
  api.post<ContractChange>(`${at(key)}/changes`, { address, reason } satisfies Schemas['ContractChangeRequest']);

/** The history of address changes, newest first; one contract's with `key`. */
export const listContractChanges = (q: { page: number; size: number; key?: string }) => api.get<Page<ContractChange>>('/contracts/changes', { query: { ...q } });

/** Approves or rejects a change; only an admin who didn't propose it can. */
export const decideContractChange = (id: string, approval: 'approve' | 'reject', note?: string) =>
  api.patch<ContractChange>(`/contracts/changes/${encodeURIComponent(id)}/${approval}`, (note ? { note } : {}) satisfies Schemas['DecisionRequest']);
