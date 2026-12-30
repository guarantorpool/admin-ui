import { render, screen } from '@testing-library/react';
import type { NetworkValueCause, NetworkValueSnapshot } from '@/api/members';
import { causeLines } from '@/lib/limitCauses';
import { LimitHistoryRow } from './LimitHistoryRow';

const ME = 'me';
const noma = { memberId: 'n', memberName: 'Noma' };
const gideon = { otherMemberId: 'g', otherMemberName: 'Gideon' };
const mine = { otherMemberId: ME, otherMemberName: 'Sample Member' };

const row = (r: NetworkValueSnapshot = {}): NetworkValueSnapshot => ({
  id: 1,
  maximumGuarantee: '963.22',
  previousMaximumGuarantee: '973.6',
  change: '-10.38',
  adjustedNetworkValue: '1479.51',
  previousAdjustedNetworkValue: '1479.51',
  correctionFactor: '0.651',
  previousCorrectionFactor: '0.658',
  poolShareChanged: true,
  calculatedAt: '2026-12-29T15:34:00Z',
  causes: [],
  ...r
});
const text = (causes: NetworkValueCause[], r: NetworkValueSnapshot = {}) =>
  causeLines(row({ ...r, causes }), ME).map((l) => (l.actions ? `${l.text}: ${l.actions.join('; ')}` : l.text));
const show = (r: NetworkValueSnapshot) => render(<ul><LimitHistoryRow row={r} memberId={ME} /></ul>);

describe('why a Maximum Guarantee changed', () => {
  it("names the other side of the member's own connections", () => {
    expect(text([{ type: 'CONNECTED', ...noma, ...mine }])).toEqual(['Connected with Noma']);
    expect(text([{ type: 'CONNECTED', memberId: ME, ...gideon }])).toEqual(['Connected with Gideon']);
    expect(text([{ type: 'CONNECTION_REMOVED', ...noma, ...mine }])).toEqual(['Noma removed the connection']);
    expect(text([{ type: 'CONNECTION_REMOVED', memberId: ME, ...gideon }])).toEqual(['Removed the connection with Gideon']);
  });

  it('puts what other members did down to the pool share, once each', () => {
    const connected: NetworkValueCause = { type: 'CONNECTED', ...noma, ...gideon };
    expect(text([connected, connected, { type: 'MEMBER_JOINED', memberId: 'e', memberName: 'Esther' }])).toEqual(['Pool share fell: Noma and Gideon connected; Esther joined']);
    expect(text([connected], { previousCorrectionFactor: '0.6' })).toEqual(['Pool share rose: Noma and Gideon connected']);
    expect(text([connected], { previousCorrectionFactor: undefined })).toEqual(['Pool share changed: Noma and Gideon connected']);
  });

  it("doesn't blame the pool share when the member's own network value moved too", () => {
    expect(text([{ type: 'ASSETS_CHANGED', ...noma }], { previousAdjustedNetworkValue: '1400' })).toEqual(["Noma's assets changed"]);
    expect(text([{ type: 'ASSETS_CHANGED', ...noma }])).toEqual(["Pool share fell: Noma's assets changed"]);
  });

  it("keeps what never counts in the member's own network value with the pool share", () => {
    const causes: NetworkValueCause[] = [{ type: 'ASSETS_CHANGED', memberId: ME }, { type: 'GUARANTEE_CHANGED', ...noma }];
    expect(text(causes, { previousAdjustedNetworkValue: '1400' })).toEqual(['Own assets changed', "Pool share fell: Noma's guarantee changed"]);
  });

  it('shows prices and settings as one plain line, the setting by its name', () => {
    expect(text([{ type: 'PRICE_CHANGED' }])).toEqual(['BLOCKS price or KES rate changed']);
    expect(text([{ type: 'SETTING_CHANGED', settingKey: 'anv_network_share' }])).toEqual(['Pool setting changed: Network share']);
    expect(text([{ type: 'SETTING_CHANGED', settingKey: 'contract_vesting_vault_v1' }])).toEqual(['Contract address changed: Vault V1']);
    expect(text([{ type: 'SETTING_CHANGED' }])).toEqual(['Pool setting changed']);
  });

  it('names the price that moved, or either when the API does not say', () => {
    expect(text([{ type: 'PRICE_CHANGED', priceMoved: 'BLOCKS_PRICE' }])).toEqual(['BLOCKS price changed']);
    expect(text([{ type: 'PRICE_CHANGED', priceMoved: 'KES_RATE' }])).toEqual(['KES rate changed']);
    expect(text([{ type: 'PRICE_CHANGED', priceMoved: 'BOTH' }])).toEqual(['BLOCKS price and KES rate changed']);
    expect(text([{ type: 'PRICE_CHANGED', priceMoved: null as unknown as undefined }])).toEqual(['BLOCKS price or KES rate changed']);
    expect(text([{ type: 'PRICE_CHANGED' }])).toEqual(['BLOCKS price or KES rate changed']);
  });

  it('says so when a cause or a name is missing, with no code or id', () => {
    expect(text([{ type: 'UNKNOWN' }])).toEqual(['Cause not recorded']);
    expect(text([])).toEqual(['Cause not recorded']);
    expect(text([{ type: 'BRAND_NEW' as 'UNKNOWN' }])).toEqual(['Cause not recorded']);
    expect(text([{ type: 'CONNECTED', memberId: ME, ...gideon }, { type: 'UNKNOWN' }])).toEqual(['Connected with Gideon', 'Another cause was not recorded']);
    expect(text([{ type: 'CONNECTED', memberId: 'BC-1', otherMemberId: ME }])).toEqual(['Connected with another member']);
    expect(text([{ type: 'CONNECTED', memberId: 'BC-1', otherMemberId: 'BC-2' }])).toEqual(['Pool share fell: another member connected with another member']);
  });
});

