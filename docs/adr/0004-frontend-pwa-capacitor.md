# 0004 — Frontend React PWA, mobile con Capacitor

- Stato: Proposto
- Data: 2026-11-30

## Contesto
Si parte dal portale web, ma l'inserimento rapido (spese in trasferta,
interventi in reperibilità) è naturale da telefono.

## Decisione
- React + Vite, React Router, TanStack Query, React Hook Form + Zod (stessi schemi dell'API).
- Componenti UI accessibili (Radix/shadcn) e layout mobile-first.
- Fase 1: PWA installabile (manifest + service worker), foto scontrino da fotocamera via browser.
- Fase 2: stesso codice impacchettato con Capacitor per App Store / Play Store
  (MSAL nativo, notifiche push, fotocamera).

## Alternative
- React Native / Expo: UX più nativa, ma seconda UI da mantenere.
- Flutter: altro linguaggio, nessuna condivisione con l'API.

## Conseguenze
- Una sola UI per web e mobile. Se in futuro servisse un'app davvero nativa,
  gli schemi `packages/shared` restano riutilizzabili da React Native.
