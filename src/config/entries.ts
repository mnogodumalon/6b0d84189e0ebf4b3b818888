/**
 * entries — the plan's ENTRY pages as data (public-page-design, shape `entry`), generated from
 * plan + structure (`orchestrator/entries.py`).
 *
 * A page where a visitor makes ONE entry — feedback on the linked event's active question, a
 * registration through a workshop's door, a plain guest book — is not hand-built: its hook
 * (`@/lib/journey/pages/<Page>`) runs `usePublicEntry` with this spec, and everything the entry
 * carries besides the typed fields is decided here, never by a surface.
 */
import type { EntrySpec } from '@/lib/journey';

/** slug → the page's entry pattern. Empty when the plan has no such page. */
export const ENTRIES: Record<string, EntrySpec> = {
  "termin-abstimmen": {
    "entity": "antworten",
    "fields": [
      {
        "key": "teilnehmer_vorname",
        "required": true
      },
      {
        "key": "teilnehmer_nachname",
        "required": true
      },
      {
        "key": "verfuegbarkeit",
        "required": true
      },
      {
        "key": "kommentar",
        "required": false
      }
    ],
    "linkRef": {
      "field": "treffen",
      "preset": true
    },
    "shownRef": "terminvorschlag",
    "subject": {
      "entity": "terminvorschlaege",
      "parentRef": "treffen",
      "mode": "all",
      "conditions": [],
      "maxRecords": null,
      "title": "termin",
      "body": [
        "anmerkung"
      ],
      "scopedByDoor": true
    },
    "keyField": null,
    "deviceFields": [],
    "entries": null,
    "reads": {
      "terminvorschlaege": [
        "treffen"
      ]
    }
  }
};
