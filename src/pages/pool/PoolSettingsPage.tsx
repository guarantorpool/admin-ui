import * as React from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { errorMessage } from '@/api/errors';
import { getParameter, listChanges, listParameters, type Parameter } from '@/api/parameters';
import { PageHeader } from '@/components/shell/AppShell';
import { Badge, Banner } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Fields, Item, Items, Muted, SectionTitle } from '@/components/ui/parts';
import { Rows, type Column } from '@/components/ui/rows';
import { Sheet } from '@/components/ui/sheet';
import { Tabs } from '@/components/ui/tabs';
import { formatDateTime, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { can } from '@/lib/permissions';
import { APPLIES_AT_ONCE, groupSettings, isYesNo, METRIC_WEIGHT_TOTAL, metricWeightPillar, metricWeightTotal, MONEY_WE_CAN_GUARANTEE, NEEDED_RULES, NETWORK_DEFAULT, NETWORK_DEFAULT_BANDS, PILLAR_WEIGHTS, settingHelp, settingName, settingText, settingValue, slug, TRUST_SCORE, valueWithUnit, type ShownGroup, type ShownItem, type ShownPart } from '@/lib/settings';
import { NoAccess } from '@/pages/Placeholders';
import { useGrants } from '@/session/SessionProvider';
import { ChangeHistory, ChangeItems, useWaiting, WaitingChanges } from './SettingChanges';
import { ChangeDialog, ChangeSetDialog, MetricWeightsDialog } from './SettingForms';
import { GuaranteeFormula } from './GuaranteeFormula';
import { NetworkDefaultPanel } from './NetworkDefaultPanel';
import { SettingKey, SettingName } from './SettingName';

// Screen 14. Every pool setting in its group, with its value and how it changes: most need a second admin, and
// a few apply at once. Trust Score and Maximum Guarantee open into their parts, and a part opens in the side panel
// with only its own settings, each changed on its own. One can be changed on its own, or several proposed as one change set that applies together;
// the four pillar weights must total 1, so they always change as a set, and each pillar's metric weights total 100, so
// they change together in one form. Then what's waiting, and the history.

const VIEWS = ['current', 'waiting', 'history'] as const;
type View = (typeof VIEWS)[number];
const DEFAULT_SIZE = 25;

/** How a setting changes, or that a change to it is waiting. */
function howItChanges(p: Parameter) {
  if (p.changePending) return <Badge tone="warn">Waiting for approval</Badge>;
  return <Badge>{p.type === 'dynamic' ? 'Applies at once' : 'Two admins'}</Badge>;
}

const COLUMNS: Column<Parameter>[] = [
  {
    header: 'Setting',
    cell: (p) => (
      <span className="flex flex-col gap-0.5">
        <SettingName settingKey={p.key} className="font-semibold" />
        <span className="text-[13px] font-normal text-muted">{settingText(p)}</span>
      </span>
    )
  },
  { header: 'Value', cell: (p) => <span className="font-mono">{settingValue(p.key, p.value)}</span>, figure: true },
  { header: 'Status', cell: howItChanges }
];

export function PoolSettingsPage() {
  const grants = useGrants();
  if (!can(grants, 'PARAMETERS.READ')) return <NoAccess />;
  return <PoolSettings />;
}

function PoolSettings() {
  const navigate = useNavigate();
  const { key } = useParams();
  const [params, setParams] = useSearchParams();
  const view: View = VIEWS.find((v) => v === params.get('view')) ?? 'current';
  const canPropose = can(useGrants(), 'PARAMETERS.PROPOSE');
  const settings = useQuery({ queryKey: ['parameters', 'list'], queryFn: listParameters });
  const all = settings.data ?? [];
  const { waiting } = useWaiting();
  // the settings a change set opens with, or null while it's closed
  const [setStart, setSetStart] = React.useState<readonly string[] | null>(null);
  const [changing, setChanging] = React.useState<Parameter | null>(null);
  // the pillar whose metric weights are being changed, or null
  const [weighing, setWeighing] = React.useState<string | null>(null);
  const groups = groupSettings(all);
  const pillarWeights = (pillar: string | null) => groups.find((g) => g.title === TRUST_SCORE)?.parts?.find((p) => p.title === pillar)?.weights ?? [];
  const weightRows = pillarWeights(weighing);
  // whether a change to any of a pillar's metric weights is waiting
  const weightsWaiting = (pillar: string) => pillarWeights(pillar).some((r) => r.setting.changePending);
  // the part open in the side panel, when no setting is
  const part = view === 'current' && !key ? shownPart(shownGroup(groups, params.get('group'), undefined), params.get('part')) : undefined;

  const update = (changes: Record<string, string | number | undefined>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (v === undefined || v === '' || (k === 'page' && v === 1) || (k === 'size' && v === DEFAULT_SIZE) || (k === 'view' && v === 'current')) next.delete(k);
      else next.set(k, String(v));
    }
    if (!('page' in changes)) next.delete('page');
    setParams(next, { replace: true });
  };

  // closing a setting opened by a link with no group keeps the setting's group in view
  const closingSearch = () => {
    const next = new URLSearchParams(params);
    const g = view === 'current' && !next.has('group') ? shownGroup(groups, null, key) : undefined;
    if (g) next.set('group', slug(g.title));
    return next.toString();
  };

  const closePart = () => {
    const next = new URLSearchParams(params);
    next.delete('part');
    setParams(next, { replace: true });
  };

  const tabs = [
    { value: 'current', label: 'Current settings' },
    { value: 'waiting', label: 'Waiting for approval', count: waiting.length },
    { value: 'history', label: 'History' }
  ];

  return (
    <>
      <PageHeader actions={canPropose && view === 'current' ? <Button onClick={() => setSetStart(PILLAR_WEIGHTS)}>Propose a change set</Button> : undefined} />
      <div className="flex flex-col gap-3.5">
        <Tabs label="Pool settings" idPrefix="settings" tabs={tabs} value={view} onChange={(v) => update({ view: v, status: undefined, key: undefined, size: undefined, part: undefined })} />
        <div role="tabpanel" id={`settings-panel-${view}`} aria-labelledby={`settings-tab-${view}`} className="flex flex-col gap-3.5">
          {settings.isError ? (
            <Banner tone="bad">{errorMessage(settings.error)}</Banner>
          ) : view === 'current' ? (
            <Current settings={all} loading={settings.isPending} />
          ) : view === 'waiting' ? (
            <WaitingChanges />
          ) : (
            <ChangeHistory settings={all} params={params} update={update} />
          )}
        </div>
      </div>

      <Sheet
        open={!!key || !!part}
        onClose={() => (key ? navigate({ pathname: '/pool/settings', search: closingSearch() }) : closePart())}
        title={key ? 'Pool setting' : part ? `${part.group} · ${part.title}` : 'Pool setting'}
        wide={!key && !!part?.wide}
      >
        {key ? (
          <SettingDetail settingKey={key} onChange={setChanging} onChangeSet={setSetStart} onChangeWeights={setWeighing} weightsWaiting={weightsWaiting} />
        ) : part ? (
          <PartPanel part={part} search={params.toString()} onChange={setChanging} onChangeSet={setSetStart} onChangeWeights={setWeighing} />
        ) : null}
      </Sheet>
      <ChangeDialog setting={changing} onClose={() => setChanging(null)} />
      <ChangeSetDialog open={!!setStart} start={setStart ?? []} settings={all} onClose={() => setSetStart(null)} />
      <MetricWeightsDialog pillar={weighing} rows={weightRows} onClose={() => setWeighing(null)} />
    </>
  );
}

