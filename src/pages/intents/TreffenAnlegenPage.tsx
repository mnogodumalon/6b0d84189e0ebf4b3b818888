/**
 * Treffen anlegen — 3-Schritt-Wizard.
 * Steps: 1) Treffen beschreiben → 2) Terminvorschläge erfassen → 3) Prüfen & anlegen.
 * Reads: —. Writes: treffen, terminvorschlaege (mehrere pro Lauf, über flow.lists).
 * Composes: IntentWizardShell, Bound, ListEntries, StepNav, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { Bound } from '@/components/blocks/Bound';
import { ListEntries } from '@/components/blocks/ListEntries';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { useTreffenAnlegenFlow } from '@/lib/journey/flows/TreffenAnlegen';
import { tx } from '@/i18n';

export default function TreffenAnlegenPage() {
  const [step, setStep] = useState(1);
  const flow = useTreffenAnlegenFlow({
    steps: {
      titel: 1,
      beschreibung: 1,
      ort: 1,
      organisator_vorname: 1,
      organisator_nachname: 1,
      termin: 2,
      anmerkung: 2,
    },
  });

  return (
    <IntentWizardShell
      title={tx('Treffen anlegen')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Lege ein Treffen an und schlage mehrere Termine zur Abstimmung vor.'),
        needs: [tx('Titel des Treffens'), tx('Dein Name'), tx('Ein paar mögliche Termine')],
      }}
    >
      <WizardStep label={tx('Treffen')} description={tx('Worum geht es und wer organisiert es?')}>
        <div className="space-y-4">
          <Bound form={flow.forms.treffen} name="titel" />
          <Bound form={flow.forms.treffen} name="beschreibung" rows={3} />
          <Bound form={flow.forms.treffen} name="ort" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Bound form={flow.forms.treffen} name="organisator_vorname" />
            <Bound form={flow.forms.treffen} name="organisator_nachname" />
          </div>
          <StepNav
            hideBack
            onNext={() => flow.validateStep(1)}
            nextStepLabel={tx('Terminvorschläge')}
          />
        </div>
      </WizardStep>
      <WizardStep
        label={tx('Termine')}
        description={tx('Schlage mindestens einen Termin vor — über alle wird später abgestimmt.')}
      >
        <div className="space-y-4">
          <ListEntries list={flow.lists.terminvorschlaege}>
            <Bound form={flow.forms.terminvorschlaege} name="termin" />
            <Bound form={flow.forms.terminvorschlaege} name="anmerkung" />
          </ListEntries>
          <StepNav
            onBack={() => setStep(1)}
            onNext={() => flow.validateStep(2)}
            nextStepLabel={tx('Prüfen')}
          />
        </div>
      </WizardStep>
      <WizardStep label={tx('Prüfen')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            items={[{ key: 'status', label: tx('Status'), value: tx('Offen') }]}
            whatHappensNext={tx('Das Treffen wird mit allen Terminvorschlägen angelegt, danach kann abgestimmt werden.')}
          />
        )}
      </WizardStep>
      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          next={[
            { label: tx('Termin festlegen'), href: '#/intents/termin-festlegen' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
        />
      )}
    </IntentWizardShell>
  );
}
