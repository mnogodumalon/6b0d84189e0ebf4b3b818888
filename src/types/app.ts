import { lookupLabel } from '@/i18n';

// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
/** A raw record URL (applookup reference). NEVER render this directly
 *  in JSX — it is a URL, not a display value. Show the enriched `*Name`
 *  field or resolve it via the entity map instead. Assignable to/from
 *  string everywhere; the `& {}` keeps the alias NAME visible in tsc
 *  error messages (a plain primitive alias gets normalized away). */
export type RecordUrl = string & {};
export type GeoLocation = { lat: number; long: number; info?: string };
/** A geo value as the REST API takes it on WRITE: `info` is required there
 *  (400 illegal_field_value "must contain the key 'info'" without it). A point
 *  nobody named — the device's position, a map click — is named by its
 *  coordinates. Every write path calls this (service, public client); anything
 *  that is not a point passes through untouched. */
export function geoForWire(v: unknown): unknown {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return v;
  const g = v as { lat?: unknown; long?: unknown; info?: unknown };
  if (typeof g.lat !== 'number' || typeof g.long !== 'number') return v;
  if (typeof g.info === 'string' && g.info.trim()) return v;
  return { ...g, info: `${g.lat.toFixed(5)}, ${g.long.toFixed(5)}` };
}

export type AttachmentType = 'file' | 'note' | 'url' | 'json';
export interface Attachment {
  id: string;
  type: AttachmentType;
  label: string | null;
  value: string | null;
  active: boolean;
  createdat?: string | null;
  updatedat?: string | null;
}

export interface AttachmentInput {
  type: AttachmentType;
  label?: string;
  value: string;
  active?: boolean;
}

export interface Treffen {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    titel?: string;
    beschreibung?: string;
    ort?: string;
    organisator_vorname?: string;
    organisator_nachname?: string;
    status?: LookupValue;
    festgelegter_termin?: RecordUrl; // applookup -> URL zu 'Terminvorschlaege' Record
  };
}

export interface Terminvorschlaege {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    termin?: string; // Format: YYYY-MM-DD oder ISO String
    anmerkung?: string;
    treffen?: RecordUrl; // applookup -> URL zu 'Treffen' Record
  };
}

export interface Antworten {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    treffen?: RecordUrl; // applookup -> URL zu 'Treffen' Record
    terminvorschlag?: RecordUrl; // applookup -> URL zu 'Terminvorschlaege' Record
    teilnehmer_vorname?: string;
    teilnehmer_nachname?: string;
    verfuegbarkeit?: LookupValue;
    kommentar?: string;
  };
}

export const APP_IDS = {
  TREFFEN: '6b0d8406e4ccc8221ad7885a',
  TERMINVORSCHLAEGE: '6b0d840aa588d763f7c778a2',
  ANTWORTEN: '6b0d840b233374116b221886',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  'treffen': {
    status: [{ key: "offen", get label() { return lookupLabel('treffen', 'status', "offen") ?? "Offen"; } }, { key: "festgelegt", get label() { return lookupLabel('treffen', 'status', "festgelegt") ?? "Festgelegt"; } }],
  },
  'antworten': {
    verfuegbarkeit: [{ key: "ja", get label() { return lookupLabel('antworten', 'verfuegbarkeit', "ja") ?? "Ja"; } }, { key: "vielleicht", get label() { return lookupLabel('antworten', 'verfuegbarkeit', "vielleicht") ?? "Vielleicht"; } }, { key: "nein", get label() { return lookupLabel('antworten', 'verfuegbarkeit', "nein") ?? "Nein"; } }],
  },
};

// Optimistic LookupValue writes: never re-type a label — resolve the schema
// option instead (its label is a locale-aware getter; falls back to the key).
// WRONG: status: { key: 'offen', label: 'Offen' }   (frozen in one language)
// RIGHT: status: lookupOption('<appKey>', 'status', 'offen')
export function lookupOption(app: string, field: string, key: string): LookupValue {
  return LOOKUP_OPTIONS[app]?.[field]?.find(o => o.key === key) ?? { key, label: key };
}

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'treffen': {
    'titel': 'string/text',
    'beschreibung': 'string/textarea',
    'ort': 'string/text',
    'organisator_vorname': 'string/text',
    'organisator_nachname': 'string/text',
    'status': 'lookup/radio',
    'festgelegter_termin': 'applookup/select',
  },
  'terminvorschlaege': {
    'termin': 'date/datetimeminute',
    'anmerkung': 'string/text',
    'treffen': 'applookup/select',
  },
  'antworten': {
    'treffen': 'applookup/select',
    'terminvorschlag': 'applookup/select',
    'teilnehmer_vorname': 'string/text',
    'teilnehmer_nachname': 'string/text',
    'verfuegbarkeit': 'lookup/radio',
    'kommentar': 'string/textarea',
  },
};

export const HUB_TOPOLOGY: Record<string, { field: string; entity: string }[]> = {
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateTreffen = StripLookup<Treffen['fields']>;
export type CreateTerminvorschlaege = StripLookup<Terminvorschlaege['fields']>;
export type CreateAntworten = StripLookup<Antworten['fields']>;