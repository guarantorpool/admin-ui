import * as React from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { errorMessage } from '@/api/errors';
import { getNav, navKey } from '@/api/investments';
import type { Parameter } from '@/api/parameters';
import { Badge, Banner } from '@/components/ui/badge';
import { Lines } from '@/components/ui/card';
import { Muted, SectionTitle } from '@/components/ui/parts';
import { formatDateTime, formatUsdt } from '@/lib/format';
import { can } from '@/lib/permissions';
import { leftOutAssets, staleNotice, utilizationEntry, workedCapacity } from '@/lib/reserve';
import { SAFETY_FACTOR, settingValue } from '@/lib/settings';
import { useGrants } from '@/session/SessionProvider';

// The formula that limits new guarantees, G = (LF − C) × min(1 ÷ DR, SF): written as maths, then what each letter means,
// then worked out with the figures in force. A role that can't read the pool's figures still sees the formula.

const V = ({ children }: { children: string }) => <i className="whitespace-nowrap font-semibold">{children}</i>;

/** A step that breaks before min( rather than inside it on a narrow screen. */
const unbroken = (step: string) => step.replace(/min\(.*\)/, (min) => min.replace(/ /g, '\u00a0'));

/** Written as maths, with 1 over DR; it breaks before a × on a narrow screen, never inside a bracket. */
function Formula() {
  return (
    <p role="math" aria-label="G equals, LF minus C, times the smaller of 1 divided by DR, and SF" className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1.5 rounded-ctl bg-page px-3.5 py-3 text-lg text-ink-strong">
      <span className="whitespace-nowrap">
        <V>G</V> = (<V>LF</V> − <V>C</V>)
      </span>
      <span className="inline-flex items-center whitespace-nowrap">
        ×&nbsp;min
        <span aria-hidden="true" className="ml-0.5 text-[34px] font-light leading-none">(</span>
        <span className="mx-1 inline-flex flex-col items-center leading-tight">
          <span className="px-1.5">1</span>
          <span className="border-t border-current px-1.5">
            <V>DR</V>
          </span>
        </span>
        , <span className="ml-1.5"><V>SF</V></span>
        <span aria-hidden="true" className="text-[34px] font-light leading-none">)</span>
      </span>
    </p>
  );
}

function Where({ safetyFactor, search }: { safetyFactor: string; search: string }) {
  const terms: { term: React.ReactNode; means: React.ReactNode }[] = [
    { term: <V>G</V>, means: 'Money we can guarantee in total.' },
    { term: <V>LF</V>, means: 'Liquid Funds, the money ready to use.' },
    { term: <V>C</V>, means: 'Claims waiting to be paid.' },
    {
      term: <V>DR</V>,
      means: (
        <>
          Default rate, worked out from real loans. The <Link to={`/pool/settings/base_default_rate${search ? `?${search}` : ''}`} className="font-medium text-ink-strong underline underline-offset-4">Base Default Rate</Link> setting is the lowest rate the formula uses; real defaults can only raise it.
        </>
      )
    },
    { term: <V>SF</V>, means: `Safety factor, the maximum multiplier of the money we have. At 5, we never guarantee more than 5 times that money. It is ${safetyFactor} now.` },
    { term: 'min', means: 'Take the smaller of the two.' }
  ];
  return (
    <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5">
      {terms.map((t, i) => (
        <React.Fragment key={i}>
          <dt>{t.term}</dt>
          <dd className="m-0">{t.means}</dd>
        </React.Fragment>
      ))}
    </dl>
  );
}

/** The formula with the figures in force, one step per line, then what is already guaranteed and what is left. */
function LiveFigures() {
  const nav = useQuery({ queryKey: navKey, queryFn: getNav });
  const n = nav.data;
  if (nav.isError) return <Banner tone="bad">The live figures aren't available: {errorMessage(nav.error)}</Banner>;
  if (!n) return <Muted>Loading…</Muted>;
  const worked = workedCapacity(n);
  if ('missing' in worked) return <Banner tone="warn">{worked.missing}</Banner>;
  const notice = staleNotice(n);
  const use = utilizationEntry(n);
  const out = leftOutAssets(n.liquidFundsAssets);
  const u = n.utilization;
  return (
    <>
      {notice ? <Banner tone="warn">{notice}</Banner> : null}
      {out.length ? <Banner tone="warn">Liquid Funds leave out the Safe's {out.join(', ')}, as the value couldn't be read, so the pool may be able to guarantee more than this.</Banner> : null}
      <ol aria-label="Worked out" className="m-0 flex list-none flex-col gap-1.5 rounded-ctl bg-page px-3.5 py-3 tabular-nums">
        {worked.steps.map((s, i) => (
          <li key={i} className={`grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 ${i === worked.steps.length - 1 ? 'font-semibold text-ink-strong' : ''}`}>
            <span>
              <V>G</V> =
            </span>
            <span>{unbroken(s)}</span>
          </li>
        ))}
      </ol>
      {worked.note ? <Banner tone="bad">{worked.note}</Banner> : null}
      <Lines
        rows={[
          { k: 'Money we can guarantee', v: formatUsdt(u?.canGuarantee) },
          { k: 'Already guaranteed', v: formatUsdt(u?.outstandingGuarantees) },
          { k: 'Left for new guarantees', v: formatUsdt(u?.availableCapacity) },
          { k: 'Pool utilization', v: use.warning ? <span className="flex flex-wrap items-center gap-2">{use.value}<Badge tone="bad">{use.warning}</Badge></span> : use.value },
          { k: 'Pool Safe read', v: formatDateTime(n.liquidFundsReadAt, { zone: true }) }
        ]}
      />
    </>
  );
}

export function GuaranteeFormula({ settings, search }: { settings: readonly Parameter[]; search: string }) {
  // the live figures come with the Pool NAV, which a role that reads the settings may not be allowed to read
  const allowed = can(useGrants(), 'POOL.READ');
  const safetyFactor = settingValue(SAFETY_FACTOR, settings.find((s) => s.key === SAFETY_FACTOR)?.value);
  return (
    <div className="flex flex-col gap-3 border-b border-line px-4 pb-4 pt-1">
      <Muted>The most the pool guarantees at one time. New quotes are refused once nothing is left.</Muted>
      <Formula />
      <SectionTitle>Where</SectionTitle>
      <Where safetyFactor={safetyFactor} search={search} />
      <SectionTitle>With today's figures</SectionTitle>
      {allowed ? <LiveFigures /> : <Muted>The live figures aren't available to your role.</Muted>}
    </div>
  );
}
