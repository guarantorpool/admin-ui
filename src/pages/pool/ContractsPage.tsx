import * as React from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { checkContract, contractKey, contractsKey, decideContractChange, getContract, listContractChanges, listContracts, proposeContractChange, type Contract, type ContractChange } from '@/api/contracts';
import { errorMessage } from '@/api/errors';
import { PageHeader } from '@/components/shell/AppShell';
import { Address } from '@/components/ui/address';
import { Badge, Banner } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DecisionDialog, NOTE_HINT, type Decision } from '@/components/ui/decision-dialog';
import { Field } from '@/components/ui/field';
import { textareaClass } from '@/components/ui/form-dialog';
import { Input } from '@/components/ui/input';
import { Pager, PAGE_SIZES } from '@/components/ui/pager';
import { Fields, Item, Items, Muted, SectionTitle, StatusPill } from '@/components/ui/parts';
import { Sheet } from '@/components/ui/sheet';
import { Tabs } from '@/components/ui/tabs';
import { ADDRESS, sameAddress, shortAddress } from '@/lib/address';
import { formatDateTime } from '@/lib/format';
import { changeStatus } from '@/lib/labels';
import { can } from '@/lib/permissions';
import { NoAccess } from '@/pages/Placeholders';
import { useGrants, useSession } from '@/session/SessionProvider';

// Every contract and wallet address the GP API reads or checks payments against, one item each, grouped by purpose. An
// item opens in the side panel, where one admin enters a new address with a reason and a different one approves it. The
// GP API checks each address, when it's proposed and again when it's approved, and says why it refuses one.

const VIEWS = ['current', 'waiting', 'history'] as const;
type View = (typeof VIEWS)[number];
// the backend's limit on a reason
const REASON_MAX = 500;
const linkClass = 'font-medium text-ink-strong underline underline-offset-4';

const isMine = (by: string | null | undefined, email: string | undefined) => !!by && by.toLowerCase() === email?.toLowerCase();

/** What an item with no address shows instead. */
const noAddress = (c: Contract) => (c.foundAutomatically ? 'Not looked up yet' : 'None set');

export function ContractsPage() {
  const grants = useGrants();
  if (!can(grants, 'CONTRACTS.READ')) return <NoAccess />;
  return <Contracts />;
}

function Contracts() {
  const navigate = useNavigate();
  const { key } = useParams();
  const [params] = useSearchParams();
  const view: View = VIEWS.find((v) => v === params.get('view')) ?? 'current';
  const search = view === 'current' ? '' : `?view=${view}`;
  const query = useQuery({ queryKey: [...contractsKey, 'list'], queryFn: listContracts });
  const groups = query.data?.groups ?? [];
  const waiting = groups.flatMap((g) => g.contracts ?? []).filter((c) => c.pending);
  const tabs = [
    { value: 'current', label: 'Current addresses' },
    { value: 'waiting', label: 'Waiting for approval', count: waiting.length },
    { value: 'history', label: 'History' }
  ];

  return (
    <>
      <PageHeader />
      <div className="flex flex-col gap-3.5">
        <Tabs label="Contracts" idPrefix="contracts" tabs={tabs} value={view} onChange={(v) => navigate(v === 'current' ? '/pool/contracts' : `/pool/contracts?view=${v}`)} />
        <div role="tabpanel" id={`contracts-panel-${view}`} aria-labelledby={`contracts-tab-${view}`} className="flex flex-col gap-3.5">
          {view === 'history' ? (
            <History />
          ) : query.isPending ? (
            <Muted>Loading the contracts…</Muted>
          ) : query.isError ? (
            <Banner tone="bad">{errorMessage(query.error)}</Banner>
          ) : view === 'waiting' ? (
            <section className="rounded-card border border-line bg-surface">
              {waiting.length ? (
                <Items label="Address changes waiting for approval" inset>
                  {waiting.map((c) => (
                    <ContractItem key={c.key} contract={c} search={search} />
                  ))}
                </Items>
              ) : (
                <p className="m-0 px-4 py-5 text-muted">No address changes are waiting.</p>
              )}
            </section>
          ) : (
            <>
              <Muted>The contracts and wallets the Guarantor Pool reads members' assets from and checks payments against, on BNB Smart Chain. Changing an address takes two admins: one enters it with a reason and a different one approves it.</Muted>
              {!groups.length ? <Muted>No contracts are listed.</Muted> : null}
              {groups.map((g) => (
                <section key={g.key} aria-label={g.name} className="min-w-0 rounded-card border border-line bg-surface">
                  <h2 className="m-0 border-b border-line px-3.5 pb-2.5 pt-3.5 text-base font-bold">{g.name}</h2>
                  <Items label={g.name} inset>
                    {(g.contracts ?? []).map((c) => (
                      <ContractItem key={c.key} contract={c} search={search} />
                    ))}
                  </Items>
                </section>
              ))}
            </>
          )}
        </div>
      </div>
      <Sheet open={!!key} onClose={() => navigate(`/pool/contracts${search}`)} title="Contracts">
        {key ? <ContractDetail key={key} contractId={key} /> : null}
      </Sheet>
    </>
  );
}

