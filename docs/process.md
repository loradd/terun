# Processo di sviluppo — Human over the loop

> Stato: **PROPOSTA**.

Il codice può essere scritto da un agente AI, ma **le decisioni e l'ingresso
nel ramo principale restano umani**. L'umano non esegue ogni passo:
approva ai cancelli (gate) definiti sotto e può fermare il lavoro in qualsiasi momento.

## 1. Flusso di una funzionalità

```
 ① Spec ──[G1 umano]──▶ ② Piano ──[G2 umano]──▶ ③ Implementazione ──[G3 CI]──▶ ④ PR ──[G4 umano]──▶ merge
```

| Fase | Chi produce | Output | Gate |
|------|-------------|--------|------|
| ① Spec | umano o agente | `docs/specs/NNN-*.md` con criteri di accettazione | **G1**: l'umano porta la spec a `Approvata` |
| ② Piano | agente | sezione "Piano" nella spec: file toccati, migrazioni, dipendenze nuove, rischi | **G2**: l'umano approva il piano |
| ③ Implementazione | agente | commit piccoli su branch dedicato | **G3**: tutti i controlli automatici verdi |
| ④ Pull request | agente | PR con template compilato | **G4**: review e merge solo umani |

Una scelta architetturale nuova richiede un ADR (`docs/adr/`) approvato prima del codice.

## 2. Controlli automatici (G3)

Locali (pre-commit con lefthook, veloci) e in CI su ogni PR:

| Controllo | Strumento | Blocca la merge |
|-----------|-----------|-----------------|
| Formattazione | Prettier | Sì |
| Lint (incl. confini tra moduli) | ESLint + `import/no-restricted-paths` | Sì |
| Tipi | `tsc --noEmit`, `strict` | Sì |
| Test unitari | Vitest; copertura ≥ 90% su `domain/` | Sì |
| Test di integrazione | Vitest + Postgres reale (service container) | Sì |
| Test e2e dei criteri di accettazione | Playwright | Sì |
| Migrazioni coerenti con lo schema | `prisma migrate diff --exit-code` | Sì |
| Contratto API invariato o aggiornato | diff OpenAPI generato vs committato | Sì |
| Segreti nel codice | gitleaks | Sì |
| Vulnerabilità dipendenze | `pnpm audit --prod` (high/critical) | Sì |
| Licenze dipendenze | lista consentita | Sì |

## 3. Revisione umana (G4)

- `main` protetto: niente push diretti, niente force push, PR obbligatoria,
  almeno **1 approvazione umana**, CI verde, branch aggiornato.
- `CODEOWNERS` impone la revisione del responsabile su aree sensibili:
  migrazioni DB, autenticazione/autorizzazione, template email, CI, dipendenze.
- PR piccole: obiettivo < 400 righe modificate (escluso codice generato).
- Il template PR chiede: spec di riferimento, cosa è cambiato, come verificarlo,
  migrazioni, nuove dipendenze, rischi, screenshot.

## 4. Regole per l'agente

Sono in `CLAUDE.md` alla radice. In sintesi l'agente:
- non fa merge, non scrive su `main`, non fa force push;
- non aggiunge dipendenze, non cambia lo schema DB, non tocca auth/permessi,
  non introduce pattern nuovi **senza un piano approvato** che li citi;
- esegue tutti i controlli locali prima di ogni commit e riporta l'esito reale;
- quando una spec è ambigua si ferma e chiede, non inventa regole di business;
- non legge né scrive segreti reali; usa solo dati fittizi.

## 5. Definition of Done

- [ ] Criteri di accettazione della spec coperti da test automatici
- [ ] Controlli G3 verdi
- [ ] Migrazioni revisionate e reversibili (o motivato perché no)
- [ ] Audit log presente per ogni transizione di stato
- [ ] Testi UI in italiano, accessibilità di base (label, focus, contrasto)
- [ ] Documentazione aggiornata (spec, ADR, README)
- [ ] Approvazione umana della PR

## 6. Ambienti

| Ambiente | Scopo | Dati |
|----------|-------|------|
| locale | sviluppo; Docker Compose con Postgres + Mailpit | seed fittizi |
| preview (opzionale) | un'istanza per PR, per la verifica umana | seed fittizi |
| produzione | rilascio manuale da tag, dopo approvazione | reali |

In locale e in preview le email non escono mai: vanno a Mailpit.
