import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { approvalCountKey } from '@/api/approvals';
import { createPosition, enterPositionMovement, enterValueUpdate, SAFE, setLiquidity, type LiquidityRequest, type Position } from '@/api/positions';
import { Banner } from '@/components/ui/badge';
import { NOTE_HINT } from '@/components/ui/decision-dialog';
import { Field } from '@/components/ui/field';
import { FormDialog, selectClass, textareaClass, useForm, type Rows } from '@/components/ui/form-dialog';
import { Input } from '@/components/ui/input';
import { dayInZone, formatUsdt } from '@/lib/format';
import { breachWarning, lastValued, liquidityLabel, plainAmount, POSITION_KINDS, positionKind } from '@/lib/positions';

// The entry forms of Pool → Investments. A movement or value update waits for a second admin; creating a position,
// setting its liquidity and closing it take effect at once (BlockCoop #203, #208).

// the backend's limits
const NAME_MAX = 120;
const TEXT_MAX = 200;
const NOTE_MAX = 500;
const NOTICE_MAX = 3650;

const positive = (v: string) => plainAmount(v);

/** Refreshes everything a positions change touches: the NAV, the positions, what waits, and the inbox count. */
export function usePositionsSaved() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: ['pool'] });
    void qc.invalidateQueries({ queryKey: approvalCountKey });
  };
}

interface LiquidityValues {
  liquidity: string;
  noticeDays: string;
  maturesOn: string;
}

const NO_LIQUIDITY: LiquidityValues = { liquidity: '', noticeDays: '', maturesOn: '' };

/** The liquidity as typed, as the request takes it, or a message. Empty clears it. */
export function readLiquidity(v: LiquidityValues): { value: LiquidityRequest } | { error: string } {
  if (!v.liquidity) return { value: {} };
  if (v.liquidity === 'instant') return { value: { liquidity: 'instant' } };
  if (v.liquidity === 'notice') {
    const days = Number(v.noticeDays);
    if (!/^\d+$/.test(v.noticeDays.trim()) || days < 1 || days > NOTICE_MAX) return { error: `Enter the notice in whole days, from 1 to ${NOTICE_MAX}.` };
    return { value: { liquidity: 'notice', noticeDays: days } };
  }
  if (!v.maturesOn) return { error: 'Enter the day it matures.' };
  return { value: { liquidity: 'maturity', maturesOn: v.maturesOn } };
}

function LiquidityFields({ id, v, set }: { id: string; v: LiquidityValues; set: (k: keyof LiquidityValues) => React.ChangeEventHandler<HTMLInputElement | HTMLSelectElement> }) {
  return (
    <>
      <Field id={`${id}-liquidity`} label="Liquidity (optional)" hint="How quickly its money can come back to the Safe.">
        <select id={`${id}-liquidity`} value={v.liquidity} onChange={set('liquidity')} aria-describedby={`${id}-liquidity-hint`} className={selectClass}>
          <option value="">Not set</option>
          <option value="instant">Instant</option>
          <option value="notice">On notice</option>
          <option value="maturity">At maturity</option>
        </select>
      </Field>
      {v.liquidity === 'notice' ? (
        <Field id={`${id}-notice`} label="Notice, in days">
          <Input id={`${id}-notice`} inputMode="numeric" value={v.noticeDays} onChange={set('noticeDays')} />
        </Field>
      ) : null}
      {v.liquidity === 'maturity' ? (
        <Field id={`${id}-matures`} label="Matures on">
          <Input id={`${id}-matures`} type="date" value={v.maturesOn} onChange={set('maturesOn')} />
        </Field>
      ) : null}
    </>
  );
}

export function NewPositionDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const saved = usePositionsSaved();
  const [f, set] = useForm(open, { name: '', kind: 'bank', institution: '', note: '', ...NO_LIQUIDITY });
  const liquidity = readLiquidity(f);
  return (
    <FormDialog
      open={open}
      title="New position"
      description="A record of money the pool invests, worth 0 until a movement into it is approved. Nothing moves here."
      confirm="Create the position"
      onClose={onClose}
      check={() => (!f.name.trim() ? 'Enter the position’s name.' : 'error' in liquidity ? liquidity.error : '')}
      send={() =>
        createPosition({
          name: f.name.trim(),
          kind: f.kind,
          ...(f.institution.trim() ? { institution: f.institution.trim() } : {}),
          ...(f.note.trim() ? { note: f.note.trim() } : {}),
          ...('value' in liquidity ? liquidity.value : {})
        })
      }
      saved={saved}
      done={(p) => `${p.name} created.`}
    >
      <Field id="position-name" label="Name" hint="For example, KCB fixed deposit.">
        <Input id="position-name" value={f.name} maxLength={NAME_MAX} onChange={set('name')} aria-describedby="position-name-hint" />
      </Field>
      <Field id="position-kind" label="Kind">
        <select id="position-kind" value={f.kind} onChange={set('kind')} className={selectClass}>
          {POSITION_KINDS.map((k) => (
            <option key={k} value={k}>
              {positionKind(k)}
            </option>
          ))}
        </select>
      </Field>
      <Field id="position-institution" label="Institution or address (optional)">
        <Input id="position-institution" value={f.institution} maxLength={TEXT_MAX} onChange={set('institution')} />
      </Field>
      <LiquidityFields id="position" v={f} set={set} />
      <Field id="position-note" label="Note (optional)" hint={NOTE_HINT}>
        <textarea id="position-note" value={f.note} maxLength={NOTE_MAX} rows={2} onChange={set('note')} aria-describedby="position-note-hint" className={textareaClass} />
      </Field>
    </FormDialog>
  );
}

