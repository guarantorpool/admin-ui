import type { NetworkValueSnapshot } from "@/api/members";
import { formatDateTime, formatNumber, formatUsdt } from "@/lib/format";
import { causeLines, isUsdtBaseline, type CauseLine } from "@/lib/limitCauses";

/** How many of the pool share's actions show before the rest are folded away. */
const ACTIONS_SHOWN = 3;

type Figure = string | null | undefined;

/** Both figures at `dp` decimals, or in full when they'd read as equal though they differ. */
function beforeAfter(before: Figure, after: Figure, dp: number): string {
  if (after == null) return "—";
  if (before == null) return formatNumber(after, dp);
  if (Number(before) === Number(after)) return "no change";
  const [b, a] = [formatNumber(before, dp), formatNumber(after, dp)];
  return b === a
    ? `${formatNumber(before)} → ${formatNumber(after)}`
    : `${b} → ${a}`;
}

/** The change with its arrow, which a screen reader hears as "Up by" or "Down by". */
function Change({ row }: { row: NetworkValueSnapshot }) {
  // an API that doesn't send causes yet sends no change either, so nothing is said about it
  if (!row.causes || isUsdtBaseline(row)) return null;
  if (row.previousMaximumGuarantee == null)
    return <span className="text-[13px] text-muted">First figure</span>;
  const by = Number(row.change ?? NaN);
  if (!by) return null;
  const size = row.change!.replace(/^[+-]/, "");
  const rounded = formatNumber(size, 2);
  return (
    <span
      className={`whitespace-nowrap font-medium tabular-nums ${by > 0 ? "text-ok-fg" : "text-bad-fg"}`}
    >
      <span aria-hidden="true">{by > 0 ? "▲" : "▼"} </span>
      <span className="sr-only">{by > 0 ? "Up by " : "Down by "}</span>
      {Number(rounded.replace(/,/g, "")) ? rounded : formatNumber(size)}
    </span>
  );
}

function Cause({ line }: { line: CauseLine }) {
  const actions = line.actions ?? [];
  const rest = actions.slice(ACTIONS_SHOWN);
  return (
    <div className="[overflow-wrap:anywhere]">
      {line.text}
      {actions.length
        ? `: ${actions.slice(0, ACTIONS_SHOWN).join("; ")}`
        : null}
      {rest.length ? (
        <details>
          <summary className="cursor-pointer text-muted">
            and {rest.length} more
          </summary>
          <ul className="m-0 list-none p-0">
            {rest.map((a) => (
              <li key={a}>{a.charAt(0).toUpperCase() + a.slice(1)}</li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}

/** One Maximum Guarantee in the history: the figure, how far it moved, why, and what it was worked out from. */
export function LimitHistoryRow({
  row,
  memberId,
}: {
  row: NetworkValueSnapshot;
  memberId: string;
}) {
  const previous: NetworkValueSnapshot = isUsdtBaseline(row) ? {} : row;
  const figures = [
    {
      k: "Correction Factor",
      v: beforeAfter(previous.previousCorrectionFactor, row.correctionFactor, 3),
    },
    // a figure from before the Adjusted Network Value was worked out from the Raw Network Value alone
    row.adjustedNetworkValue != null
      ? {
          k: "Adjusted Network Value",
          v: beforeAfter(
            previous.previousAdjustedNetworkValue,
            row.adjustedNetworkValue,
            2,
          ),
        }
      : { k: "Raw Network Value", v: formatNumber(row.rawNetworkValue, 2) },
  ];
  return (
    <li className="flex flex-col gap-1 border-t border-line py-2.5 first:border-t-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <span className="flex flex-wrap items-baseline gap-x-3">
          <span className="font-semibold tabular-nums">
            {formatUsdt(row.maximumGuarantee)}
          </span>
          <Change row={row} />
        </span>
        <time dateTime={row.calculatedAt} className="text-[13px] text-muted">
          {formatDateTime(row.calculatedAt, { zone: true })}
        </time>
      </div>
      {causeLines(row, memberId).map((line) => (
        <Cause key={line.text} line={line} />
      ))}
      <dl className="m-0 flex flex-col gap-0.5 text-[13px] text-muted">
        {figures.map((f) => (
          // the figures go under their name when they don't fit beside it
          <div key={f.k} className="flex flex-wrap gap-x-3">
            <dt className="w-[152px]">{f.k}</dt>
            <dd className="m-0 min-w-0 tabular-nums [overflow-wrap:anywhere]">{f.v}</dd>
          </div>
        ))}
      </dl>
    </li>
  );
}
