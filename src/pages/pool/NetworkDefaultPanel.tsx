import * as React from 'react';
import { Link } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { errorMessage } from '@/api/errors';
import { getNetworkDefaultBands, proposeNetworkDefaultBands, type Parameter } from '@/api/parameters';
import { Banner } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { NOTE_HINT } from '@/components/ui/decision-dialog';
import { Field } from '@/components/ui/field';
import { textareaClass } from '@/components/ui/form-dialog';
import { Input } from '@/components/ui/input';
import { Item, Items, Muted, SectionTitle } from '@/components/ui/parts';
import { checkBands, MAX_BANDS, tierPoints, type DraftBand } from '@/lib/bands';
import { formatNumber } from '@/lib/format';
import { can } from '@/lib/permissions';
import { NETWORK_DEFAULT_LIMITS, NETWORK_DEFAULT_WEIGHT_TRUST, type ShownItem, type ShownPart } from '@/lib/settings';
import { useGrants } from '@/session/SessionProvider';

// Trust Score · Network default penalty (#268): the band table, edited as a draft with a live preview and proposed whole
// as one change set; the link weights (only Trust / Mutual Trust is set here, Connection and Referral come from the
// Relationship weights); and the three limits, each with its own Edit and approval.

const NOTE_MAX = 500;

const cellInput = 'h-9 w-full min-w-0 px-2 text-right font-mono tabular-nums';
const th = 'px-2 py-2 text-left text-[12px] font-semibold uppercase tracking-wide text-muted';
const td = 'px-2 py-1.5 align-middle font-mono tabular-nums';

/** The relationship weights part, where weight_connection and weight_referral are set. */
const RELATIONSHIP_WEIGHTS = '/pool/settings?group=maximum-guarantee&part=relationship-weights';

