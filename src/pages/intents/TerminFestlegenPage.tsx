/**
 * Termin festlegen — 3-Schritt-Wizard.
 * Steps: 1) Offenes Treffen wählen → 2) Terminvorschlag dieses Treffens wählen → 3) Prüfen & festlegen.
 * Reads: treffen (offen), terminvorschlaege, antworten (Zählung pro Vorschlag, im Hook). Writes: treffen (festgelegter_termin, status=festgelegt).
 * Composes: IntentWizardShell, EntitySelectStep, StepNav, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { format, parseISO } from 'date-fns';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldDate } from '@/lib/journey';
import { useTerminFestlegenFlow } from '@/lib/journey/flows/TerminFestlegen';
import { dateFnsLocale, tx } from '@/i18n';

function readDate(iso: string | null): string {
  if (!iso) return '';
  try {
    return format(parseISO(iso), 'EEE, dd.MM.yyyy HH:mm', { locale: dateFnsLocale() });
  } catch {
    return iso;
  }
}

export default function TerminFestlegenPage() {
  const [step, setStep] = useState(1);
  const flow = useTerminFestlegenFlow({
    steps: { treffen: 1, festgelegter_termin: 2 },
    items: {
      treffen: r => ({
        id: r.id,
        title: fieldText(r, 'titel'),
        subtitle: [fieldText(r, 'ort'), fieldText(r, 'organisator_nachname')].filter(Boolean).join(' · '),
      }),
      festgelegter_termin: r => ({
        id: r.id,
        title: readDate(fieldDate(r, 'termin')) || tx('Ohne Datum'),
        subtitle: fieldText(r, 'anmerkung'),
      }),
    },
  });

  const treffenRecord = flow.targets.treffen.record;
  const treffenTitle = treffenRecord ? fieldText(treffenRecord, 'titel') : '';

  return (
    <IntentWizardShell
      title={tx('Termin festlegen')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Wähle für ein offenes Treffen den Termin, der gelten soll.'),
        needs: [tx('Ein offenes Treffen mit Terminvorschlägen')],
      }}
    >
      <WizardStep label={tx('Treffen')} description={tx('Welches offene Treffen soll einen Termin bekommen?')}>
        <EntitySelectStep
          {...flow.picks.treffen.select}
          {...flow.pick('treffen')}
          avatar="none"
          searchPlaceholder={tx('Titel, Ort oder Nachname …')}
          emptyText={tx('Es gibt kein offenes Treffen. Lege zuerst ein Treffen mit Terminen an.')}
        />
      </WizardStep>

      <WizardStep label={tx('Terminvorschlag')} description={tx('Welcher Vorschlag wird der Termin? Die Zahlen zeigen die bisherigen Antworten.')}>
        {flow.targets.treffen.selectedId ? (
          <EntitySelectStep
            {...flow.picks.festgelegter_termin.select}
            {...flow.pick('festgelegter_termin')}
            avatar="none"
            searchPlaceholder={tx('Anmerkung suchen …')}
            emptyText={tx('Für dieses Treffen gibt es keine Terminvorschläge.')}
          />
        ) : (
          <StepNav onBack={() => setStep(1)} nextDisabled>
            {tx('Dieser Schritt braucht die Auswahl eines Treffens aus Schritt 1.')}
          </StepNav>
        )}
      </WizardStep>

      <WizardStep label={tx('Prüfen')} description={tx('Alles richtig? Dann wird das Treffen festgelegt.')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            confirmLabel={tx('Termin festlegen')}
            whatHappensNext={tx('Das Treffen wird auf „festgelegt“ gesetzt und der gewählte Termin gespeichert.')}
          />
        )}
      </WizardStep>

      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          undo={flow.undo}
          title={treffenTitle ? tx`${treffenTitle} ist festgelegt` : tx('Termin festgelegt')}
          actions={{ copy: false, print: false }}
          next={[
            { label: tx('Weiteres Treffen festlegen'), onClick: flow.reset },
            { label: tx('Neues Treffen anlegen'), href: '#/intents/treffen-anlegen' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
          whatHappensNext={tx('Teilnehmende sehen jetzt den festgelegten Termin.')}
        />
      )}
    </IntentWizardShell>
  );
}