describe('a Maximum Guarantee history row', () => {
  it('shows the figure, the change, the time and both figures', () => {
    show(row({ causes: [{ type: 'CONNECTED', ...noma, ...gideon }] }));
    const li = screen.getByRole('listitem');
    expect(li).toHaveTextContent('963.22 USDT▼ Down by 10.3829 Dec 2026, 18:34 EAT');
    expect(li).toHaveTextContent('Correction Factor0.658 → 0.651');
    expect(li).toHaveTextContent('Adjusted Network Valueno change');
  });

  it('says up in words, and shows figures in full when rounding would hide the move', () => {
    show(row({ change: '0.21', previousCorrectionFactor: '0.65101', correctionFactor: '0.65102' }));
    expect(screen.getByText('Up by')).toBeInTheDocument();
    expect(screen.getByText('0.65101 → 0.65102')).toBeInTheDocument();
  });

  it('marks the first row, which has nothing before it', () => {
    show(row({ previousMaximumGuarantee: undefined, change: undefined, previousAdjustedNetworkValue: undefined, previousCorrectionFactor: undefined, causes: [{ type: 'UNKNOWN' }] }));
    const li = screen.getByRole('listitem');
    expect(li).toHaveTextContent('First figure');
    expect(li).toHaveTextContent('Adjusted Network Value1,479.51');
    expect(li).not.toHaveTextContent('→');
  });

  it('shows a row from an API that sends none of the new fields', () => {
    show({ id: 1, maximumGuarantee: '963.22', rawNetworkValue: '1600', correctionFactor: '0.651', calculatedAt: '2026-12-29T15:34:00Z' });
    const li = screen.getByRole('listitem');
    expect(li).toHaveTextContent('Raw Network Value1,600.00');
    expect(li).not.toHaveTextContent('Cause not recorded');
    expect(li).not.toHaveTextContent('First figure');
  });

  it("doesn't compare the USDT baseline with the BLOCKS figure before it", () => {
    const baseline = row({ reason: 'usdt-migration', previousMaximumGuarantee: '10000', change: '-9036.78', previousAdjustedNetworkValue: '15000', causes: [{ type: 'UNKNOWN' }] });
    show(baseline);
    const li = screen.getByRole('listitem');
    expect(li).toHaveTextContent('The USDT baseline');
    expect(li).not.toHaveTextContent(/Down by|→|not recorded/);
    expect(causeLines({ ...baseline, causes: undefined }, ME)).toEqual([{ text: 'The USDT baseline' }]);
  });

  it('folds a long list of actions, keeping every one', () => {
    show(row({ causes: ['Ann', 'Ben', 'Cat', 'Dan', 'Eve'].map((memberName) => ({ type: 'MEMBER_JOINED', memberId: memberName, memberName })) }));
    const li = screen.getAllByRole('listitem')[0];
    expect(li).toHaveTextContent('Pool share fell: Ann joined; Ben joined; Cat joined');
    expect(screen.getByText('and 2 more')).toBeInTheDocument();
    expect(li).toHaveTextContent('Dan joinedEve joined');
  });
});
