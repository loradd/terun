# Regole per agenti AI (e promemoria per gli umani)

Leggi prima: `docs/architecture.md`, `docs/process.md`, gli ADR in `docs/adr/`.

## Flusso obbligatorio
1. Lavora solo su una spec in stato **Approvata** (`docs/specs/`). Se non esiste, proponila e fermati.
2. Scrivi il **Piano** nella spec (file, migrazioni, dipendenze, rischi) e fermati finché un umano non lo approva.
3. Implementa su un branch dedicato, con commit piccoli in Conventional Commits.
4. Prima di ogni commit esegui `pnpm check` (format, lint, typecheck, test) e riporta l'esito reale.
5. Apri la PR compilando il template. Non fare merge.

## Vietato senza approvazione esplicita nel piano
- Aggiungere, rimuovere o aggiornare di major una dipendenza.
- Modificare lo schema DB o scrivere migrazioni.
- Toccare autenticazione, autorizzazione, gerarchia/approvatori, template email, CI.
- Introdurre pattern, librerie o cartelle non previsti dall'architettura.

## Sempre vietato
- Push su `main`, force push, merge di PR, modifica della branch protection.
- Disattivare, saltare o indebolire test e controlli per farli passare.
- Usare `prisma db push` fuori da un prototipo usa e getta; usare `any` o `@ts-ignore` senza commento motivato.
- Leggere, generare o committare segreti reali; usare dati personali reali nei seed o nei test.
- Inventare regole di business (rimborsi, diarie, arrotondamenti, chi approva): se la spec non lo dice, chiedi.

## Convenzioni
- Testi UI e documentazione in italiano; codice e identificatori in inglese.
- Logica di business solo in `domain/`, pura e testata.
- Importi in centesimi interi; date di calendario `YYYY-MM-DD`; fuso `Europe/Rome`.
- Ogni transizione di stato scrive in audit log.
