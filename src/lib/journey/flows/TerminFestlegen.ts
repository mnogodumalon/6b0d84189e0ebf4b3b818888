/**
 * useTerminFestlegenFlow — the plumbing of the flow « Termin festlegen », generated from the plan.
 *
 * Changes `treffen`: the record to change is picked (`flow.pick('treffen')`), the form is prefilled with its values; asks `festgelegter_termin`; sets `status` itself.
 * The hook OWNS: the form(s) with exactly these fields and the plan's required
 * ingredients, one record search per picked field (columns and filter from
 * the plan), and the submit plan with its fixed and derived values. A page
 * that only calls `flow.submit.run()` cannot write a field the plan does not
 * know — there is no way to spell it.
 *
 * YOU decide what a person notices, through the options:
 *   steps     which wizard step asks which field (default: one step per pick,
 *             then one for the typed fields, then "Prüfen" = step 3)
 *   items     how a search hit is displayed per pick (title, subtitle, status …)
 *   initial   prefills for typed fields
 *   messages  the sentence for an empty required field, per field
 *
 *   const flow = useTerminFestlegenFlow({
 *     steps: { treffen: 1, festgelegter_termin: 2 },
 *     items: { festgelegter_termin: r => ({ id: r.id, title: fieldText(r, 'anmerkung') }) },
 *   });
 *   <IntentWizardShell forms={flow.forms} draftKey={flow.draftKey} …>
 *     <EntitySelectStep {...flow.picks.festgelegter_termin.select} {...flow.pick('festgelegter_termin')} />
 *     // the record this flow changes: <EntitySelectStep {...flow.picks.treffen.select} {...flow.pick('treffen')} />
 *     <StepNav onNext={() => flow.validateStep(n)} />
 *     {!flow.submit.done && <SummaryStep forms={flow.formList} submit={flow.submit} />}
 *     {flow.submit.result && <SuccessStep result={flow.submit.result} forms={flow.formList} submit={flow.submit} undo={flow.undo} />}
 *   </IntentWizardShell>
 */
import { useEffect, useRef, useState } from 'react';
import { readJourneyExtra, writeJourneyExtra } from '@/lib/journey/draft';
import { DOOR_PARENTS, nounOne } from '@/config/plan';
import { syncDoorsAfterWrite } from '@/lib/publicDoors';
import {
  useStepForm, useJourneySubmit, useRecordSearch,
  fieldText, fieldLookup, fieldLookups, fieldNumber, fieldDate, fieldRef,
  todayIso, nowIso, isEmptyValue, policyFixedValue, withPickPolicy, usePolicyVersion, refFilter, combineFilters,  type StepForm, type JourneyRecord, type RefContext, type SelectItemLike, type FormValues, type PlanStep, type SummaryItem,} from '@/lib/journey';
import { servicePort } from '@/services/journeyPort';
import { readOnly } from '@/lib/journey/port';
import { requestWizardStep } from '@/lib/journey/useStepForm';
import { reportReadFailure } from '@/lib/journey/readFailures';
import { pickHint, whereSentence, type PickWhere } from '@/lib/journey/policy';
import { labelOf, optionsOf, type EntityKey } from '@/lib/journey/rules';
import { entityLabel } from '@/lib/journey/rules';

export type TerminFestlegenFieldKey = 'festgelegter_termin' | 'treffen';

export interface TerminFestlegenForms {
  treffen: StepForm<'treffen'>;
}

// Alias so the option generics stay readable.
type Key = TerminFestlegenFieldKey;

export interface TerminFestlegenFlowOptions {
  /** field → wizard step that asks it; drives „Ändern“ links and answer chips. */
  steps?: Partial<Record<Key, number>>;
  initial?: Partial<Record<Key, unknown>>;
  messages?: Partial<Record<Key, string>>;
  /** How a search hit reads — the card's title/subtitle/status per pick. */
  items?: {
    festgelegter_termin?: (record: JourneyRecord, ctx: RefContext) => SelectItemLike;
    treffen?: (record: JourneyRecord, ctx: RefContext) => SelectItemLike;
  };
  /** A page-side narrowing per pick, on top of the plan's filter (J-3): the
   *  questions of the picked event, the open ones — `r => fieldRef(r, 'veranstaltung') === eventId`. */
  where?: {
    festgelegter_termin?: (record: JourneyRecord) => boolean;
    treffen?: (record: JourneyRecord) => boolean;
  };
}