function ContractStatus({ contract: c }: { contract: Contract }) {
  if (c.pending) return <Badge tone="warn">Waiting for approval</Badge>;
  return c.foundAutomatically ? <Badge>Found automatically</Badge> : null;
}

/** One contract in the list: its name opens it in the side panel, and Edit opens it with the form. */
function ContractItem({ contract: c, search }: { contract: Contract; search: string }) {
  const canPropose = can(useGrants(), 'CONTRACTS.PROPOSE');
  const to = `/pool/contracts/${encodeURIComponent(c.key ?? '')}${search}`;
  return (
    <Item
      title={<Link to={to} className="text-ink-strong underline underline-offset-4">{c.name}</Link>}
      sub={
        <span className="flex flex-col gap-0.5">
          {c.description ? <span className="text-[13px]">{c.description}</span> : null}
          {c.address ? <Address address={c.address} name={c.name ?? 'contract'} /> : <span className="text-[13px]">{noAddress(c)}</span>}
          {c.pending ? (
            <span className="text-[13px]">
              Waiting: change to <span className="font-mono [overflow-wrap:anywhere]">{c.pending.newAddress}</span>
            </span>
          ) : null}
        </span>
      }
      status={<ContractStatus contract={c} />}
      actions={
        c.editable && canPropose && !c.pending ? (
          <Button asChild size="sm" variant="outline" className="no-underline">
            <Link to={to} state={{ edit: true }} aria-label={`Edit ${c.name}`}>
              Edit
            </Link>
          </Button>
        ) : undefined
      }
    />
  );
}

function ContractDetail({ contractId }: { contractId: string }) {
  const grants = useGrants();
  const canPropose = can(grants, 'CONTRACTS.PROPOSE');
  // opened by an item's Edit, the form is there already
  const startsEditing = (useLocation().state as { edit?: boolean } | null)?.edit === true;
  const [editing, setEditing] = React.useState(startsEditing);
  const query = useQuery({ queryKey: contractKey(contractId), queryFn: () => getContract(contractId) });
  const c = query.data;
  if (query.isPending) return <Muted>Loading the contract…</Muted>;
  if (query.isError) return <Banner tone="bad">{errorMessage(query.error)}</Banner>;
  if (!c) return null;
  const name = c.name ?? 'contract';
  // the pool wallet's changes are kept on its own page, not with the address changes
  const elsewhere = c.key === 'pool_wallet';
  const mayEdit = !!c.editable && canPropose && !c.pending;

  return (
    <>
      <section className="flex flex-col gap-3.5 rounded-card border border-line bg-surface px-5 pb-4 pt-5">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="m-0 text-lg font-bold">{name}</h2>
          <ContractStatus contract={c} />
          {mayEdit && !editing ? (
            <Button size="sm" variant="outline" className="ml-auto" onClick={() => setEditing(true)}>
              Edit
            </Button>
          ) : null}
        </div>
        {c.description ? <p className="m-0">{c.description}</p> : null}
        <Fields rows={[{ k: 'Current address', v: c.address ? <Address address={c.address} name={name} /> : noAddress(c) }]} />
        <Fields
          rows={[
            { k: 'Type', v: c.type === 'wallet' ? 'Wallet' : 'Contract' },
            ...(c.lastChangedAt || !elsewhere ? [{ k: 'Last changed', v: c.lastChangedAt ? formatDateTime(c.lastChangedAt, { zone: true }) : 'Never; it is the address set up at the start' }] : []),
            ...(c.lastChangedBy ? [{ k: 'Entered by', v: c.lastChangedBy }] : []),
            ...(c.lastApprovedBy ? [{ k: 'Approved by', v: c.lastApprovedBy }] : [])
          ]}
        />
        {elsewhere ? (
          <Muted>
            This wallet is changed on its own page, which also has its history.{' '}
            <Link to="/pool/wallets" className={linkClass}>
              Open Pool wallets
            </Link>
          </Muted>
        ) : !c.editable ? (
          <Muted>This address can't be changed here.</Muted>
        ) : null}
      </section>
      {c.pending ? <PendingChange contract={c} change={c.pending} /> : null}
      {mayEdit && editing ? <EditForm contract={c} onClose={() => setEditing(false)} /> : null}
      {elsewhere ? null : <ContractHistory contractId={contractId} />}
    </>
  );
}

