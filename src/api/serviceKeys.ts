import { api } from './client';
import type { Page } from './members';
import type { Schemas } from './types';

export type ServiceKey = Schemas['ServiceKeyResponse'];
export type CreatedServiceKey = Schemas['ServiceKeyCreatedResponse'];
export type Lender = Schemas['LenderResponse'];

/** What a key may do, as the backend knows them (ServiceKey.KNOWN_SCOPES). */
/** quotes:read is Lipa's backend, reading a quote's subject before payment (backend#185). */
export const SCOPES = ['facts:write', 'facts:read', 'loans:write', 'quotes:read'] as const;

/**
 * A key with this scope belongs to one lender record (backend#256): it sends and reports on only that lender's loans,
 * whatever the key is named. Pick an existing lender, or a new one is made.
 */
export const LENDER_SCOPE = 'loans:write';

/** Newest first. A revoked key is left out unless `includeRevoked`. */
export const listServiceKeys = (q: { page: number; size: number; includeRevoked: boolean }) => api.get<Page<ServiceKey>>('/service-keys', { query: { ...q } });

/** The secret in `key` is shown this once and never again. */
export const createServiceKey = (body: Schemas['CreateServiceKeyRequest']) => api.post<CreatedServiceKey>('/service-keys', body);

/** The lenders a lender key can belong to, by name. */
export const listLenders = () => api.get<Lender[]>('/service-keys/lenders');

/** A new key with the same name, scopes and lender; the old one stops working at once. */
export const rotateServiceKey = (id: string) => api.post<CreatedServiceKey>(`/service-keys/${id}/rotate`);

export const revokeServiceKey = (id: string) => api.patch<ServiceKey>(`/service-keys/${id}/revoke`);
