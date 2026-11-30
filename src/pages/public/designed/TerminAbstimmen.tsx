// Generated from the plan — the page „termin-abstimmen“: its workings are the hook, its look the design.
import { DesignedEntry } from '@/components/public/DesignedEntry';
import { ENTRY_DESIGNS } from '@/config/designs';
import { useTerminAbstimmenPage } from '@/lib/journey/pages/TerminAbstimmen';

export default function TerminAbstimmen() {
  return <DesignedEntry page={useTerminAbstimmenPage()} design={ENTRY_DESIGNS['termin-abstimmen']} />;
}