export function LiquidityDialog({ position, onClose }: { position: Position | null; onClose: () => void }) {
  const saved = usePositionsSaved();
  const open = !!position;
  const [f, setF] = React.useState<LiquidityValues>(NO_LIQUIDITY);
  React.useEffect(() => {
    setF({ liquidity: position?.liquidity ?? '', noticeDays: position?.noticeDays ? String(position.noticeDays) : '', maturesOn: position?.maturesOn ?? '' });
  }, [position]);
  const set = (k: keyof LiquidityValues) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((v) => ({ ...v, [k]: e.target.value }));
  const liquidity = readLiquidity(f);
  return (
    <FormDialog
      open={open}
      title="Set liquidity"
      description="How quickly this position's money can come back to the Safe. It applies at once and is kept in the audit log."
      rows={[
        { k: 'Position', v: position?.name ?? '—' },
        { k: 'Now', v: position ? liquidityLabel(position) : '—' }
      ]}
      confirm="Save"
      onClose={onClose}
      check={() => ('error' in liquidity ? liquidity.error : '')}
      send={() => setLiquidity(position!.positionId!, 'value' in liquidity ? liquidity.value : {})}
      saved={saved}
      done={(p) => `${p.name}: liquidity ${liquidityLabel(p).toLowerCase()}.`}
    >
      <LiquidityFields id="set" v={f} set={set} />
    </FormDialog>
  );
}

export function ValueUpdateDialog({ position, onClose }: { position: Position | null; onClose: () => void }) {
  const saved = usePositionsSaved();
  const open = !!position;
  const [f, set] = useForm(open, { value: '', day: '', proof: '', note: '' });
  const today = dayInZone();
  const value = plainAmount(f.value, { zero: true });
  return (
    <FormDialog
      open={open}
      title="Enter a value update"
      description="What the position was worth at the end of a day. A second admin must approve it before it counts."
      rows={[
        { k: 'Position', v: position?.name ?? '—' },
        { k: 'Current value', v: formatUsdt(position?.currentValue, { full: true }) },
        { k: 'Last valued', v: position ? lastValued(position).text : '—' }
      ]}
      confirm="Enter the value update"
      onClose={onClose}
      check={() => (value === null ? 'Enter the value, 0 or more, as a plain number such as 1040.50.' : !f.day ? 'Enter the date.' : f.day > today ? "The date can't be in the future." : !f.proof.trim() ? 'Enter the proof, such as a statement reference.' : '')}
      send={() => enterValueUpdate(position!.positionId!, { value: value!, date: f.day, proof: f.proof.trim(), ...(f.note.trim() ? { note: f.note.trim() } : {}) })}
      saved={saved}
      done="Value update entered. A second admin approves it."
    >
      <Field id="value-amount" label="Value, in USDT">
        <Input id="value-amount" inputMode="decimal" value={f.value} onChange={set('value')} />
      </Field>
      <Field id="value-date" label="At the end of" hint="In Nairobi time. Not before the latest approved value update or movement.">
        <Input id="value-date" type="date" value={f.day} max={today} onChange={set('day')} aria-describedby="value-date-hint" />
      </Field>
      <Field id="value-proof" label="Proof" hint="A statement reference, or a transaction hash.">
        <Input id="value-proof" value={f.proof} maxLength={TEXT_MAX} onChange={set('proof')} aria-describedby="value-proof-hint" className="font-mono" />
      </Field>
      <Field id="value-note" label="Note (optional)" hint={NOTE_HINT}>
        <textarea id="value-note" value={f.note} maxLength={NOTE_MAX} rows={2} onChange={set('note')} aria-describedby="value-note-hint" className={textareaClass} />
      </Field>
    </FormDialog>
  );
}

export const SURPLUS_UNAVAILABLE = "Investable surplus unavailable; the reserve check isn't running.";

/** What the move dialog opens with: from the Safe, or out of a position chosen in its row. */
export interface MoveStart {
  from: string;
}

