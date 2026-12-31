import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { changeParameter, proposeChangeSet, type Parameter } from '@/api/parameters';
import { Banner } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { NOTE_HINT } from '@/components/ui/decision-dialog';
import { Field } from '@/components/ui/field';
import { FormDialog, selectClass, textareaClass } from '@/components/ui/form-dialog';
import { Input } from '@/components/ui/input';
import { checkMetricWeights, isYesNo, METRIC_WEIGHT_TOTAL, metricWeightTotal, pickerGroups, readValue, sameValue, settingName, settingText, settingValue, sumValues, valueHint, WEIGHT_GROUPS, type MetricWeightRow } from '@/lib/settings';
import { SettingName } from './SettingName';

// Changing one pool setting, and proposing several as one change set. The backend checks each value against its
// range; these forms only catch what isn't a number, an unchanged value, and weights that don't keep their total: the
// pillar weights total 1, and each pillar's metric weights 100.

// the backend's limit on a reason, and on the settings in one change set
const NOTE_MAX = 500;
const SET_MAX = 50;

/** After a change: the settings, their changes, and the pool figures that read them. */
function useRefresh() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: ['parameters'] });
    void qc.invalidateQueries({ queryKey: ['pool'] });
  };
}

function ReasonField({ id, value, onChange, hint }: { id: string; value: string; onChange: (v: string) => void; hint: string }) {
  return (
    <Field id={id} label="Reason (optional)" hint={`${NOTE_HINT} ${hint}`}>
      <textarea id={id} value={value} maxLength={NOTE_MAX} rows={2} onChange={(e) => onChange(e.target.value)} aria-describedby={`${id}-hint`} className={textareaClass} />
    </Field>
  );
}

/** Where a setting's new value goes: a number typed in, or Yes or No for a choice. */
function ValueInput({ id, settingKey, value, onChange, describedBy }: { id: string; settingKey: string | undefined; value: string; onChange: (v: string) => void; describedBy: string }) {
  if (isYesNo(settingKey))
    return (
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} aria-describedby={describedBy} className={selectClass}>
        <option value="">Choose</option>
        <option value="1">Yes</option>
        <option value="0">No</option>
      </select>
    );
  return <Input id={id} inputMode="decimal" autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} aria-describedby={describedBy} className="font-mono" />;
}

/** Changes one setting: at once if it applies at once, otherwise proposed for a second admin. */
export function ChangeDialog({ setting: p, onClose }: { setting: Parameter | null; onClose: () => void }) {
  const refresh = useRefresh();
  const [value, setValue] = React.useState('');
  const [reason, setReason] = React.useState('');
  React.useEffect(() => {
    setValue('');
    setReason('');
  }, [p]);
  const atOnce = p?.type === 'dynamic';
  const read = readValue(value, p?.key);

  return (
    <FormDialog
      open={!!p}
      title={p?.key ? `Change ${settingName(p.key)}` : 'Change a setting'}
      description={atOnce ? 'This setting applies at once, with no approval, when changed on its own.' : 'A second admin must approve this before it takes effect.'}
      rows={[
        { k: 'Setting', v: <SettingName settingKey={p?.key} /> },
        { k: 'Now', v: settingValue(p?.key, p?.value) }
      ]}
      confirm={atOnce ? 'Apply now' : 'Propose the change'}
      onClose={onClose}
      check={() => ('error' in read ? read.error : sameValue(read.value, p?.value) ? 'Enter a value that differs from the current one.' : '')}
      send={() => changeParameter(p!.key!, (read as { value: number }).value, reason.trim() || undefined)}
      saved={refresh}
      done={atOnce ? `${settingName(p?.key)} is changed.` : 'Change proposed. A second admin approves it.'}
    >
      {settingText(p) ? <p className="m-0 text-[13px] text-muted">{settingText(p)}</p> : null}
      <Field id="setting-value" label="New value" hint={valueHint(p?.key)}>
        <ValueInput id="setting-value" settingKey={p?.key} value={value} onChange={setValue} describedBy="setting-value-hint" />
      </Field>
      <ReasonField id="setting-reason" value={reason} onChange={setReason} hint={atOnce ? 'Kept in the history and the audit log.' : 'Shown to the admin who approves it.'} />
    </FormDialog>
  );
}

interface Line {
  /** each line's own id, so React keeps its inputs when one above is removed */
  id: number;
  key: string;
  value: string;
}

/**
 * Proposes several settings as one change set. Every value waits, those that apply at once too, until a second
 * admin approves the set; then they apply together. `start` is the settings it opens with.
 */
