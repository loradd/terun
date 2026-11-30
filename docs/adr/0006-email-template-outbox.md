# 0006 — Email con template configurabili e outbox

- Stato: Proposto
- Data: 2026-11-30

## Contesto
A conclusione di una trasferta (e poi del resoconto mensile) va inviata una mail
in un formato deciso dall'azienda, che può cambiare senza rilasciare codice.

## Decisione
- Template in DB, per evento (`trip.approved`, `trip.rejected`, `trip.submitted`, ...):
  destinatari (ruoli: richiedente, responsabile, indirizzi fissi es. amministrazione),
  oggetto e corpo Handlebars, allegati (CSV, PDF), stato attivo, versione.
- Variabili disponibili documentate e validate: un template che usa una variabile
  inesistente non si salva.
- Anteprima con dati di esempio obbligatoria nell'editor; modifiche ai template registrate in audit.
- Pattern **transactional outbox**: cambio stato e riga in `outbox` nella stessa transazione;
  un worker invia, ritenta con backoff, registra l'esito; chiave di idempotenza per evento.
- Trasporto dietro un'interfaccia `MailTransport`:
  - dev/test: Mailpit (SMTP locale con interfaccia web);
  - produzione: Microsoft Graph `sendMail` da una casella di servizio (coerente con M365)
    oppure SMTP aziendale. Scelta da confermare con l'IT.

## Alternative
- Template nel codice: ogni modifica di formato richiede un rilascio.
- Invio diretto nella richiesta HTTP: mail perse se il server cade, duplicate sui retry.

## Conseguenze
- Serve un processo worker (può girare nello stesso deployable all'inizio).
- I template sono contenuto sensibile: modificabili solo dagli Admin.
