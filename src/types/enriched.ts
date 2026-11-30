import type { Antworten, Terminvorschlaege, Treffen } from './app';

export type EnrichedTreffen = Treffen & {
  festgelegter_terminName: string;
};

export type EnrichedTerminvorschlaege = Terminvorschlaege & {
  treffenName: string;
};

export type EnrichedAntworten = Antworten & {
  treffenName: string;
  terminvorschlagName: string;
};
