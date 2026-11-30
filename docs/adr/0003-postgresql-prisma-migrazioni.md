# 0003 — PostgreSQL e Prisma con migrazioni versionate

- Stato: Proposto
- Data: 2026-11-30

## Contesto
Dati relazionali (utenti, gerarchia, richieste, spese), transazioni necessarie
(cambio stato + outbox email), query ricorsive sulla gerarchia.

## Decisione
- PostgreSQL 16 in tutti gli ambienti, in locale tramite Docker Compose
  (niente SQLite in dev: stessa semantica che in produzione).
- Prisma come ORM; **solo migrazioni versionate** (`prisma migrate dev` in locale,
  `prisma migrate deploy` in rilascio). `db push` vietato fuori da prototipi usa e getta.
- Le migrazioni sono soggette a CODEOWNERS (revisione obbligatoria del responsabile).
- Importi in centesimi interi (`integer`), mai `float`. Date di calendario come `date`,
  istanti come `timestamptz`, fuso orario di riferimento `Europe/Rome`.
- Query ricorsive (gerarchia) in SQL esplicito con `$queryRaw` tipizzato.

## Alternative
- Drizzle/Kysely: più vicini a SQL, meno strumenti di migrazione e meno diffusi.
- SQLite: semplice, ma diverge da Postgres su tipi, concorrenza e CTE.

## Conseguenze
- Serve Docker in locale.
- Ogni modifica allo schema è visibile come SQL nella PR.