export function NetworkDefaultPanel({ part, renderItem }: { part: ShownPart<Parameter>; renderItem: (item: ShownItem<Parameter>) => React.ReactNode }) {
  const qc = useQueryClient();
  const canPropose = can(useGrants(), 'PARAMETERS.PROPOSE');
  const query = useQuery({ queryKey: ['parameters', 'network-default-bands'], queryFn: getNetworkDefaultBands });
  const next = React.useRef(0);
  const [draft, setDraft] = React.useState<DraftBand[] | null>(null);
  const [reason, setReason] = React.useState('');
  const [sending, setSending] = React.useState(false);
  const [sendError, setSendError] = React.useState('');

  const data = query.data;
  const current = data?.bands ?? [];
  const weights = data?.weights;
  const max = data?.maxPointsPerDefault;
  const item = (key: string) => part.items.find((i) => i.setting?.key === key);
  const trustItem = item(NETWORK_DEFAULT_WEIGHT_TRUST);
  const limits = NETWORK_DEFAULT_LIMITS.flatMap((k) => {
    const i = item(k);
    return i ? [i] : [];
  });

  const startEdit = () => {
    setDraft(current.map((b) => ({ id: next.current++, from: formatNumber(b.fromPercent).replace(/,/g, ''), to: formatNumber(b.toPercent).replace(/,/g, ''), points: formatNumber(b.points).replace(/,/g, '') })));
    setReason('');
    setSendError('');
  };
  const edit = (id: number, change: Partial<DraftBand>) => setDraft((d) => d && d.map((b) => (b.id === id ? { ...b, ...change } : b)));
  const add = () =>
    setDraft((d) => {
      if (!d) return d;
      // a new band starts where the highest one ends, so splitting the top of the table is one edit
      const ends = d.map((b) => Number(b.to)).filter((n) => Number.isFinite(n));
      const from = ends.length ? Math.max(...ends) : 0;
      return [...d, { id: next.current++, from: String(from >= 100 ? '' : from), to: from >= 100 ? '' : '100', points: '' }];
    });
  const remove = (id: number) => setDraft((d) => d && d.filter((b) => b.id !== id));

  const check = draft ? checkBands(draft, current) : null;

  const submit = async () => {
    if (!check?.bands) return;
    setSending(true);
    setSendError('');
    try {
      await proposeNetworkDefaultBands(check.bands, reason.trim() || undefined);
      toast.success('Band table proposed. A second admin approves it.');
      setDraft(null);
      await qc.invalidateQueries({ queryKey: ['parameters'] });
    } catch (err) {
      setSendError(errorMessage(err));
    } finally {
      setSending(false);
    }
  };

  const pending = !!data?.changePending;

  return (
    <div className="flex flex-col gap-3.5">
      <section aria-labelledby="nd-bands-title" className="flex flex-col gap-2.5 rounded-card border border-line bg-surface px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="nd-bands-title" className="m-0 text-base font-bold">
            Bands
          </h3>
          {canPropose && !draft && data && !pending ? (
            <Button size="sm" variant="outline" onClick={startEdit}>
              <Pencil /> Edit bands
            </Button>
          ) : null}
        </div>
        <Muted>Points taken = band points × link weight, at most {formatNumber(max)} per default. Each band runs over its from % and up to its to %, the upper edge included.</Muted>
        {pending ? (
          <Banner tone="warn">
            A new band table is waiting for approval, so another can't be proposed until it's decided. <Link to="/pool/settings?view=waiting">See what's waiting</Link>
          </Banner>
        ) : null}
        {query.isPending ? (
          <Muted>Loading the bands…</Muted>
        ) : query.isError ? (
          <Banner tone="bad">{errorMessage(query.error)}</Banner>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-sm" aria-label={draft ? 'Draft band table' : 'Band table'}>
              <thead>
                <tr className="border-b border-line">
                  <th scope="col" className={th}>
                    From % (over)
                  </th>
                  <th scope="col" className={th}>
                    To % (up to)
                  </th>
                  <th scope="col" className={th}>
                    Band points
                  </th>
                  <th scope="col" className={th}>
                    Trust / Mutual Trust
                  </th>
                  <th scope="col" className={th}>
                    Connection
                  </th>
                  <th scope="col" className={th}>
                    Referral
                  </th>
                  {draft ? (
                    <th scope="col" className={th}>
                      <span className="sr-only">Remove</span>
                    </th>
                  ) : null}
                </tr>
              </thead>
              <tbody>
                {draft
                  ? draft.map((b, i) => {
                      const problem = check?.rows[b.id];
                      const label = `band ${i + 1}`;
                      return (
                        <React.Fragment key={b.id}>
                          <tr className={problem ? '' : 'border-b border-line'}>
                            <td className={td}>
                              <Input aria-label={`From % of ${label}`} inputMode="decimal" autoComplete="off" value={b.from} onChange={(e) => edit(b.id, { from: e.target.value })} aria-invalid={!!problem} className={cellInput} />
                            </td>
                            <td className={td}>
                              <Input aria-label={`To % of ${label}`} inputMode="decimal" autoComplete="off" value={b.to} onChange={(e) => edit(b.id, { to: e.target.value })} aria-invalid={!!problem} className={cellInput} />
                            </td>
                            <td className={td}>
                              <Input aria-label={`Band points of ${label}`} inputMode="decimal" autoComplete="off" value={b.points} onChange={(e) => edit(b.id, { points: e.target.value })} aria-invalid={!!problem} className={cellInput} />
                            </td>
                            <td className={td}>{formatNumber(tierPoints(b.points, weights?.trust, max))}</td>
                            <td className={td}>{formatNumber(tierPoints(b.points, weights?.connection, max))}</td>
                            <td className={td}>{formatNumber(tierPoints(b.points, weights?.referral, max))}</td>
                            <td className={td}>
                              <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${label}`} disabled={draft.length === 1} onClick={() => remove(b.id)}>
                                <Trash2 />
                              </Button>
                            </td>
                          </tr>
                          {problem ? (
                            <tr className="border-b border-line">
                              <td colSpan={7} className="px-2 pb-2 text-[13px] text-bad-fg" role="alert">
                                Band {i + 1}: {problem}
                              </td>
                            </tr>
                          ) : null}
                        </React.Fragment>
                      );
                    })
                  : current.map((b) => (
                      <tr key={`${b.fromPercent}-${b.toPercent}`} className="border-b border-line last:border-b-0">
                        <td className={td}>{formatNumber(b.fromPercent)}</td>
                        <td className={td}>{formatNumber(b.toPercent)}</td>
                        <td className={td}>{formatNumber(b.points)}</td>
                        <td className={td}>{formatNumber(b.trustPoints)}</td>
                        <td className={td}>{formatNumber(b.connectionPoints)}</td>
                        <td className={td}>{formatNumber(b.referralPoints)}</td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>
        )}
        {draft ? (
          <>
            <div>
              <Button type="button" variant="outline" size="sm" disabled={draft.length >= MAX_BANDS} onClick={add}>
                <Plus /> Add band
              </Button>
            </div>
            {check?.table ? <Banner tone="warn">{check.table}</Banner> : null}
            <Field id="nd-reason" label="Reason (optional)" hint={`${NOTE_HINT} Shown to the admin who approves it.`}>
              <textarea id="nd-reason" value={reason} maxLength={NOTE_MAX} rows={2} onChange={(e) => setReason(e.target.value)} aria-describedby="nd-reason-hint" className={textareaClass} />
            </Field>
            {sendError ? <Banner tone="bad">{sendError}</Banner> : null}
            <div className="flex flex-wrap justify-end gap-2.5">
              <Button type="button" variant="outline" onClick={() => setDraft(null)} disabled={sending}>
                Cancel
              </Button>
              <Button type="button" onClick={() => void submit()} disabled={!check?.bands || sending}>
                {sending ? 'Submitting…' : 'Submit for approval'}
              </Button>
            </div>
            <Muted>The whole table goes as one change set; a second admin approves it. Penalties already taken keep their points.</Muted>
          </>
        ) : null}
      </section>

      <section aria-labelledby="nd-weights-title" className="flex flex-col gap-2 rounded-card border border-line bg-surface px-4 py-3">
        <SectionTitle>
          <span id="nd-weights-title">Link weights</span>
        </SectionTitle>
        <Items label="Link weights">
          {trustItem ? renderItem(trustItem) : null}
          <Item
            title="Connection"
            sub={
              <>
                <span className="font-mono text-[13px]">weight_connection</span> <span className="font-mono text-ink">{formatNumber(weights?.connection)}</span>, from <Link to={RELATIONSHIP_WEIGHTS}>Relationship weights</Link>
              </>
            }
          />
          <Item
            title="Referral"
            sub={
              <>
                <span className="font-mono text-[13px]">weight_referral</span> <span className="font-mono text-ink">{formatNumber(weights?.referral)}</span>, from <Link to={RELATIONSHIP_WEIGHTS}>Relationship weights</Link>
              </>
            }
          />
        </Items>
      </section>

      <section aria-labelledby="nd-limits-title" className="flex flex-col gap-2 rounded-card border border-line bg-surface px-4 py-3">
        <SectionTitle>
          <span id="nd-limits-title">Limits</span>
        </SectionTitle>
        <Items label="Limits">{limits.map((i) => renderItem(i))}</Items>
      </section>
    </div>
  );
}
