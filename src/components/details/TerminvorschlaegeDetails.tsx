import type { Terminvorschlaege, Treffen, Antworten } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { SatelliteSection } from '@/components/SatelliteSection';
import { usePermissions } from '@/lib/permissions';
import { displayNameOf } from '@/lib/journey/rules';

export interface TerminvorschlaegeDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Terminvorschlaege;
  /** N:1-Ziel „Treffen": volle Liste (Hook-Array) — der Block löst Name + Schlüsselfelder selbst auf. */
  treffenList: Treffen[];
  /** Klick auf die Treffen-Relation → overlay.push auf dessen Detail. */
  onOpenTreffen?: (record: Treffen) => void;
  /** 1:N „Treffen" (festgelegter_termin): VOLLE Liste — der Block filtert auf diesen Record. */
  treffenFestgelegterTerminList: Treffen[];
  /** Zeilen-Klick → overlay.push auf das Treffen-Detail (nie der Edit-Dialog). */
  onOpenTreffenFestgelegterTermin: (record: Treffen) => void;
  /** Kontextuelles „+": öffnet den Treffen-Dialog mit diesem Record vorgesetzt. */
  onAddTreffenFestgelegterTermin?: () => void;
  /** 1:N „Antworten" (terminvorschlag): VOLLE Liste — der Block filtert auf diesen Record. */
  antwortenList: Antworten[];
  /** Zeilen-Klick → overlay.push auf das Antworten-Detail (nie der Edit-Dialog). */
  onOpenAntworten: (record: Antworten) => void;
  /** Kontextuelles „+": öffnet den Antworten-Dialog mit diesem Record vorgesetzt. */
  onAddAntworten?: () => void;
}

export function TerminvorschlaegeDetails({
  record,
  treffenList,
  onOpenTreffen,
  treffenFestgelegterTerminList,
  onOpenTreffenFestgelegterTermin,
  onAddTreffenFestgelegterTermin,
  antwortenList,
  onOpenAntworten,
  onAddAntworten,
}: TerminvorschlaegeDetailsProps) {
  // attachments are a write to this record — read-only without the platform right
  const perms = usePermissions();
  const treffenTarget = treffenList.find(r => r.record_id === extractRecordId(record.fields.treffen));
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('terminvorschlaege', 'termin')} value={record.fields.termin} format="datetime" />
        <RecordField label={fieldLabel('terminvorschlaege', 'anmerkung')} value={record.fields.anmerkung} format="text" />
      </RecordSection>

      {/* N:1 — verknüpfte Records: IMMER klickbar, nie eine Text-Sackgasse. */}
      <RecordSection title={t('relations')} cols={1}>
        <RecordRelation
          label={fieldLabel('terminvorschlaege', 'treffen')}
          name={treffenTarget ? (displayNameOf('treffen', treffenTarget.fields as Record<string, unknown>) || '—') : '—'}
          meta={[treffenTarget?.fields.ort, treffenTarget?.fields.organisator_vorname].filter(Boolean).join(' · ') || undefined}
          onClick={treffenTarget && onOpenTreffen ? () => onOpenTreffen!(treffenTarget!) : undefined}
        />
      </RecordSection>

      <SatelliteSection
        title={`${appLabel('treffen')} · ${fieldLabel('treffen', 'festgelegter_termin')}`}
        items={treffenFestgelegterTerminList.filter(r => extractRecordId(r.fields.festgelegter_termin) === record.record_id)}
        map={r => ({ name: displayNameOf('treffen', r.fields as Record<string, unknown>) || appLabel('treffen'), meta: undefined })}
        onOpen={onOpenTreffenFestgelegterTermin}
        onAdd={onAddTreffenFestgelegterTermin}
        getKey={r => r.record_id}
      />

      <SatelliteSection
        title={appLabel('antworten')}
        items={antwortenList.filter(r => extractRecordId(r.fields.terminvorschlag) === record.record_id)}
        map={r => ({ name: displayNameOf('antworten', r.fields as Record<string, unknown>) || appLabel('antworten'), meta: undefined })}
        onOpen={onOpenAntworten}
        onAdd={onAddAntworten}
        getKey={r => r.record_id}
      />

      <RecordAttachments appId={APP_IDS.TERMINVORSCHLAEGE} recordId={record.record_id} readOnly={!perms.canWrite('terminvorschlaege')} />
    </>
  );
}
