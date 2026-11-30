import type { Antworten, Treffen, Terminvorschlaege } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { usePermissions } from '@/lib/permissions';
import { displayNameOf } from '@/lib/journey/rules';

export interface AntwortenDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Antworten;
  /** N:1-Ziel „Treffen": volle Liste (Hook-Array) — der Block löst Name + Schlüsselfelder selbst auf. */
  treffenList: Treffen[];
  /** Klick auf die Treffen-Relation → overlay.push auf dessen Detail. */
  onOpenTreffen?: (record: Treffen) => void;
  /** N:1-Ziel „Terminvorschlaege": volle Liste (Hook-Array) — der Block löst Name + Schlüsselfelder selbst auf. */
  terminvorschlaegeList: Terminvorschlaege[];
  /** Klick auf die Terminvorschlaege-Relation → overlay.push auf dessen Detail. */
  onOpenTerminvorschlaege?: (record: Terminvorschlaege) => void;
}

export function AntwortenDetails({
  record,
  treffenList,
  onOpenTreffen,
  terminvorschlaegeList,
  onOpenTerminvorschlaege,
}: AntwortenDetailsProps) {
  // attachments are a write to this record — read-only without the platform right
  const perms = usePermissions();
  const treffenTarget = treffenList.find(r => r.record_id === extractRecordId(record.fields.treffen));
  const terminvorschlagTarget = terminvorschlaegeList.find(r => r.record_id === extractRecordId(record.fields.terminvorschlag));
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('antworten', 'teilnehmer_vorname')} value={record.fields.teilnehmer_vorname} format="text" />
        <RecordField label={fieldLabel('antworten', 'teilnehmer_nachname')} value={record.fields.teilnehmer_nachname} format="text" />
        <RecordField label={fieldLabel('antworten', 'verfuegbarkeit')} value={record.fields.verfuegbarkeit} format="pill" />
        <RecordField label={fieldLabel('antworten', 'kommentar')} value={record.fields.kommentar} format="longtext" className="md:col-span-2" />
      </RecordSection>

      {/* N:1 — verknüpfte Records: IMMER klickbar, nie eine Text-Sackgasse. */}
      <RecordSection title={t('relations')} cols={2}>
        <RecordRelation
          label={fieldLabel('antworten', 'treffen')}
          name={treffenTarget ? (displayNameOf('treffen', treffenTarget.fields as Record<string, unknown>) || '—') : '—'}
          meta={[treffenTarget?.fields.ort, treffenTarget?.fields.organisator_vorname].filter(Boolean).join(' · ') || undefined}
          onClick={treffenTarget && onOpenTreffen ? () => onOpenTreffen!(treffenTarget!) : undefined}
        />
        <RecordRelation
          label={fieldLabel('antworten', 'terminvorschlag')}
          name={terminvorschlagTarget ? (displayNameOf('terminvorschlaege', terminvorschlagTarget.fields as Record<string, unknown>) || '—') : '—'}
          meta={undefined}
          onClick={terminvorschlagTarget && onOpenTerminvorschlaege ? () => onOpenTerminvorschlaege!(terminvorschlagTarget!) : undefined}
        />
      </RecordSection>

      <RecordAttachments appId={APP_IDS.ANTWORTEN} recordId={record.record_id} readOnly={!perms.canWrite('antworten')} />
    </>
  );
}
