# 001 — Trasferte: inserimento, approvazione, invio email

- Stato: **Bozza** (vedi domande aperte)
- Responsabile: da definire
- ADR collegati: 0002, 0003, 0005, 0006

## Problema e obiettivo
Oggi le trasferte vengono raccolte a mano e riassunte a fine mese.
Obiettivo: il dipendente registra la trasferta con le spese, il responsabile
la approva dal portale, e il sistema invia automaticamente una mail nel
formato configurato dall'azienda.

## Attori e permessi
| Attore | Può |
|--------|-----|
| Dipendente | creare, modificare (solo in Bozza/Rifiutata), inviare, annullare le proprie trasferte |
| Responsabile (antenato nella gerarchia) | vedere e approvare/rifiutare le trasferte dei propri sottoposti; non le proprie |
| Admin | configurare gerarchia e template email; vedere tutto |

L'accesso avviene con account aziendale Microsoft (ADR 0005).

## Flusso e stati
```
Bozza ──invia──▶ Inviata ──approva──▶ Approvata ──mail inviata──▶ Chiusa
  ▲                │   └──rifiuta (nota obbligatoria)──▶ Rifiutata
  └───riapri───────┘◀──────────────────────────────────────┘
Bozza / Inviata ──annulla──▶ Annullata
```
Ogni transizione registra chi, quando, stato precedente/successivo e nota.

## Dati
**Trasferta:** data/ora partenza e rientro, destinazione (città, paese),
cliente/commessa, motivo, mezzo (auto propria, auto aziendale, treno, aereo, altro),
km percorsi (se auto propria), note.

**Spese (0..n):** data, categoria (trasporto, alloggio, vitto, pedaggi/parcheggi, km, altro),
descrizione, importo, valuta, pagata da (dipendente / carta aziendale), ricevuta (foto/PDF).

**Template email (Admin):** evento, destinatari, oggetto, corpo, allegati, attivo.

## Criteri di accettazione
- **AC-1** Dato un dipendente autenticato, quando crea una trasferta con i campi obbligatori,
  allora la trova in stato Bozza nell'elenco "Le mie trasferte".
- **AC-2** Dato una Bozza senza destinazione o con rientro prima della partenza,
  quando prova a inviarla, allora riceve un errore sul campo e lo stato non cambia.
- **AC-3** Data una Bozza valida, quando la invia, allora passa a Inviata, non è più modificabile
  e compare nelle "Da approvare" del suo responsabile diretto.
- **AC-4** Dato un responsabile, quando approva una trasferta di un suo sottoposto (diretto o indiretto),
  allora passa ad Approvata e viene accodata la mail configurata per `trip.approved`.
- **AC-5** Dato un responsabile, quando rifiuta senza nota, allora riceve un errore;
  con nota, la trasferta passa a Rifiutata e il richiedente vede la nota.
- **AC-6** Dato un utente che non è antenato del richiedente (o è il richiedente stesso),
  quando prova ad approvare, allora riceve 403 e lo stato non cambia.
- **AC-7** Dato un template `trip.approved` attivo, quando la mail viene inviata, allora
  destinatari, oggetto e corpo corrispondono al template valorizzato con i dati della trasferta
  e la trasferta passa a Chiusa. Se l'invio fallisce viene ritentato e l'errore è visibile all'Admin.
- **AC-8** Dato un Admin, quando modifica un template usando una variabile inesistente,
  allora il salvataggio è rifiutato; con variabili valide vede l'anteprima prima di salvare.
- **AC-9** Il totale spese e il rimborso km mostrati al responsabile coincidono con quelli della mail.

## Fuori ambito (per questa spec)
Resoconto mensile aggregato, presenze, straordinari, ferie, permessi, reperibilità,
anticipi di cassa, OCR ricevute, multi-valuta con cambio automatico, app nativa.

## Domande aperte (bloccano l'approvazione della spec)
1. **Formato email:** hai un esempio della mail/resoconto attuale (anche anonimizzato)?
   A chi va (solo responsabile, amministrazione, entrambi)? Allegato Excel/CSV, PDF o solo testo?
2. **Quando parte la mail:** a ogni trasferta approvata, oppure un riepilogo di tutte le trasferte del mese?
3. **Rimborso km:** tariffa fissa €/km aziendale o tabelle ACI per veicolo?
4. **Diaria / indennità di trasferta:** esiste? Importi Italia/estero, regole su orari e pernottamento?
5. **Ricevute:** obbligatorie sopra una soglia? Conservazione per quanto tempo?
6. **Approvazione:** basta il responsabile diretto o serve un secondo livello (es. sopra una soglia di spesa)?
7. **Invio email:** casella di servizio M365 (Microsoft Graph) o SMTP aziendale?

## Piano
Da scrivere dopo l'approvazione della spec.