/** The change waiting, with approving or rejecting it for an admin who didn't enter it. */
function PendingChange({ contract: c, change }: { contract: Contract; change: ContractChange }) {
  const qc = useQueryClient();
  const { session } = useSession();
  const canApprove = can(useGrants(), 'CONTRACTS.APPROVE');
  const [decision, setDecision] = React.useState<Decision | null>(null);
  const mine = isMine(change.proposedBy, session?.email);
  const name = c.name ?? 'contract';

  const decide = (approve: boolean) =>
    setDecision({
      title: approve ? `Approve the new ${name} address?` : `Reject the new ${name} address?`,
      description: approve
        ? 'It is used from now on. The GP API checks the new address again first, and refuses it if it no longer passes.'
        : 'The current address stays in use. A new address can be entered again.',
      warning: approve ? c.warning ?? undefined : undefined,
      confirm: approve ? 'Approve' : 'Reject',
      danger: !approve,
      rows: [
        { k: 'Current address', v: <Mono>{change.oldAddress ?? 'None set'}</Mono> },
        { k: 'New address', v: <Mono>{change.newAddress}</Mono> },
        { k: 'Reason', v: change.reason ?? '—' },
        { k: 'Entered by', v: `${change.proposedBy ?? '—'}, ${formatDateTime(change.proposedAt, { zone: true })}` }
      ],
      note: { label: 'Note (optional)', hint: `${NOTE_HINT} Kept with the change and in the audit log.` },
      run: async (note) => {
        await decideContractChange(change.id!, approve ? 'approve' : 'reject', note || undefined);
        // a new address changes members' backing and the pool's figures as well as this page
        await qc.invalidateQueries();
      },
      done: () => toast.success(approve ? `${name} now uses ${shortAddress(change.newAddress)}.` : `The new ${name} address is rejected.`)
    });

  return (
    <section aria-label="Waiting for approval" className="flex flex-col gap-3 rounded-card border border-line bg-surface p-4">
      <Banner tone="warn">
        Waiting for a second admin. Entered by {mine ? 'you' : change.proposedBy ?? 'an admin'}, {formatDateTime(change.proposedAt, { zone: true })}.
      </Banner>
      <Fields rows={[{ k: 'New address', v: change.newAddress ? <Address address={change.newAddress} name={`new ${name}`} /> : '—' }]} />
      <Fields rows={[{ k: 'Reason', v: <span className="whitespace-pre-wrap">{change.reason ?? '—'}</span> }]} />
      {c.warning ? <Banner tone="warn">{c.warning}</Banner> : null}
      {canApprove ? (
        <>
          {mine ? <Muted>You entered it, so a different admin approves or rejects it.</Muted> : null}
          <div className="flex flex-wrap justify-end gap-2.5">
            <Button variant="danger" disabled={mine} onClick={() => decide(false)}>
              Reject
            </Button>
            <Button disabled={mine} onClick={() => decide(true)}>
              Approve
            </Button>
          </div>
        </>
      ) : null}
      <DecisionDialog decision={decision} onClose={() => setDecision(null)} />
    </section>
  );
}

