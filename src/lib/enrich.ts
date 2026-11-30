import type { EnrichedAntworten, EnrichedTerminvorschlaege, EnrichedTreffen } from '@/types/enriched';
import type { Antworten, Terminvorschlaege, Treffen } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import { displayPart } from '@/lib/journey/rules';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function resolveDisplay(url: unknown, map: Map<string, any>, ...fields: string[]): string {
  if (!url) return '';
  const id = extractRecordId(url);
  if (!id) return '';
  const r = map.get(id);
  if (!r) return '';
  return fields.map(f => displayPart(r.fields[f])).filter(Boolean).join(' ').trim();
}

interface TreffenMaps {
  terminvorschlaegeMap: Map<string, Terminvorschlaege>;
}

export function enrichTreffen(
  treffen: Treffen[],
  maps: TreffenMaps
): EnrichedTreffen[] {
  return treffen.map(r => ({
    ...r,
    festgelegter_terminName: resolveDisplay(r.fields.festgelegter_termin, maps.terminvorschlaegeMap, 'anmerkung'),
  }));
}

interface TerminvorschlaegeMaps {
  treffenMap: Map<string, Treffen>;
}

export function enrichTerminvorschlaege(
  terminvorschlaege: Terminvorschlaege[],
  maps: TerminvorschlaegeMaps
): EnrichedTerminvorschlaege[] {
  return terminvorschlaege.map(r => ({
    ...r,
    treffenName: resolveDisplay(r.fields.treffen, maps.treffenMap, 'titel'),
  }));
}

interface AntwortenMaps {
  treffenMap: Map<string, Treffen>;
  terminvorschlaegeMap: Map<string, Terminvorschlaege>;
}

export function enrichAntworten(
  antworten: Antworten[],
  maps: AntwortenMaps
): EnrichedAntworten[] {
  return antworten.map(r => ({
    ...r,
    treffenName: resolveDisplay(r.fields.treffen, maps.treffenMap, 'titel'),
    terminvorschlagName: resolveDisplay(r.fields.terminvorschlag, maps.terminvorschlaegeMap, 'anmerkung'),
  }));
}