/**
 * A movement Safe → position, position → Safe, or between two positions. A move from the Safe above the investable
 * surplus is warned about as it's typed, never refused: the money may already have moved.
 */
export function MoveDialog({ start, positions, surplus, surplusFailed, onClose }: { start: MoveStart | null; positions: Position[]; surplus: string | undefined; /** the NAV couldn't be read, so there's no surplus to check against */ surplusFailed?: boolean; onClose: () => void }) {
  const saved = usePositionsSaved();
  const open = !!start;
  const openPositions = positions.filter((p) => p.status === 'open');
  const [f, setF] = React.useState({ from: SAFE, to: '', amount: '', day: '', reason: '', proof: '' });
  React.useEffect(() => {
    const from = start?.from ?? SAFE;
    setF({ from, to: from === SAFE ? (openPositions[0]?.positionId ?? '') : SAFE, amount: '', day: '', reason: '', proof: '' });
    // only when it opens, not as the positions refresh
  }, [start]);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF((v) => ({ ...v, [k]: e.target.value }));
  const today = dayInZone();
  const amount = positive(f.amount);
  const warning = breachWarning(f.from, f.to, f.amount.trim(), surplus);
  const source = openPositions.find((p) => p.positionId === f.from);
  const rows: Rows = [{ k: 'Investable surplus', v: surplusFailed ? 'Unavailable' : surplus === undefined ? '…' : formatUsdt(surplus, { full: true }) }, ...(source ? [{ k: `${source.name} is worth`, v: formatUsdt(source.currentValue, { full: true }) }] : [])];

  const ends = (
    <>
      <option value={SAFE}>Safe</option>
      {openPositions.map((p) => (
        <option key={p.positionId} value={p.positionId}>
          {p.name}
        </option>
      ))}
    </>
  );

  return (
    <FormDialog
      open={open}
      title="Move money"
      description="Records money moved between the pool Safe and a position, or between two positions. Nothing moves here, and it counts only once a second admin approves it."
      rows={rows}
      confirm="Enter the movement"
      onClose={onClose}
      check={() => {
        if (!f.from || !f.to) return 'Choose where it moved from and to.';
        if (f.from === f.to) return f.from === SAFE ? 'One end must be a position: the Safe to the Safe is not a movement.' : 'Choose two different positions.';
        if (!amount) return 'Enter the amount, more than 0, as a plain number such as 1500.25.';
        if (!f.day) return 'Enter the date it moved.';
        if (f.day > today) return "The date can't be in the future.";
        if (!f.reason.trim()) return 'Enter the reason for the movement.';
        if (!f.proof.trim()) return 'Enter the proof: a transaction hash or a bank reference.';
        return '';
      }}
      send={() => enterPositionMovement({ from: f.from, to: f.to, amount: amount!, date: f.day, reason: f.reason.trim(), proof: f.proof.trim() })}
      saved={saved}
      done={(m) => (m.reserveBreach ? 'Movement entered and flagged as a reserve breach. A second admin approves it.' : 'Movement entered. A second admin approves it.')}
    >
      <div className="grid gap-3.5 sm:grid-cols-2">
        <Field id="move-from" label="From">
          <select id="move-from" value={f.from} onChange={set('from')} className={selectClass}>
            {ends}
          </select>
        </Field>
        <Field id="move-to" label="To">
          <select id="move-to" value={f.to} onChange={set('to')} className={selectClass}>
            {!f.to ? <option value="">Choose…</option> : null}
            {ends}
          </select>
        </Field>
      </div>
      <Field id="move-amount" label="Amount, in USDT">
        <Input id="move-amount" inputMode="decimal" value={f.amount} onChange={set('amount')} />
      </Field>
      {warning ? <Banner tone="warn">{warning}</Banner> : null}
      {surplusFailed && f.from === SAFE ? <Banner tone="warn">{SURPLUS_UNAVAILABLE}</Banner> : null}
      <Field id="move-date" label="Moved on" hint="In Nairobi time. After the latest approved value update of each position it touches.">
        <Input id="move-date" type="date" value={f.day} max={today} onChange={set('day')} aria-describedby="move-date-hint" />
      </Field>
      <Field id="move-reason" label="Reason" hint={`${NOTE_HINT} Shown to the admin who approves it, and kept in the audit log.`}>
        <textarea id="move-reason" value={f.reason} maxLength={NOTE_MAX} rows={2} onChange={set('reason')} aria-describedby="move-reason-hint" className={textareaClass} />
      </Field>
      <Field id="move-proof" label="Proof" hint="The transaction hash or the bank reference. It isn't checked on-chain.">
        <Input id="move-proof" value={f.proof} maxLength={TEXT_MAX} onChange={set('proof')} aria-describedby="move-proof-hint" className="font-mono" />
      </Field>
    </FormDialog>
  );
}
