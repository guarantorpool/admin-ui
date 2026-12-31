import { api } from './client';
import type { Page } from './members';
import type { Schemas } from './types';

export type ServiceKey = Schemas['ServiceKeyResponse'];
export type CreatedServiceKey = Schemas['ServiceKeyCreatedResponse'];
export type Lender = Schemas['LenderResponse'];

/** What a key may do, as the backend knows them (ServiceKey.KNOWN_SCOPES). */
/**
 * quotes:read is Lipa's backend, reading a quote's subject before payment (backend#185); members:lookup finds one member
 * by exact phone, member number or email (backend#232); kyc:report sends which of a member's KYC items are complete
 * (backend#339).
 */
export const SCOPES = ['facts:write', 'facts:read', 'loans:write', 'quotes:read', 'members:lookup', 'kyc:report'] as const;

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

/**
 * Replaces a working key's scopes (backend#266). The secret does not change, and the next call with the key can do the
 * new things. A key that gains loans:write is linked to a lender as on create; one that loses it is unlinked.
 */
export const updateServiceKeyScopes = (id: string, body: Schemas['UpdateServiceKeyScopesRequest']) => api.patch<ServiceKey>(`/service-keys/${id}/scopes`, body);

export const revokeServiceKey = (id: string) => api.patch<ServiceKey>(`/service-keys/${id}/revoke`);
