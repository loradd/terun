# 0001 — TypeScript e monorepo pnpm

- Stato: Proposto
- Data: 2026-11-30

## Contesto
Web, API e in futuro mobile condividono tipi, regole di validazione e calcoli
(ore, giorni di ferie, rimborsi km). Il codice sarà scritto in buona parte da un
agente e revisionato da umani: servono errori il più possibile a compile-time.

## Decisione
- TypeScript con `strict`, `noUncheckedIndexedAccess`, niente `any` (lint).
- Monorepo pnpm workspaces: `apps/api`, `apps/web`, `packages/shared`.
- Node 22 LTS, versione fissata in `.nvmrc` e `packageManager`.

## Alternative
- Backend Java/Kotlin (Spring) o .NET: ottimi in ambito enterprise e con
  Microsoft, ma due linguaggi e niente condivisione diretta dei tipi col frontend.
- Repo separati: più attrito per modifiche che attraversano API e UI.

## Conseguenze
- Un solo linguaggio, un solo set di strumenti di qualità.
- Un cambio di contratto rompe la build di entrambi i lati: voluto.