const Mono = ({ children }: { children: React.ReactNode }) => <span className="font-mono text-[13px] [overflow-wrap:anywhere]">{children}</span>;

/** Waits until typing pauses, so a pasted or finished address is checked once. */
function usePaused(value: string, ms = 400) {
  const [paused, setPaused] = React.useState(value);
  React.useEffect(() => {
    const t = setTimeout(() => setPaused(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return paused;
}

/** Enters a new address. It's checked as soon as it's complete, and again by the GP API when it's sent and approved. */
function EditForm({ contract: c, onClose }: { contract: Contract; onClose: () => void }) {
  const qc = useQueryClient();
  const [address, setAddress] = React.useState('');
  const [reason, setReason] = React.useState('');
  const [problem, setProblem] = React.useState('');
  const typed = address.trim();
  const paused = usePaused(typed);
  const isNew = ADDRESS.test(typed) && !sameAddress(typed, c.address);
  const check = useQuery({
    queryKey: [...contractsKey, 'check', c.key, paused],
    queryFn: () => checkContract(c.key!, paused),
    enabled: isNew && paused === typed,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false
  });
  const send = useMutation({
    mutationFn: () => proposeContractChange(c.key!, typed, reason.trim()),
    onSuccess: async () => {
      toast.success('Sent. A different admin approves or rejects the new address.');
      onClose();
      await Promise.all([qc.invalidateQueries({ queryKey: contractsKey }), qc.invalidateQueries({ queryKey: ['approvals'] })]);
    },
    onError: (err) => setProblem(errorMessage(err))
  });
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const stop = !ADDRESS.test(typed)
      ? 'Enter the full address: 0x followed by 40 characters, each 0–9 or a–f.'
      : !isNew
        ? 'This is the current address. Enter a different one.'
        : !reason.trim()
          ? 'Enter the reason for the change.'
          : '';
    setProblem(stop);
    if (!stop) send.mutate();
  };
  const checked = isNew && paused === typed;

  return (
    <form aria-label={`Change the ${c.name} address`} onSubmit={submit} noValidate className="flex flex-col gap-3.5 rounded-card border border-line bg-surface p-4">
      <SectionTitle>Change the address</SectionTitle>
      {c.warning ? <Banner tone="warn">{c.warning}</Banner> : null}
      <Field id="contract-address" label="New address" hint={c.type === 'wallet' ? 'A wallet address on BNB Smart Chain. Only its format is checked, so compare every character.' : 'A contract on BNB Smart Chain that works like the current one.'}>
        <Input
          id="contract-address"
          value={address}
          onChange={(e) => {
            setAddress(e.target.value);
            setProblem('');
          }}
          placeholder="0x…"
          autoComplete="off"
          spellCheck={false}
          aria-describedby="contract-address-hint"
          className="font-mono text-[13px]"
        />
      </Field>
      {/* a phone's field is too narrow for a whole address */}
      {ADDRESS.test(typed) ? <p className="m-0 font-mono text-[13px] [overflow-wrap:anywhere] sm:hidden">{typed}</p> : null}
      {problem ? null : checked && check.isFetching ? (
        <p role="status" className="m-0 text-[13px] text-muted">
          Checking the address…
        </p>
      ) : checked && check.isError ? (
        <Banner tone="bad">{errorMessage(check.error)}</Banner>
      ) : checked && check.data?.ok ? (
        <Banner tone="ok">✓ {check.data.message ?? 'The address passes the checks.'}</Banner>
      ) : null}
      <Field id="contract-reason" label="Reason" hint={`${NOTE_HINT} Shown to the admin who approves it, and kept in the audit log.`}>
        <textarea id="contract-reason" value={reason} maxLength={REASON_MAX} rows={2} required onChange={(e) => setReason(e.target.value)} aria-describedby="contract-reason-hint" className={textareaClass} />
      </Field>
      {problem ? <Banner tone="bad">{problem}</Banner> : null}
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" className="whitespace-normal" disabled={send.isPending}>
          {send.isPending ? 'Sending…' : "Send for second admin's approval"}
        </Button>
      </div>
    </form>
  );
}

/** One contract's address changes, newest first. */
function ContractHistory({ contractId }: { contractId: string }) {
  const q = { page: 1, size: 10, key: contractId };
  const query = useQuery({ queryKey: [...contractsKey, 'changes', q], queryFn: () => listContractChanges(q) });
  const total = query.data?.totalResults ?? 0;
  return (
    <section className="flex flex-col gap-2 rounded-card border border-line bg-surface p-4">
      <SectionTitle>History</SectionTitle>
      {query.isPending ? (
        <Muted>Loading the history…</Muted>
      ) : query.isError ? (
        <Banner tone="bad">{errorMessage(query.error)}</Banner>
      ) : !query.data?.results?.length ? (
        <Muted>The address has never been changed.</Muted>
      ) : (
        <>
          <Changes changes={query.data.results} />
          {total > q.size ? (
            <Link to="/pool/contracts?view=history" className={linkClass}>
              See every address change
            </Link>
          ) : null}
        </>
      )}
    </section>
  );
}

/** Every address change, newest first. */
function History() {
  const [page, setPage] = React.useState(1);
  const [size, setSize] = React.useState<number>(PAGE_SIZES[1]);
  const q = { page, size };
  const query = useQuery({ queryKey: [...contractsKey, 'changes', q], queryFn: () => listContractChanges(q), placeholderData: keepPreviousData });
  const total = query.data?.totalResults ?? 0;
  return (
    <section className="flex min-w-0 flex-col overflow-hidden rounded-card border border-line bg-surface" aria-busy={query.isFetching}>
      {query.isPending ? (
        <p className="m-0 px-4 py-5 text-muted">Loading…</p>
      ) : query.isError ? (
        <div className="p-3.5">
          <Banner tone="bad">{errorMessage(query.error)}</Banner>
        </div>
      ) : !query.data?.results?.length ? (
        <p className="m-0 px-4 py-5 text-muted">No address has been changed yet.</p>
      ) : (
        <Changes changes={query.data.results} named inset />
      )}
      {total > 0 ? (
        <Pager
          page={page}
          size={size}
          total={total}
          onPage={setPage}
          onSize={(s) => {
            setSize(s);
            setPage(1);
          }}
        />
      ) : null}
    </section>
  );
}

/** Address changes as history rows; `named` says which contract each is of. */
function Changes({ changes, named, inset }: { changes: readonly ContractChange[]; named?: boolean; inset?: boolean }) {
  const { session } = useSession();
  return (
    <Items label="Address changes" inset={inset}>
      {changes.map((c) => (
        <Item
          key={c.id}
          title={named ? <Link to={`/pool/contracts/${encodeURIComponent(c.key ?? '')}?view=history`} className="text-ink-strong underline underline-offset-4">{c.name}</Link> : formatDateTime(c.proposedAt, { zone: true })}
          sub={
            <span className="flex flex-col gap-0.5 text-[13px]">
              <span>
                From <Mono>{c.oldAddress ?? 'none set'}</Mono>
              </span>
              <span>
                To <Mono>{c.newAddress}</Mono>
              </span>
              <span>{c.reason}</span>
              <span>
                Entered by {isMine(c.proposedBy, session?.email) ? 'you' : c.proposedBy ?? '—'}, {formatDateTime(c.proposedAt)}
                {c.decidedBy ? `; ${c.status === 'rejected' ? 'rejected' : 'approved'} by ${c.decidedBy}, ${formatDateTime(c.decidedAt)}` : ''}
                {c.decisionNote ? `. Note: ${c.decisionNote}` : ''}
              </span>
            </span>
          }
          status={<StatusPill label={changeStatus(c.status)} />}
        />
      ))}
    </Items>
  );
}
