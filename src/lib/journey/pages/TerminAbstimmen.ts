/**
 * useTerminAbstimmenPage — the workings of the public page „termin-abstimmen“, generated from the plan.
 *
 * Teilnehmer öffnen den Link zu einem Treffen, sehen Titel, Ort und die vorgeschlagenen Termine, tragen ihren Namen ein und antworten je Terminvorschlag mit Ja, Vielleicht oder Nein, auf Wunsch mit einem Kommentar. Keine Anmeldung nötig.
 *
 * A surface draws what this returns and nothing else: it loads no config, makes no port,
 * reads no link and sends nothing itself.
 *
 *   const page = useTerminAbstimmenPage();
 *   switch (page.state) { case 'open': …; case 'sent': …; case 'empty': …; … }
 *
 * States: loading · unavailable (not published, or it could not be read — `retry`) ·
 * missing-link (opened without its record, or the record is gone) · empty (nothing to answer
 * right now) · open (the visitor makes the entry) · sent (just sent — `entry.another()`).
 */
import { useEffect, useMemo, useState } from 'react';
import { fieldText, usePublicEntry, type JourneyRecord, type PublicEntryView } from '@/lib/journey';
import type { EntityKey } from '@/lib/journey/rules';
import { usePublicPage, type PublicPageBase } from '@/lib/journey/usePublicPage';
import { ENTRIES } from '@/config/entries';

export const TerminAbstimmenSlug = 'termin-abstimmen';

export type TerminAbstimmenState = 'loading' | 'unavailable' | 'missing-link' | 'empty' | 'open' | 'sent';
export type TerminAbstimmenFactKey = 'beschreibung' | 'ort' | 'organisator_vorname' | 'organisator_nachname';

export interface TerminAbstimmenFact {
  key: TerminAbstimmenFactKey;
  /** the field's label in the structure */
  label: string;
  /** the value as text (dates and choices formatted); never empty — an empty field is no fact */
  text: string;
}

export interface TerminAbstimmenPage {
  state: TerminAbstimmenState;
  /** the link record's name (its „titel“), else the page's own title */
  heading: string;
  /** the page's sentence under the heading (the owner's words, Seitenverwaltung) */
  lead: string;
  /** what the page says about its link record, in the plan's order; only filled fields */
  facts: TerminAbstimmenFact[];
  fact(key: TerminAbstimmenFactKey): string;
  /** the link record, once read */
  record: JourneyRecord | null;
  /** the entry: the shown record, the visitor's input and send, what was sent, the entries so far */
  entry: PublicEntryView;
  retry(): void;
  base: PublicPageBase;
}

const FACTS: Array<{ key: TerminAbstimmenFactKey; label: string }> = [  { key: 'beschreibung', label: "Beschreibung" },  { key: 'ort', label: "Ort" },  { key: 'organisator_vorname', label: "Vorname des Organisators" },  { key: 'organisator_nachname', label: "Nachname des Organisators" },];
const HEAD: EntityKey | null = 'treffen' as EntityKey;
export function useTerminAbstimmenPage(): TerminAbstimmenPage {
  const base = usePublicPage(TerminAbstimmenSlug);
  const entry = usePublicEntry({ port: base.port, spec: ENTRIES[TerminAbstimmenSlug], linkedId: base.linkedId, draftKey: TerminAbstimmenSlug });
  // the link record: read by its id (through a record's door the parent has no collection)
  const [record, setRecord] = useState<JourneyRecord | null>(null);
  const [head, setHead] = useState<'loading' | 'ok' | 'gone' | 'error'>(HEAD ? 'loading' : 'ok');
  const [round, setRound] = useState(0);
  useEffect(() => {
    let alive = true;
    if (!HEAD || !base.port || !base.linkedId) return;
    setHead('loading');
    base.port.get(HEAD, base.linkedId)
      .then(r => { if (alive) { setRecord(r); setHead(r ? 'ok' : 'gone'); } })
      .catch(() => { if (alive) setHead('error'); });
    return () => { alive = false; };
  }, [base.port, base.linkedId, round]);
  const facts = useMemo(
    () => (record ? FACTS.map(f => ({ ...f, text: fieldText(record, f.key) })).filter(f => f.text) : []),
    [record],
  );
  const state: TerminAbstimmenState = base.status === 'loading' ? 'loading'
    : base.status === 'unavailable' ? 'unavailable'
      : base.status === 'missing-link' ? 'missing-link'
        : head === 'loading' ? 'loading'
          : head === 'error' ? 'unavailable'
            : head === 'gone' ? 'missing-link'
              : entry.status === 'loading' ? 'loading'
                : entry.status === 'error' ? 'unavailable'
                  : entry.status === 'done' ? 'sent'
                    : entry.status === 'empty' ? 'empty' : 'open';
  return {
    state,
    heading: (record ? fieldText(record, 'titel') : '') || base.title,
    lead: base.description,
    facts,
    fact: key => facts.find(f => f.key === key)?.text ?? '',
    record,
    entry,
    retry: () => { setRound(n => n + 1); entry.reload(); },
    base,
  };
}
