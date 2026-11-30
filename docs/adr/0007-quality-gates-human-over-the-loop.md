# 0007 — Quality gate e sviluppo human over the loop

- Stato: Proposto
- Data: 2026-11-30

## Contesto
Gran parte del codice sarà prodotto da un agente AI. Vogliamo velocità senza
perdere controllo: gli umani decidono cosa fare e cosa entra in `main`.

## Decisione
Adottare il processo descritto in `docs/process.md`:
- quattro gate (spec, piano, CI, PR) di cui tre umani;
- regole per l'agente in `CLAUDE.md`;
- `main` protetto, CODEOWNERS su aree sensibili, PR piccole;
- CI bloccante: format, lint con confini tra moduli, typecheck, unit, integrazione su Postgres,
  e2e Playwright dei criteri di accettazione, drift di migrazioni e OpenAPI, gitleaks, audit dipendenze;
- Conventional Commits.

## Conseguenze
- Più lento il primo giorno, più veloce dal secondo: le regressioni le trova la CI,
  le decisioni le prende chi ne risponde.
- Le regole valgono anche per gli sviluppatori umani.