function Current({ settings, loading }: { settings: Parameter[]; loading: boolean }) {
  const { key } = useParams();
  const [params] = useSearchParams();
  const groups = groupSettings(settings);
  const shown = shownGroup(groups, params.get('group'), key);
  // on narrow screens the groups are a row that scrolls sideways; keep the one shown in view
  const currentRef = React.useRef<HTMLAnchorElement | null>(null);
  React.useEffect(() => {
    currentRef.current?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [shown?.title]);
  if (loading) return <Muted>Loading…</Muted>;
  if (!shown) return null;
  const search = params.toString();
  const groupLink = (title: string) => {
    const next = new URLSearchParams(params);
    next.set('group', slug(title));
    next.delete('part');
    return `/pool/settings?${next.toString()}`;
  };
  return (
    <>
      <Muted>Most settings take two admins: one proposes a change and a different one approves it. Those under "Applies at once" change straight away when changed on their own. Trust Score and Maximum Guarantee open into parts; open a part or a setting to change it or see its history.</Muted>
      <div className="grid items-start gap-3.5 lg:grid-cols-[15rem_minmax(0,1fr)]">
        {/* the groups; a column beside the one shown on wide screens, a row across the top on narrow ones, `relative` so its screen-reader text scrolls inside it instead of widening the page */}
        <nav aria-label="Setting groups" className="relative flex min-w-0 gap-1 overflow-x-auto rounded-card border border-line bg-surface p-1.5 lg:flex-col lg:overflow-visible">
          {groups.map((g) => {
            const waitingIn = g.settings.filter((p) => p.changePending).length;
            const current = g.title === shown.title;
            return (
              <Link
                key={g.title}
                ref={current ? currentRef : undefined}
                to={groupLink(g.title)}
                replace
                aria-current={current ? 'true' : undefined}
                className={cn(
                  'flex min-h-9 shrink-0 items-center justify-between gap-2 whitespace-nowrap rounded-ctl px-2.5 no-underline lg:whitespace-normal',
                  current ? 'bg-selected font-semibold text-ink-strong' : 'text-ink hover:bg-page'
                )}
              >
                <span>{g.title}</span>
                <span className="flex items-center gap-1.5 text-[13px] tabular-nums text-muted">
                  {waitingIn ? (
                    <span title={`${waitingIn} waiting for approval`} className="rounded-full bg-warn-bg px-[7px] text-xs font-semibold leading-5 text-warn-fg">
                      {waitingIn}
                      <span className="sr-only"> waiting for approval</span>
                    </span>
                  ) : null}
                  <span>
                    {g.settings.length}
                    <span className="sr-only"> settings</span>
                  </span>
                </span>
              </Link>
            );
          })}
        </nav>
        {shown.parts ? (
          <PartList group={shown} params={params} />
        ) : (
          <SettingGroup title={shown.title} settings={shown.settings} search={search}>
            {shown.title === MONEY_WE_CAN_GUARANTEE ? <GuaranteeFormula settings={settings} search={search} /> : null}
          </SettingGroup>
        )}
      </div>
    </>
  );
}

/** The group shown: the one in the address ("trust-score"), else the open setting's, else the first. */
function shownGroup(groups: ShownGroup<Parameter>[], groupSlug: string | null, key: string | undefined): ShownGroup<Parameter> | undefined {
  return groups.find((g) => slug(g.title) === groupSlug) ?? groups.find((g) => g.settings.some((p) => p.key === key)) ?? groups[0];
}

/** The part named in the address, in the group shown. */
function shownPart(group: ShownGroup<Parameter> | undefined, partSlug: string | null): (ShownPart<Parameter> & { group: string }) | undefined {
  const part = partSlug ? group?.parts?.find((p) => slug(p.title) === partSlug) : undefined;
  return part && group ? { ...part, group: group.title } : undefined;
}

/** What a part holds, in a few words: "4 metrics, 1 setting". */
function partSummary(part: ShownPart<Parameter>) {
  const metrics = part.metrics?.length ?? 0;
  const settings = part.items.filter((i) => i.setting).length;
  const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
  return [metrics ? count(metrics, 'metric') : '', count(settings, 'setting')].filter(Boolean).join(', ');
}

/** A group's parts, one under another; each opens in the side panel. */
function PartList({ group, params }: { group: ShownGroup<Parameter>; params: URLSearchParams }) {
  const link = (title: string) => {
    const next = new URLSearchParams(params);
    next.set('group', slug(group.title));
    next.set('part', slug(title));
    return `/pool/settings?${next.toString()}`;
  };
  return (
    <section aria-label={group.title} className="min-w-0 rounded-card border border-line bg-surface">
      <h2 className="m-0 px-4 pb-1 pt-3.5 text-base font-bold">{group.title}</h2>
      <ul aria-label={`${group.title} parts`} className="m-0 list-none p-0">
        {group.parts!.map((p) => {
          const waitingIn = p.settings.filter((s) => s.changePending).length;
          return (
            <li key={p.title} className="border-t border-line">
              <Link to={link(p.title)} className="flex min-h-11 items-center justify-between gap-3 px-4 py-2 text-ink no-underline hover:bg-page">
                <span className="flex flex-col gap-0.5">
                  <span className="font-semibold">{p.title}</span>
                  <span className="text-[13px] text-muted">{partSummary(p)}</span>
                </span>
                {waitingIn ? <Badge tone="warn">{waitingIn} waiting for approval</Badge> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/**
 * One setting of a part: named by what it sets, its value with its unit, and one plain line of what it does (its
 * description when the portal has no line for it), with its own History and Edit.
 */
function PartItem({ item, search, onChange, onChangeSet }: { item: ShownItem<Parameter>; search: string; onChange: (p: Parameter) => void; onChangeSet: (keys: readonly string[]) => void }) {
  const canPropose = can(useGrants(), 'PARAMETERS.PROPOSE');
  const p = item.setting;
  const name = item.label ?? settingName(item.key);
  if (!p) return <Item title={name} sub={`Its setting is listed under "${APPLIES_AT_ONCE}".`} />;
  const weight = PILLAR_WEIGHTS.includes(p.key!);
  const help = settingHelp(p.key, p.value) ?? p.description;
  return (
    <Item
      title={name}
      sub={
        <span className="flex flex-col gap-0.5">
          <span className="font-mono text-ink">{valueWithUnit(p.key, p.value)}</span>
          {help ? <span className="text-[13px]">{help}</span> : null}
          <SettingKey settingKey={p.key} />
        </span>
      }
      status={howItChanges(p)}
      actions={
        <>
          <Link to={`/pool/settings/${encodeURIComponent(p.key!)}${search ? `?${search}` : ''}`} aria-label={`History of ${settingName(p.key)}`} className="text-[13px]">
            History
          </Link>
          {canPropose && !p.changePending ? (
            <Button size="sm" variant="outline" aria-label={`Edit ${settingName(p.key)}`} onClick={() => (weight ? onChangeSet(PILLAR_WEIGHTS) : onChange(p))}>
              Edit
            </Button>
          ) : null}
        </>
      }
    />
  );
}

/**
 * A pillar's metric weights at the top of its panel: each metric with its weight in force, and the total. Edit opens
 * one form for the whole pillar; while a change to any of them waits, none can be edited.
 */
function MetricWeightsTable({ part, onEdit }: { part: ShownPart<Parameter>; onEdit: (pillar: string) => void }) {
  const canPropose = can(useGrants(), 'PARAMETERS.PROPOSE');
  const rows = part.weights ?? [];
  if (!rows.length) return null;
  const waiting = rows.some((r) => r.setting.changePending);
  const total = metricWeightTotal(rows, Object.fromEntries(rows.map((r) => [r.key, String(r.weight)])));
  return (
    <section aria-label="Metric weights" className="flex flex-col gap-2 rounded-card border border-line bg-surface px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SectionTitle>Metric weights</SectionTitle>
        {waiting ? (
          <Badge tone="warn">Waiting for approval</Badge>
        ) : canPropose ? (
          <Button size="sm" variant="outline" aria-label={`Edit the ${part.title} metric weights`} onClick={() => onEdit(part.title)}>
            Edit
          </Button>
        ) : null}
      </div>
      <Muted>Each metric's weight within {part.title}, out of {METRIC_WEIGHT_TOTAL}. They must total {METRIC_WEIGHT_TOTAL}, so they change together and a second admin approves them.</Muted>
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-line text-left text-[12px] font-semibold uppercase tracking-wide text-muted">
            <th className="py-1.5 pr-2 font-semibold">Metric</th>
            <th className="py-1.5 text-right font-semibold">Weight</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-b border-line">
              <td className="py-1.5 pr-2">
                <Link to={`/pool/settings/${encodeURIComponent(r.key)}`}>{r.name}</Link>
              </td>
              <td className="py-1.5 text-right font-mono tabular-nums">{r.weight}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="font-semibold">
            <td className="py-1.5 pr-2">Total</td>
            <td className="py-1.5 text-right font-mono tabular-nums">{total}</td>
          </tr>
        </tfoot>
      </table>
    </section>
  );
}

/**
 * A pillar's metrics as a list, when the weights table can't be shown because a weight isn't held here: each with its
 * weight, linked to its setting, or pointing to Applies at once.
 */
function MetricList({ part }: { part: ShownPart<Parameter> }) {
  if (part.weights || !part.metrics?.length) return null;
  return (
    <section aria-label="Metrics" className="flex flex-col gap-2 rounded-card border border-line bg-surface px-4 py-3">
      <SectionTitle>Metrics</SectionTitle>
      <Items label={`${part.title} metrics`}>
        {part.metrics.map((metric) => (
          <Item
            key={metric.key}
            title={metric.setting ? <Link to={`/pool/settings/${encodeURIComponent(metric.key)}`}>{metric.name}</Link> : metric.name}
            sub={metric.atOnce ? `Its weight is listed under "${APPLIES_AT_ONCE}".` : `Weight ${metric.weight} of ${METRIC_WEIGHT_TOTAL}.`}
          />
        ))}
      </Items>
    </section>
  );
}

/** A part in the side panel: only its own settings, each with its own Edit; the network default penalty with its band table. */
function PartPanel({ part, search, onChange, onChangeSet, onChangeWeights }: { part: ShownPart<Parameter>; search: string; onChange: (p: Parameter) => void; onChangeSet: (keys: readonly string[]) => void; onChangeWeights: (pillar: string) => void }) {
  if (part.title === NETWORK_DEFAULT) {
    return <NetworkDefaultPanel part={part} renderItem={(item) => <PartItem key={item.key} item={item} search={search} onChange={onChange} onChangeSet={onChangeSet} />} />;
  }
  const weights = part.settings.some((p) => PILLAR_WEIGHTS.includes(p.key!));
  const needed = part.items.filter((i) => isYesNo(i.key));
  const others = part.items.filter((i) => !isYesNo(i.key));
  return (
    <div className="flex flex-col gap-3.5">
      <MetricWeightsTable part={part} onEdit={onChangeWeights} />
      <MetricList part={part} />
      {part.rules ? <Muted>{part.rules}</Muted> : null}
      {needed.length ? (
        <section aria-labelledby="part-needed-title" className="flex flex-col gap-2 rounded-card border border-line bg-surface px-4 py-3">
          <SectionTitle>
            <span id="part-needed-title">Needed for verified status</span>
          </SectionTitle>
          <Muted>A member shows as verified once every stage marked Yes is complete. {NEEDED_RULES}</Muted>
          <Items label="Needed for verified status">
            {needed.map((item) => (
              <PartItem key={item.key} item={item} search={search} onChange={onChange} onChangeSet={onChangeSet} />
            ))}
          </Items>
        </section>
      ) : null}
      {others.length ? (
        <section aria-labelledby="part-settings-title" className="flex flex-col gap-2 rounded-card border border-line bg-surface px-4 py-3">
          <SectionTitle>
            <span id="part-settings-title">Settings</span>
          </SectionTitle>
          {weights ? <Muted>The four pillar weights must total 1, so editing one opens all four as one change set.</Muted> : null}
          <Items label={`${part.title} settings`}>
            {others.map((item) => (
              <PartItem key={item.key} item={item} search={search} onChange={onChange} onChangeSet={onChangeSet} />
            ))}
          </Items>
        </section>
      ) : null}
    </div>
  );
}

/** One group's settings, all of them, with their descriptions, below what explains them; the page is as long as the group. */
function SettingGroup({ title, settings, search, children }: { title: string; settings: Parameter[]; search: string; children?: React.ReactNode }) {
  return (
    <section aria-label={title} className="min-w-0 rounded-card border border-line bg-surface">
      <h2 className="m-0 px-4 pb-1 pt-3.5 text-base font-bold">{title}</h2>
      {children}
      <Rows<Parameter>
        label={title}
        rows={settings}
        rowKey={(p) => p.key!}
        columns={COLUMNS}
        grid="grid-cols-[minmax(0,1fr)_5.5rem_10rem]"
        minWidth={480}
        linkFor={(p) => `/pool/settings/${encodeURIComponent(p.key!)}${search ? `?${search}` : ''}`}
        sub={(p) => `Value ${settingValue(p.key, p.value)}`}
      />
    </section>
  );
}

function SettingDetail({ settingKey, onChange, onChangeSet, onChangeWeights, weightsWaiting }: { settingKey: string; onChange: (p: Parameter) => void; onChangeSet: (keys: readonly string[]) => void; onChangeWeights: (pillar: string) => void; weightsWaiting: (pillar: string) => boolean }) {
  const canPropose = can(useGrants(), 'PARAMETERS.PROPOSE');
  const query = useQuery({ queryKey: ['parameters', 'one', settingKey], queryFn: () => getParameter(settingKey) });
  const historyQuery = { page: 1, size: 10, key: settingKey };
  const history = useQuery({ queryKey: ['parameters', 'changes', historyQuery], queryFn: () => listChanges(historyQuery) });
  const p = query.data;
  if (query.isPending) return <Muted>Loading the setting…</Muted>;
  if (query.isError) return <Banner tone="bad">{errorMessage(query.error)}</Banner>;
  if (!p) return null;
  const weight = PILLAR_WEIGHTS.includes(settingKey);
  // a metric's weight within its pillar: the pillar's weights total 100 and change together
  const pillar = metricWeightPillar(settingKey);
  // the band table's version: the bands change as a whole in their own panel (#268)
  const bands = settingKey === NETWORK_DEFAULT_BANDS;
  const total = history.data?.totalResults ?? 0;

  return (
    <>
      <section className="flex flex-col gap-3.5 rounded-card border border-line bg-surface px-5 pb-4 pt-5">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="m-0 flex flex-col gap-0.5 text-lg font-bold">
            <span>{settingName(p.key)}</span>
            <SettingKey settingKey={p.key} className="text-[13px]" />
          </h2>
          {howItChanges(p)}
        </div>
        {settingText(p) ? <p className="m-0">{settingText(p)}</p> : null}
        <Fields
          rows={[
            { k: 'Value', v: <span className="font-mono">{settingValue(p.key, p.value)}</span> },
            { k: 'How it changes', v: p.type === 'dynamic' ? 'At once, when changed on its own' : 'Proposed, then approved by a second admin' },
            { k: 'Last changed', v: p.lastUpdatedBy ? `${p.lastUpdatedBy}, ${formatDateTime(p.lastUpdatedAt, { zone: true })}` : `Set up, ${formatDateTime(p.lastUpdatedAt, { zone: true })}` },
            { k: 'Version', v: formatNumber(p.version) }
          ]}
        />
        {p.changePending ? (
          <Banner tone="warn">
            A change to this setting is waiting for approval, so another can't be proposed until it's decided. <Link to="/pool/settings?view=waiting">See what's waiting</Link>
          </Banner>
        ) : weight ? (
          <Muted>The four pillar weights must total 1, so they change together as one change set.</Muted>
        ) : pillar ? (
          <Muted>
            The {pillar} metric weights must total {METRIC_WEIGHT_TOTAL}, so they change together
            {weightsWaiting(pillar) ? ", and a change to one of them is waiting for approval" : ''}. See them all in <Link to={`/pool/settings?group=trust-score&part=${slug(pillar)}`}>Trust Score · {pillar}</Link>.
          </Muted>
        ) : bands ? (
          <Muted>
            The version of the network default band table. The bands change as a whole table in <Link to="/pool/settings?group=trust-score&part=network-default-penalty">Trust Score · Network default penalty</Link>.
          </Muted>
        ) : null}
        {canPropose && !p.changePending && !bands ? (
          <div className="flex flex-wrap justify-end gap-2.5">
            {weight ? (
              <Button onClick={() => onChangeSet(PILLAR_WEIGHTS)}>Change the four weights</Button>
            ) : pillar ? (
              weightsWaiting(pillar) ? null : <Button onClick={() => onChangeWeights(pillar)}>Change the {pillar} weights</Button>
            ) : (
              <>
                <Button variant="outline" onClick={() => onChangeSet([p.key!])}>
                  Add to a change set
                </Button>
                <Button onClick={() => onChange(p)}>Change this setting</Button>
              </>
            )}
          </div>
        ) : null}
      </section>

      <section className="flex flex-col gap-2 rounded-card border border-line bg-surface p-4">
        <SectionTitle>History of this setting</SectionTitle>
        {history.isPending ? (
          <Muted>Loading…</Muted>
        ) : history.isError ? (
          <Banner tone="bad">{errorMessage(history.error)}</Banner>
        ) : !history.data.results?.length ? (
          <Muted>It hasn't been changed since it was set up.</Muted>
        ) : (
          <>
            <ChangeItems changes={history.data.results} label="Changes to this setting" />
            {total > history.data.results.length ? (
              <Link to={`/pool/settings?view=history&key=${encodeURIComponent(settingKey)}`}>See all {formatNumber(total)} changes</Link>
            ) : null}
          </>
        )}
      </section>
    </>
  );
}