export function ChangeSetDialog({ open, start, settings, onClose }: { open: boolean; start: readonly string[]; settings: readonly Parameter[]; onClose: () => void }) {
  const refresh = useRefresh();
  const next = React.useRef(0);
  const line = (key = ''): Line => ({ id: next.current++, key, value: '' });
  const [lines, setLines] = React.useState<Line[]>([]);
  const [reason, setReason] = React.useState('');
  const loaded = settings.length > 0;
  React.useEffect(() => {
    if (!open || !loaded) return;
    // a setting with a change already waiting can't go in another proposal
    const free = start.filter((k) => !settings.find((s) => s.key === k)?.changePending);
    setLines(free.length ? free.map((k) => line(k)) : [line()]);
    setReason('');
    // a new set each time it opens, once the settings have loaded; `start` is read then
  }, [open, loaded]);

  const byKey = new Map(settings.map((s) => [s.key, s]));
  const groups = pickerGroups(settings);
  const edit = (id: number, change: Partial<Line>) => setLines((ls) => ls.map((l) => (l.id === id ? { ...l, ...change } : l)));

  // the weight groups in the set, each totalled with its weights not in the set at their current values
  const groupsIn = WEIGHT_GROUPS.filter((g) => lines.some((l) => g.keys.includes(l.key)));
  const groupTotal = (keys: readonly string[]) =>
    sumValues(
      keys.map((k) => {
        const typed = lines.find((l) => l.key === k);
        const read = typed ? readValue(typed.value, k) : null;
        return read && 'value' in read ? read.value : byKey.get(k)?.value ?? 0;
      })
    );

  const check = () => {
    const chosen = lines.filter((l) => l.key);
    if (!chosen.length) return 'Choose at least one setting.';
    if (chosen.length < lines.length) return 'Choose a setting on every line, or remove the empty line.';
    for (const [i, l] of chosen.entries()) {
      if (chosen.findIndex((o) => o.key === l.key) !== i) return `${settingName(l.key)} is in the set twice.`;
      const read = readValue(l.value, l.key);
      if ('error' in read) return `${settingName(l.key)}: ${read.error}`;
      if (sameValue(read.value, byKey.get(l.key)?.value)) return `${settingName(l.key)}: enter a value that differs from the current one.`;
    }
    for (const g of groupsIn) {
      if (groupTotal(g.keys) !== g.total) return `The ${g.label} must total ${g.total}, but would total ${groupTotal(g.keys)}.`;
    }
    return '';
  };

  return (
    <FormDialog
      open={open}
      title="Propose a change set"
      description="These values take effect together once a second admin approves them, those that apply at once too. The four pillar weights must add up to 1, and each pillar's metric weights to 100."
      confirm="Propose the set"
      onClose={onClose}
      check={check}
      send={() => proposeChangeSet(lines.map((l) => ({ key: l.key, value: (readValue(l.value, l.key) as { value: number }).value })), reason.trim() || undefined)}
      saved={refresh}
      done="Change set proposed. A second admin approves it."
    >
      {!loaded ? <p className="m-0 text-muted">Loading the settings…</p> : null}
      <ul aria-label="Settings in the set" hidden={!loaded} className="m-0 flex list-none flex-col gap-3 p-0">
        {lines.map((l, i) => {
          const now = byKey.get(l.key);
          return (
            <li key={l.id} className="flex flex-wrap items-end gap-2 border-t border-line pt-3 first:border-t-0 first:pt-0">
              <div className="flex min-w-[200px] flex-[2_1_200px] flex-col gap-1.5">
                <label htmlFor={`set-key-${l.id}`} className="text-sm font-medium text-ink">
                  Setting {i + 1}
                </label>
                <select id={`set-key-${l.id}`} value={l.key} onChange={(e) => edit(l.id, { key: e.target.value, ...(isYesNo(e.target.value) || isYesNo(l.key) ? { value: '' } : {}) })} className={`${selectClass} text-[13px]`}>
                  <option value="">Choose a setting</option>
                  {groups.map((g) => (
                    <optgroup key={g.title} label={g.title}>
                      {g.settings.map((s) => (
                        <option key={s.key} value={s.key} disabled={s.changePending && s.key !== l.key}>
                          {settingName(s.key)} · {s.key}
                          {s.changePending ? ' (a change is waiting)' : ''}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>
              <div className="flex min-w-[120px] flex-[1_1_120px] flex-col gap-1.5">
                <label htmlFor={`set-value-${l.id}`} className="text-sm font-medium text-ink">
                  {l.key ? `New value for ${settingName(l.key)}` : 'New value'}
                </label>
                <ValueInput id={`set-value-${l.id}`} settingKey={l.key} value={l.value} onChange={(value) => edit(l.id, { value })} describedBy={`set-now-${l.id}`} />
              </div>
              <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${l.key ? settingName(l.key) : `setting ${i + 1}`}`} disabled={lines.length === 1} onClick={() => setLines((ls) => ls.filter((o) => o.id !== l.id))}>
                <X />
              </Button>
              <p id={`set-now-${l.id}`} className="m-0 basis-full text-[13px] text-muted">
                {now ? `Now ${settingValue(now.key, now.value)}` : 'Choose a setting to see its value.'}
              </p>
            </li>
          );
        })}
      </ul>
      <div>
        <Button type="button" variant="outline" size="sm" disabled={lines.length >= SET_MAX} onClick={() => setLines((ls) => [...ls, line()])}>
          Add a setting
        </Button>
      </div>
      {groupsIn.map((g) => (
        <Banner key={g.label} tone={groupTotal(g.keys) === g.total ? 'ok' : 'warn'}>
          The {g.label} would total {groupTotal(g.keys)}.
        </Banner>
      ))}
      <ReasonField id="set-reason" value={reason} onChange={setReason} hint="Shown to the admin who approves it." />
    </FormDialog>
  );
}

/**
 * Changes a pillar's metric weights together: one form with every weight, a running total, and nothing sent unless
 * they total 100. The changed weights are proposed as one change set for a second admin.
 */
export function MetricWeightsDialog({ pillar, rows, onClose }: { pillar: string | null; rows: readonly MetricWeightRow<Parameter>[]; onClose: () => void }) {
  const refresh = useRefresh();
  // the weights as they were when the form opened, so a refresh while it's open can't change what counts as changed
  const [opened, setOpened] = React.useState<readonly MetricWeightRow<Parameter>[]>([]);
  const [typed, setTyped] = React.useState<Record<string, string>>({});
  const [reason, setReason] = React.useState('');
  const loaded = rows.length > 0;
  React.useEffect(() => {
    if (!pillar || !loaded) {
      setOpened([]);
      return;
    }
    setOpened(rows);
    setTyped(Object.fromEntries(rows.map((r) => [r.key, String(r.weight)])));
    setReason('');
    // filled with the weights in force each time it opens, or once they have loaded
  }, [pillar, loaded]);
  const total = metricWeightTotal(opened, typed);
  const checked = checkMetricWeights(opened, typed);
  // a change to one of them already waiting: no other can be proposed until it's decided
  const waiting = rows.some((r) => r.setting.changePending);

  return (
    <FormDialog
      open={!!pillar}
      title={`Change the ${pillar ?? ''} metric weights`}
      description={`Each weight is a whole number out of ${METRIC_WEIGHT_TOTAL}, and together they must total ${METRIC_WEIGHT_TOTAL}. A second admin must approve them before they take effect; then every Trust Score is recalculated.`}
      confirm="Propose the weights"
      onClose={onClose}
      check={() => (!opened.length ? 'The weights are still loading.' : waiting ? 'A change to these weights is already waiting for approval.' : 'error' in checked ? checked.error : '')}
      send={() => proposeChangeSet('changes' in checked ? checked.changes : [], reason.trim() || undefined)}
      saved={refresh}
      done="Weights proposed. A second admin approves them."
    >
      {!opened.length ? <p className="m-0 text-muted">Loading the weights…</p> : null}
      {waiting ? <Banner tone="warn">A change to these weights is waiting for approval, so another can't be proposed until it's decided.</Banner> : null}
      <ul aria-label={`${pillar ?? ''} metric weights`} className="m-0 flex list-none flex-col gap-2 p-0">
        {opened.map((r) => (
          <li key={r.key} className="flex items-center justify-between gap-3">
            <label htmlFor={`weight-${r.key}`} className="flex flex-col text-sm font-medium text-ink">
              {r.name}
              <span className="text-[13px] font-normal text-muted">Now {r.weight}</span>
            </label>
            <Input id={`weight-${r.key}`} inputMode="numeric" autoComplete="off" value={typed[r.key] ?? ''} onChange={(e) => setTyped((t) => ({ ...t, [r.key]: e.target.value }))} className="w-24 text-right font-mono" />
          </li>
        ))}
      </ul>
      <Banner tone={total === METRIC_WEIGHT_TOTAL ? 'ok' : 'warn'}>
        Total {total} of {METRIC_WEIGHT_TOTAL}.
      </Banner>
      <ReasonField id="weights-reason" value={reason} onChange={setReason} hint="Shown to the admin who approves it." />
    </FormDialog>
  );
}
