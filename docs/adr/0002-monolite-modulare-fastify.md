# 0002 — Monolite modulare con Fastify e contratti Zod

- Stato: Proposto
- Data: 2026-11-30

## Contesto
Dominio di medie dimensioni, un team piccolo, un solo database.
I microservizi aggiungerebbero costi operativi senza benefici reali.

## Decisione
- Un'unica API Fastify organizzata in moduli (`org`, `approvals`, `trips`,
  `notifications`, poi `attendance`, `reports`).
- Ogni modulo: `domain/` (puro) → `application/` (casi d'uso) → `infra/` e `http/`.
- Confini verificati dal lint: un modulo importa solo l'`index.ts` di un altro.
- Schemi Zod in `packages/shared`, usati con `fastify-type-provider-zod`;
  OpenAPI generato e committato.
- Errori HTTP in formato RFC 9457 (Problem Details).

## Alternative
- NestJS: struttura imposta e DI, ma più magia (decoratori) e più codice da revisionare.
- Next.js full-stack: comodo per il web, meno adatto a un'API servita anche a un'app mobile.

## Conseguenze
- La logica di business è testabile senza HTTP né DB.
- Se un modulo dovesse crescere molto, è estraibile perché i confini sono già netti.