const DEFAULT_STEPS: Record<string, number> = {"festgelegter_termin": 2, "treffen": 1};
/** The door a page of this flow reads through — one stable object, no write on it. */
const flowReadPort = readOnly(servicePort);

export const TERMINFESTLEGEN_REVIEW_STEP = 3;
// a label of the plan in the page's language
function labelIn(m: Record<string, string>): string {
  const l = (typeof document !== 'undefined' ? document.documentElement.lang : '') || 'de';
  return m[l.slice(0, 2)] ?? m.de ?? Object.values(m)[0] ?? '';
}
// the counter-action (plan: undo) — what puts the changed record back
const UNDO_SETS: Record<string, unknown> = {"festgelegter_termin": "", "status": "offen"};

function fromPick<T>(pick: { recordOf(id: string): JourneyRecord | undefined }, form: StepForm, field: string, read: (r: JourneyRecord) => T): T | undefined {
  const id = form.get(field);
  const rec = typeof id === 'string' && id ? pick.recordOf(id) : undefined;
  return rec ? read(rec) : undefined;
}
// local calendar day — the ISO-string of a Date is UTC and flips the date in the evening (J-7)
function isoDaysFromToday(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Returns T, not Partial<T>: a Record's index signature is already "maybe
// absent", and Partial<Record<string, string>> does not assign to the
// Record<string, string> useStepForm wants (tsc, live 23.09.2026 — eight
// errors, one per hook, caught only in the sandbox build).
function only<T extends Record<string, unknown>>(obj: T | undefined, keys: string[]): T | undefined {
  if (!obj) return undefined;
  const out: Record<string, unknown> = {};
  for (const k of keys) if (k in obj) out[k] = obj[k];
  return out as T;
}

function hasValues(form: StepForm): boolean {
  return form.keys.some(k => !isEmptyValue(form.values[k]));
}
// The picked record as `?record=<id>` in the address — a reload or a shared
// address opens the flow on the same record (J-8). replaceState: no navigation.
function mirrorRecordParam(id: string | null): void {
  try {
    const [base, query = ''] = window.location.hash.split('?');
    const q = new URLSearchParams(query);
    if (id) q.set('record', id); else q.delete('record');
    const qs = q.toString();
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}${base}${qs ? `?${qs}` : ''}`);
  } catch {
    /* ignore */
  }
}

export function useTerminFestlegenFlow(options: TerminFestlegenFlowOptions = {}) {
  const steps = { ...DEFAULT_STEPS, ...(options.steps ?? {}) } as Record<string, number>;
  const [treffenTargetId, setTreffenTargetId] = useState<string | null>(null);
  const treffen = useStepForm('treffen', {
    fields: ["festgelegter_termin"],
    steps: only(steps, ["festgelegter_termin"]) as Record<string, number>,
    initial: only(options.initial as FormValues | undefined, ["festgelegter_termin"]),
    messages: only(options.messages as Record<string, string> | undefined, ["festgelegter_termin"]),
  });
  const forms: TerminFestlegenForms = { treffen };
  // the editor of a list is not a record of its own: the review and the success
  // page read the entries (PlanStep.review), never the half-filled editor
  const formList: StepForm[] = [treffen];
  // The owner's rules after the build (intent-policies.json): a fixed value
  // for a field this flow sets itself, a narrower or wider pick — read at
  // render time, so a change works on the running application.
  usePolicyVersion();
  // a pick that belongs to another pick's record (A9): server filter + its client twin
  const dependsOn = (dep: unknown, field: string) => (typeof dep === 'string' && /^[a-f0-9]{24}$/i.test(dep) ? refFilter(field, dep) : undefined);
  const dependsWhere = (r: JourneyRecord, field: string, dep: unknown) => typeof dep !== 'string' || dep === '' || fieldRef(r, field) === dep;
  const searches = {
    festgelegter_termin: useRecordSearch(servicePort, 'terminvorschlaege', withPickPolicy('festgelegter_termin', {
      searchFields: ["anmerkung"] as never,
      // only the terminvorschlaege of the treffen picked before
      filter: combineFilters(undefined, dependsOn(treffenTargetId, 'treffen')),
      where: (r: JourneyRecord) => (true) && dependsWhere(r, 'treffen', treffenTargetId) && (options.where?.festgelegter_termin?.(r) ?? true),
      toItem: options.items?.festgelegter_termin as never,
      claim: 'treffen.festgelegter_termin',
    })),
    treffen: useRecordSearch(servicePort, 'treffen', withPickPolicy('treffen', {
      searchFields: ["titel", "ort", "organisator_nachname"] as never,
      // only the treffen of the festgelegter_termin picked before
      filter: combineFilters("r.v_status == 'offen'", dependsOn(treffen.get("festgelegter_termin"), 'festgelegter_termin')),
      where: (r: JourneyRecord) => ((fieldLookup(r, "status")?.key ?? null) === "offen") && dependsWhere(r, 'festgelegter_termin', treffen.get("festgelegter_termin")) && (options.where?.treffen?.(r) ?? true),
      toItem: options.items?.treffen as never,
      includeTaken: true,
    })),
  };
  // Whether a pick offers „Neu anlegen“ is the plan's call: off for the record
  // this flow changes, for multi picks, for a catalogue entity and for an
  // entity with its own flow. The page spreads `.select` and writes no `create=`.
  // what the person sees under the search field: the rule that narrows the
  // pick (the owner's, else the plan's) — and the link that changes it
  const hintFor = (key: string, entity: EntityKey, planned: PickWhere | null) => pickHint(key, planned,
    w => whereSentence(w, f => labelOf(entity, f), (f, v) => optionsOf(entity, f).find(o => o.key === String(v))?.label ?? String(v)),
    `#/verwaltung/anwendung?line=intent:termin-festlegen:read:${entity}`);
  // a fixed value the flow sets itself, as a review row with the link that changes it
  const setting = (entity: EntityKey, field: string, value: unknown): SummaryItem => ({
    key: `setting:${entity}.${field}`, label: labelOf(entity, field),
    value: optionsOf(entity, field).find(o => o.key === String(value))?.label ?? String(value ?? ''),
    href: `#/verwaltung/anwendung?line=intent:termin-festlegen:write:${entity}.${field}`,
  });
  // the numbers a choice is made with: how many `antworten` point at each card, per `verfuegbarkeit`
  const [tally_festgelegter_termin, setTally_festgelegter_termin] = useState<Record<string, Record<string, number>>>({});
  useEffect(() => {
    let alive = true;
    servicePort.list('antworten').then(rows => {
      const out: Record<string, Record<string, number>> = {};
      for (const r of rows) {
        const id = fieldRef(r, 'terminvorschlag');
        const k = fieldLookup(r, 'verfuegbarkeit')?.key;
        if (!id || !k) continue;
        (out[id] ??= {})[k] = (out[id][k] ?? 0) + 1;
      }
      if (alive) setTally_festgelegter_termin(out);
    }).catch(() => { /* the cards stay without numbers — the pick itself still works */ });
    return () => { alive = false; };
  }, []);
  const withTally_festgelegter_termin = <T extends { id: string; stats?: { label: string; value: string | number }[] }>(items: T[]): T[] => items.map(it => ({
    ...it,
    stats: [...optionsOf('antworten', 'verfuegbarkeit').slice(0, 3).map(o => ({ label: o.label, value: tally_festgelegter_termin[it.id]?.[o.key] ?? 0 })), ...(it.stats ?? [])],
  }));
  const picks = {
    festgelegter_termin: { ...searches.festgelegter_termin, select: { ...searches.festgelegter_termin.select, items: withTally_festgelegter_termin(searches.festgelegter_termin.select.items), create: false as boolean, hint: hintFor('festgelegter_termin', 'terminvorschlaege', null as PickWhere | null) } },
    treffen: { ...searches.treffen, select: { ...searches.treffen.select, create: false as boolean, hint: hintFor('treffen', 'treffen', {"conditions": [{"field": "status", "op": "eq", "value": "offen"}], "mode": "all"} as PickWhere | null) } },
  };

  const plan: PlanStep[] = [
    {
      key: 'treffen', entity: 'treffen', form: treffen, label: nounOne('treffen', entityLabel('treffen')), primary: true,
      updates: () => treffenTargetId ?? undefined,
      // the review names the record this step changes; "Ändern" leads back to its pick
      target: () => treffenTargetId
        ? { key: 'target:treffen', label: nounOne('treffen', entityLabel('treffen')), value: picks.treffen.labelOf(treffenTargetId) ?? treffenTargetId, step: steps.treffen }
        : undefined,
      values: (): FormValues => ({
        status: policyFixedValue('treffen', 'status') ?? "festgelegt",
      }),

      // the review shows what this step sets itself — changeable on „Deine Anwendung“, not here
      settings: () => [setting('treffen', 'status', policyFixedValue('treffen', 'status') ?? "festgelegt")],
    },
  ];

  const submit = useJourneySubmit(servicePort, plan, { draftKey: 'termin-festlegen', onSuccess: (r) => {
    // EF-51: a created or changed parent record keeps its pair of doors in step (made, closed, reopened)
    for (const [k, rec] of Object.entries(r.records)) {
      const ent = plan.find(s => s.key === k)?.entity;
      if (ent && Object.values(DOOR_PARENTS).some(d => d.entity === ent)) void syncDoorsAfterWrite(ent, rec.id, rec.fields);
    }
  } });

  // A typed field the plan prefills from the picked record (`user:from_pick`),
  // still the person's to change: filled once, only while empty (PV-12)
  const prefillFrom = (pickKey: string, rec: JourneyRecord) => {
    void pickKey; void rec;
  };

  // Opened with `?<field>=<value>` for a field this flow asks — a dashboard
  // link that pre-picks the event, a form that hands the question on (J-2):
  // a typed field takes the value while it is empty (a draft wins), a pick
  // loads the record, takes it into the pick and selects it WITH its name.
  // `initial` with a bare record id gets its name the same way.
  const [linkedParams] = useState(() => new URLSearchParams(window.location.hash.split('?')[1] ?? ''));
  useEffect(() => {
    let on = true;
    const coerce = (form: StepForm, key: string, raw: string): unknown => {
      const kind = form.rules[key]?.kind;
      if (kind === 'number') { const n = Number(raw); return Number.isFinite(n) ? n : raw; }
      if (kind === 'bool') return raw === 'true' || raw === '1' || raw === 'ja';
      return raw;
    };
    {
      const cur = forms.treffen.get('festgelegter_termin');
      const fromLink = linkedParams.get('festgelegter_termin');
      const unnamed = typeof cur === 'string' && cur !== '' && !forms.treffen.labels[cur] ? cur : null;
      const id = fromLink && isEmptyValue(cur) ? fromLink : unnamed;
      if (id) void servicePort.get('terminvorschlaege', id).then(rec => {
        if (!on || !rec) return;
        picks.festgelegter_termin.adopt(rec);
        const name = picks.festgelegter_termin.labelOf(rec.id) ?? rec.id;
        (forms.treffen.set as (k: string, v: unknown, l?: string) => void)('festgelegter_termin', rec.id, name);
        prefillFrom('festgelegter_termin', rec);
      }).catch(() => undefined);
    }
    return () => { on = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per link
  }, []);

  /** The record(s) this flow CHANGES: picked through {...flow.picks.<entity>.select} {...flow.pick('<entity>')};
   *  picking prefills the form with the record's current values, and the plan step updates that record. */
  const targets = {
    treffen: {
      selectedId: treffenTargetId,
      onSelect: (id: string) => {
        setTreffenTargetId(id);
        const rec = picks.treffen.recordOf(id);
        if (rec) treffen.reset({ festgelegter_termin: fieldRef(rec, "festgelegter_termin"), });
        // survives a reload: in the draft's side data, and as `?record=` in the address (J-8)
        writeJourneyExtra('termin-festlegen', 'target:treffen', id);
        mirrorRecordParam(id);
      },
      get record(): JourneyRecord | undefined { return treffenTargetId ? picks.treffen.recordOf(treffenTargetId) : undefined; },
    },
  };
  // Opened for one record — `#/intents/termin-festlegen?record=<id>`, the dashboard's
  // flowActionFor(): that record is the one to change. Loaded, taken into the
  // pick and selected — when this flow may change it at all (the pick's rule).
  // After a reload the pick comes back the same way: from the address, else
  // from the draft's side data (J-8).
  const [linkedId] = useState(() => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('record')
    ?? readJourneyExtra<string>('termin-festlegen', 'target:treffen'));
  useEffect(() => {
    if (!linkedId) return;
    let on = true;
    void servicePort.get('treffen', linkedId).then(rec => {
      if (!on || !rec || !((r: JourneyRecord) => (fieldLookup(r, "status")?.key ?? null) === "offen")(rec)) return;
      reportReadFailure('termin-festlegen:linked', null);
      picks.treffen.adopt(rec);
      targets.treffen.onSelect(rec.id);
      // the link named the record — start after the steps that pick it, without the start screen
      const after = Math.max(...Object.keys(targets).map(k => steps[k] ?? 1)) + 1;
      if (new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('record') === linkedId) requestWizardStep(after);
    }).catch(() => { if (on) reportReadFailure('termin-festlegen:linked', 'treffen'); });
    return () => { on = false; reportReadFailure('termin-festlegen:linked', null); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per link
  }, [linkedId]);
  /** Props for a single-record pick step: {...flow.picks.x.select} {...flow.pick('x')} */
  const pick = (field: TerminFestlegenFieldKey) => {
    if (field in targets) {
      const t = targets[field as keyof typeof targets];
      return { selectedId: t.selectedId, onSelect: t.onSelect };
    }
    const owner = formList.find(f => f.keys.includes(field)) ?? formList[0];
    const search = (picks as Record<string, { labelOf(id: string): string | undefined; recordOf?(id: string): JourneyRecord | undefined }>)[field];
    return {
      selectedId: (typeof owner.get(field) === 'string' ? (owner.get(field) as string) : null) || null,
      // `field as never` collapsed the conditional SetArgs<E, never> to never and
      // no argument was assignable any more (tsc, live 23.09.2026); widen `set`
      // itself instead — the label stays a required third argument.
      onSelect: (id: string) => {
        (owner.set as (k: string, v: unknown, l?: string) => void)(field, id, search?.labelOf(id));
        const rec = search?.recordOf?.(id);
        if (rec) prefillFrom(field, rec);
      },
    };
  };
  /** Props for a multi-record pick step: {...flow.picks.x.select} {...flow.pickMany('x')} */
  const pickMany = (field: TerminFestlegenFieldKey) => {
    const owner = formList.find(f => f.keys.includes(field)) ?? formList[0];
    const search = (picks as Record<string, { labelOf(id: string): string | undefined }>)[field];
    return owner.records(field, id => search?.labelOf(id));
  };
  /** Validate every field the wizard asks in step `n` — for StepNav.onNext. */
  const validateStep = (n: number): boolean =>
    formList.every(f => f.validate(f.keys.filter(k => steps[k] === n)))    && Object.entries(targets).every(([k, t]) => steps[k] !== n || !!t.selectedId);
  const reset = () => { submit.reset(); formList.forEach(f => f.reset()); setTreffenTargetId(null); writeJourneyExtra('termin-festlegen', 'target:treffen', null); mirrorRecordParam(null); };

  /** The counter-action of the changed record — `undo={flow.undo}` on <SuccessStep> (PV-15). */
  const flowUndo = treffenTargetId
    ? { label: labelIn({"de": "Festlegung zur\u00fccknehmen", "en": "Withdraw the decision"}), run: async () => {
        const id = treffenTargetId;
        await servicePort.update('treffen', id, UNDO_SETS);
        // the way back is a write like any other: the record's doors follow (a reopened record
        // takes submissions again, EF-58) and the overview re-reads
        if (Object.values(DOOR_PARENTS).some(d => d.entity === 'treffen')) await syncDoorsAfterWrite('treffen', id, UNDO_SETS);
        window.dispatchEvent(new CustomEvent('assistant:data-changed'));
      } }
    : undefined;
  return {
    slug: 'termin-festlegen' as const,
    draftKey: 'termin-festlegen' as const,    undo: flowUndo,    entity: 'treffen' as const,
    form: treffen,
    forms, formList, picks, submit, steps, targets,    reviewStep: TERMINFESTLEGEN_REVIEW_STEP,
    pick, pickMany, validateStep, reset,    // the door the hook reads through — for what it does not own: availability
    // (useOccupancy(flow.port, …)), a count (useRecordCount(flow.port, …)). A page
    // importing servicePort next to the hook fails gate 3 (fewo 05.10.2026: the
    // gate taught useOccupancy(servicePort, …) and forbade servicePort at once)
    // READ ONLY (list, count, get): the hook's submit plan is the one way this flow
    // writes — `flow.port.create` / `.update` do not exist, in the type or at runtime.
    port: flowReadPort,
  };
}

export type TerminFestlegenFlow = ReturnType<typeof useTerminFestlegenFlow>;
