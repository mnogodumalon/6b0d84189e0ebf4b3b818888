import { useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { IconPlus, IconCheck, IconX, IconQuestionMark, IconCalendarEvent, IconMapPin, IconUsers } from '@tabler/icons-react';
import type { DashboardData } from '@/hooks/useDashboardData';
import { useEntityCrud } from '@/components/EntityCrud';
import { flowActionFor, decided, countOf } from '@/config/plan';
import type { EnrichedTreffen, EnrichedTerminvorschlaege, EnrichedAntworten } from '@/types/enriched';
import { extractRecordId } from '@/services/livingAppsService';
import { lookupKey } from '@/lib/formatters';
import { tx, appLabel, dateFnsLocale } from '@/i18n';
import { useClock, gruss, namen } from '@/lib/polish';
import { DashboardGrid } from '@/components/DashboardGrid';
import { StatStrip, StatStripItem } from '@/components/StatCard';
import { WorkList } from '@/components/WorkList';
import { HeroBanner } from '@/components/HeroBanner';
import { Button } from '@/components/ui/button';
import { RecordDoorLink } from '@/components/widgets/RecordDoorLink';

type Filter = 'alle' | 'offen' | 'festgelegt';

const ANSWER_STYLE: Record<string, string> = {
  ja: 'bg-emerald-100 text-emerald-700',
  vielleicht: 'bg-amber-100 text-amber-700',
  nein: 'bg-rose-100 text-rose-700',
};

export default function DashboardOverview({ data }: { data: DashboardData }) {
  const crud = useEntityCrud(data, {
    footer: (top) => {
      if (top.type !== 'treffen') return undefined;
      if (decided('treffen', 'festgelegter_termin', top.record.fields)) return undefined;
      const go = flowActionFor('treffen', 'status', top.record.record_id, 'festgelegt');
      return go ? { label: tx('Termin festlegen'), onClick: go } : undefined;
    },
  });
  const clock = useClock();
  const treffen: EnrichedTreffen[] = crud.enriched.treffen;
  const vorschlaege: EnrichedTerminvorschlaege[] = crud.enriched.terminvorschlaege;
  const antworten: EnrichedAntworten[] = crud.enriched.antworten;

  const [filter, setFilter] = useState<Filter>('alle');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const isDone = (r: EnrichedTreffen) => decided('treffen', 'festgelegter_termin', r.fields);

  const sorted = useMemo(
    () => [...treffen].sort((a, b) => Number(isDone(a)) - Number(isDone(b)) || (b.createdat ?? '').localeCompare(a.createdat ?? '')),
    [treffen],
  );
  const open = sorted.filter(r => !isDone(r));
  const done = sorted.filter(isDone);
  const visible = filter === 'offen' ? open : filter === 'festgelegt' ? done : sorted;

  const answersOf = (id: string) => antworten.filter(a => extractRecordId(a.fields.treffen) === id);
  const optionsOf = (id: string) =>
    vorschlaege
      .filter(v => extractRecordId(v.fields.treffen) === id)
      .sort((a, b) => (a.fields.termin ?? '').localeCompare(b.fields.termin ?? ''));
  const respondersOf = (id: string) => {
    const set = new Set<string>();
    answersOf(id).forEach(a => set.add(`${a.fields.teilnehmer_vorname ?? ''} ${a.fields.teilnehmer_nachname ?? ''}`.trim()));
    return set.size;
  };
  const fmtTermin = (s?: string) => (s ? format(parseISO(s), 'EEE, d. MMM · HH:mm', { locale: dateFnsLocale() }) : '—');

  const selected = visible.find(r => r.record_id === selectedId) ?? visible[0] ?? null;

  const noAnswers = open.filter(r => respondersOf(r.record_id) === 0);

  const matrix = useMemo(() => {
    if (!selected) return null;
    const opts = optionsOf(selected.record_id);
    const ans = answersOf(selected.record_id);
    const people = new Map<string, { name: string; cells: Record<string, EnrichedAntworten> }>();
    ans.forEach(a => {
      const name = `${a.fields.teilnehmer_vorname ?? ''} ${a.fields.teilnehmer_nachname ?? ''}`.trim() || '—';
      const p = people.get(name) ?? { name, cells: {} };
      const oid = extractRecordId(a.fields.terminvorschlag);
      if (oid) p.cells[oid] = a;
      people.set(name, p);
    });
    const counts = opts.map(o => {
      const c = { ja: 0, vielleicht: 0, nein: 0 };
      people.forEach(p => {
        const k = lookupKey(p.cells[o.record_id]?.fields.verfuegbarkeit) as keyof typeof c | undefined;
        if (k && k in c) c[k]++;
      });
      return c;
    });
    let best = -1;
    counts.forEach((c, i) => {
      if (c.ja + c.vielleicht === 0) return;
      if (best < 0 || c.ja > counts[best].ja || (c.ja === counts[best].ja && c.vielleicht > counts[best].vielleicht)) best = i;
    });
    return { opts, people: [...people.values()], counts, best };
  }, [selected, vorschlaege, antworten]);

  const festTermin = (r: EnrichedTreffen) => r.festgelegter_terminName || '—';

  const headerNames = open.length > 0 ? namen(open.map(r => r.fields.titel ?? '')) : '';
  const context =
    open.length === 0
      ? done.length > 0
        ? tx`Alles festgelegt — zuletzt: ${done[0].fields.titel ?? ''}.`
        : tx`Lege dein erstes Treffen an und schlage Termine vor.`
      : tx`Offen: ${headerNames} — ${countOf('treffen', open.length, appLabel('treffen'))} warten auf deine Entscheidung.`;

  const openRow = (r: EnrichedTreffen) => {
    const go = flowActionFor('treffen', 'status', r.record_id, 'festgelegt');
    return {
      id: r.record_id,
      title: r.fields.titel ?? '—',
      secondLine: (
        <>
          <span className="font-medium text-amber-600">{tx('Offen')}</span>
          <span className="text-muted-foreground"> · {countOf('antworten', respondersOf(r.record_id), tx('Antworten'))}</span>
        </>
      ),
      action: go ? { label: tx('Festlegen'), onClick: go } : undefined,
    };
  };

  const hero =
    noAnswers.length > 0 ? (
      <HeroBanner
        icon={<IconUsers size={18} />}
        action={{ label: tx('Link ansehen'), onClick: () => { setFilter('offen'); setSelectedId(noAnswers[0].record_id); } }}
      >
        <b>{namen(noAnswers.map(r => r.fields.titel ?? ''))}</b> {tx('hat noch keine Antworten — verteile den Link zur Abstimmung.')}
      </HeroBanner>
    ) : null;

  const toggle = (f: Filter) => setFilter(cur => (cur === f ? 'alle' : f));

  const primary = (
    <div className="rounded-xl border bg-card overflow-hidden">
      <div className="flex flex-wrap gap-2 p-3 border-b">
        {visible.length === 0 && <span className="text-sm text-muted-foreground">{tx('Keine Treffen in dieser Ansicht.')}</span>}
        {visible.map(r => (
          <button
            key={r.record_id}
            type="button"
            onClick={() => setSelectedId(r.record_id)}
            className={`max-w-full truncate rounded-full border px-3 py-1 text-sm ${
              selected?.record_id === r.record_id ? 'bg-primary text-primary-foreground border-primary' : 'bg-background hover:bg-muted'
            }`}
          >
            {r.fields.titel}
            <span className="ml-1.5 opacity-70">{isDone(r) ? '✓' : respondersOf(r.record_id)}</span>
          </button>
        ))}
      </div>
      {selected && matrix && (
        <div className="p-4 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <button type="button" className="text-lg font-semibold text-left hover:underline" onClick={() => crud.treffen.openDetail(selected)}>
                {selected.fields.titel}
              </button>
              <div className="flex flex-wrap gap-x-3 text-sm text-muted-foreground">
                {selected.fields.ort && (
                  <span className="inline-flex items-center gap-1"><IconMapPin size={14} className="shrink-0" />{selected.fields.ort}</span>
                )}
                <span className="inline-flex items-center gap-1"><IconUsers size={14} className="shrink-0" />{countOf('antworten', matrix.people.length, tx('Teilnehmer'))}</span>
              </div>
              {isDone(selected) && (
                <p className="mt-1 text-sm font-medium text-emerald-700">
                  <IconCheck size={14} className="inline shrink-0" /> {tx('Festgelegt:')} {festTermin(selected)}
                </p>
              )}
            </div>
            {crud.treffen.canWrite && (
              <Button variant="outline" size="sm" onClick={() => crud.treffen.openEdit(selected)}>{tx('Bearbeiten')}</Button>
            )}
          </div>

          <RecordDoorLink page="termin-abstimmen" recordId={selected.record_id} qr />

          {matrix.opts.length === 0 ? (
            <p className="text-sm text-muted-foreground">{tx('Noch keine Terminvorschläge.')}</p>
          ) : matrix.people.length === 0 ? (
            <p className="text-sm text-muted-foreground">{tx('Noch niemand hat geantwortet — teile den Link oben.')}</p>
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-muted/50">
                    <th className="sticky left-0 bg-muted/50 px-3 py-2 text-left font-medium">{tx('Teilnehmer')}</th>
                    {matrix.opts.map((o, i) => (
                      <th key={o.record_id} className="px-3 py-2 text-center font-medium whitespace-nowrap">
                        <button type="button" className="hover:underline" onClick={() => crud.terminvorschlaege.openDetail(o)}>
                          {fmtTermin(o.fields.termin)}
                        </button>
                        {matrix.best === i && <div className="text-xs font-normal text-emerald-700">{tx('Beste Wahl')}</div>}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {matrix.people.map(p => (
                    <tr key={p.name} className="border-t">
                      <td className="sticky left-0 bg-card px-3 py-2 font-medium whitespace-nowrap">{p.name}</td>
                      {matrix.opts.map(o => {
                        const a = p.cells[o.record_id];
                        const k = lookupKey(a?.fields.verfuegbarkeit) ?? '';
                        return (
                          <td key={o.record_id} className="px-2 py-1.5 text-center">
                            {a ? (
                              <button
                                type="button"
                                onClick={() => crud.antworten.openDetail(a)}
                                title={a.fields.kommentar ?? undefined}
                                className={`inline-flex min-w-[4.5rem] items-center justify-center gap-1 rounded-md px-2 py-1 text-xs font-medium ${ANSWER_STYLE[k] ?? 'bg-muted'}`}
                              >
                                {k === 'ja' ? <IconCheck size={13} /> : k === 'nein' ? <IconX size={13} /> : <IconQuestionMark size={13} />}
                                {a.fields.verfuegbarkeit?.label}
                              </button>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t bg-muted/30 text-xs">
                    <td className="sticky left-0 bg-muted/30 px-3 py-2 font-medium">{tx('Summe')}</td>
                    {matrix.counts.map((c, i) => (
                      <td key={matrix.opts[i].record_id} className="px-3 py-2 text-center whitespace-nowrap">
                        <span className="text-emerald-700">{c.ja}</span> / <span className="text-amber-600">{c.vielleicht}</span> / <span className="text-rose-600">{c.nein}</span>
                      </td>
                    ))}
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );

  const aside = (
    <>
      <WorkList
        title={tx('Offene Treffen')}
        items={open.map(openRow)}
        onItemClick={id => { const r = treffen.find(x => x.record_id === id); if (r) crud.treffen.openDetail(r); }}
        empty={{ text: tx('Nichts offen — alle Treffen sind festgelegt.') }}
      />
      <WorkList
        title={tx('Festgelegte Treffen')}
        items={done.map(r => ({
          id: r.record_id,
          title: r.fields.titel ?? '—',
          secondLine: (
            <>
              <span className="font-medium text-emerald-700">{tx('Festgelegt')}</span>
              <span className="text-muted-foreground"> · {festTermin(r)}</span>
            </>
          ),
        }))}
        onItemClick={id => { const r = treffen.find(x => x.record_id === id); if (r) crud.treffen.openDetail(r); }}
        empty={{ text: tx('Noch kein Termin festgelegt.') }}
      />
    </>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold">{gruss(clock)}</h1>
          <p className="text-muted-foreground">{context}</p>
        </div>
        <Button asChild>
          <a href="#/intents/treffen-anlegen"><IconPlus size={16} className="shrink-0" />{tx('Neues Treffen')}</a>
        </Button>
      </div>
      <DashboardGrid
        variant="split"
        hero={hero}
        kpis={
          <StatStrip>
            <StatStripItem
              title={tx('Offen')}
              value={open.length}
              icon={<IconCalendarEvent size={16} className="text-muted-foreground" />}
              tone={open.length > 0 ? 'primary' : 'default'}
              onClick={() => toggle('offen')}
              active={filter === 'offen'}
            />
            <StatStripItem
              title={tx('Festgelegt')}
              value={done.length}
              icon={<IconCheck size={16} className="text-muted-foreground" />}
              onClick={() => toggle('festgelegt')}
              active={filter === 'festgelegt'}
            />
          </StatStrip>
        }
        aside={aside}
        primary={primary}
      />
      {crud.surfaces}
    </div>
  );
}
