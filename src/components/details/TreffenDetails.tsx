import type { Treffen, Terminvorschlaege, Antworten } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { SatelliteSection } from '@/components/SatelliteSection';
import { usePermissions } from '@/lib/permissions';
import { displayNameOf, displayPart } from '@/lib/journey/rules';

export interface TreffenDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Treffen;
  /** N:1-Ziel „Terminvorschlaege": volle Liste (Hook-Array) — der Block löst Name + Schlüsselfelder selbst auf. */
  terminvorschlaegeList: Terminvorschlaege[];
  /** Klick auf die Terminvorschlaege-Relation → overlay.push auf dessen Detail. */
  onOpenTerminvorschlaege?: (record: Terminvorschlaege) => void;
  /** 1:N „Terminvorschläge" (treffen): VOLLE Liste — der Block filtert auf diesen Record. */
  terminvorschlaegeTreffenList: Terminvorschlaege[];
  /** Zeilen-Klick → overlay.push auf das Terminvorschlaege-Detail (nie der Edit-Dialog). */
  onOpenTerminvorschlaegeTreffen: (record: Terminvorschlaege) => void;
  /** Kontextuelles „+": öffnet den Terminvorschlaege-Dialog mit diesem Record vorgesetzt. */
  onAddTerminvorschlaegeTreffen?: () => void;
  /** 1:N „Antworten" (treffen): VOLLE Liste — der Block filtert auf diesen Record. */
  antwortenList: Antworten[];
  /** Zeilen-Klick → overlay.push auf das Antworten-Detail (nie der Edit-Dialog). */
  onOpenAntworten: (record: Antworten) => void;
  /** Kontextuelles „+": öffnet den Antworten-Dialog mit diesem Record vorgesetzt. */
  onAddAntworten?: () => void;
}

export function TreffenDetails({
  record,
  terminvorschlaegeList,
  onOpenTerminvorschlaege,
  terminvorschlaegeTreffenList,
  onOpenTerminvorschlaegeTreffen,
  onAddTerminvorschlaegeTreffen,
  antwortenList,
  onOpenAntworten,
  onAddAntworten,
}: TreffenDetailsProps) {
  // attachments are a write to this record — read-only without the platform right
  const perms = usePermissions();
  const festgelegter_terminTarget = terminvorschlaegeList.find(r => r.record_id === extractRecordId(record.fields.festgelegter_termin));
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('treffen', 'titel')} value={record.fields.titel} format="text" />
        <RecordField label={fieldLabel('treffen', 'beschreibung')} value={record.fields.beschreibung} format="longtext" className="md:col-span-2" />
        <RecordField label={fieldLabel('treffen', 'ort')} value={record.fields.ort} format="text" />
        <RecordField label={fieldLabel('treffen', 'organisator_vorname')} value={record.fields.organisator_vorname} format="text" />
        <RecordField label={fieldLabel('treffen', 'organisator_nachname')} value={record.fields.organisator_nachname} format="text" />
        <RecordField label={fieldLabel('treffen', 'status')} value={record.fields.status} format="pill" />
      </RecordSection>

      {/* N:1 — verknüpfte Records: IMMER klickbar, nie eine Text-Sackgasse. */}
      <RecordSection title={t('relations')} cols={1}>
        <RecordRelation
          label={fieldLabel('treffen', 'festgelegter_termin')}
          name={festgelegter_terminTarget ? (displayNameOf('terminvorschlaege', festgelegter_terminTarget.fields as Record<string, unknown>) || '—') : '—'}
          meta={undefined}
          onClick={festgelegter_terminTarget && onOpenTerminvorschlaege ? () => onOpenTerminvorschlaege!(festgelegter_terminTarget!) : undefined}
        />
      </RecordSection>

      <SatelliteSection
        title={`${appLabel('terminvorschlaege')} · ${fieldLabel('terminvorschlaege', 'treffen')}`}
        items={terminvorschlaegeTreffenList.filter(r => extractRecordId(r.fields.treffen) === record.record_id)}
        map={r => ({ name: displayNameOf('terminvorschlaege', r.fields as Record<string, unknown>) || appLabel('terminvorschlaege'), meta: displayPart(r.fields.termin) })}
        onOpen={onOpenTerminvorschlaegeTreffen}
        onAdd={onAddTerminvorschlaegeTreffen}
        getKey={r => r.record_id}
      />

      <SatelliteSection
        title={appLabel('antworten')}
        items={antwortenList.filter(r => extractRecordId(r.fields.treffen) === record.record_id)}
        map={r => ({ name: displayNameOf('antworten', r.fields as Record<string, unknown>) || appLabel('antworten'), meta: undefined })}
        onOpen={onOpenAntworten}
        onAdd={onAddAntworten}
        getKey={r => r.record_id}
      />

      <RecordAttachments appId={APP_IDS.TREFFEN} recordId={record.record_id} readOnly={!perms.canWrite('treffen')} />
    </>
  );
}
