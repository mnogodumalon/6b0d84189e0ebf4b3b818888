/**
 * widgets/JoinQr.tsx — the plan's public pages as BOUND QR codes and links.
 *
 * @since 2026-11-26 (a QR view asked for its page by an entity the page has no link to and
 *        read „noch nicht veröffentlicht“ over a published page)
 *
 * GENERATED FROM THE PLAN — one component and one hook per public page, already tied to
 * its page. Place it; never name an entity or a slug, never call PublicPageQr or
 * usePublicPageLink yourself for a page listed here:
 *   <TerminAbstimmenQr recordId={<id of the treffen record>} size="34vh" />   → #/public/termin-abstimmen?…=<that record>
 * Every component takes the QR's own props (size, showLink, linkClassName …).
 */
import { PublicPageQr, usePublicPageLink, type PublicPageQrProps } from '@/components/widgets/PublicPageQr';

type QrProps = Omit<PublicPageQrProps, 'entity' | 'recordId' | 'page'>;
type ForRecord = QrProps & { recordId: string | null | undefined };

/** „termin-abstimmen“ for ONE treffen record — Teilnehmer öffnen den Link zu einem Treffen, sehen Titel, Ort und die vorgeschlagenen Termine, tragen ihren Namen ein und antworten je Terminvorschlag mit Ja, V */
export function TerminAbstimmenQr({ recordId, ...qr }: ForRecord) {
  return <PublicPageQr entity="treffen" recordId={recordId} page="termin-abstimmen" {...qr} />;
}
export function useTerminAbstimmenLink(recordId: string | null | undefined) {
  return usePublicPageLink('treffen', recordId, 'termin-abstimmen');
}
