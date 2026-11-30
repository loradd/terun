# 0005 — Autenticazione con account aziendale Microsoft

- Stato: Proposto
- Data: 2026-11-30

## Contesto
Gli utenti hanno già un account Microsoft 365 aziendale. Requisito esplicito:
accedere con quello. Non vogliamo gestire password, reset, MFA.

## Decisione
- Microsoft Entra ID come identity provider, protocollo OpenID Connect.
- Due registrazioni app nel tenant: **Terun API** (espone lo scope `access_as_user`
  e gli App roles, es. `Admin`) e **Terun Web** (SPA, redirect URI del portale).
- App **single-tenant**: accettati solo token emessi dal tenant aziendale.
- Frontend: `@azure/msal-browser` / `@azure/msal-react`, Authorization Code + PKCE.
  Mobile (fase 2): MSAL nativo tramite plugin Capacitor, stesso scope.
- API: valida `Authorization: Bearer` con `jose` contro il JWKS di Entra
  (firma, `iss` = tenant, `aud` = Terun API, `exp`, scope `access_as_user`).
- Identità interna legata a `oid` + `tid`; email e nome aggiornati ad ogni accesso.
- Provisioning just-in-time al primo accesso; collocazione nella gerarchia da parte di un Admin,
  con import opzionale del responsabile da Microsoft Graph (`User.Read.All`, consenso admin).
- Autorizzazione applicativa (chi approva cosa) decisa da Terun sulla base della gerarchia,
  non da Entra. Da Entra arriva solo il ruolo `Admin`.
- Sviluppo e test: `AUTH_MODE=dev` abilita un login fittizio con utenti di seed.
  All'avvio, se `NODE_ENV=production` e `AUTH_MODE=dev`, il processo termina.

## Alternative
- Backend-for-frontend con cookie di sessione httpOnly: nessun token nel browser,
  più sicuro per il solo web, ma da duplicare per il mobile. Rivalutabile se il
  security review lo richiede.
- Account locali email/password: costi di sicurezza e gestione non giustificati.

## Conseguenze
- Serve un amministratore del tenant per registrare le app e concedere i consensi.
- Collaboratori esterni senza account aziendale: possibili come *guest* B2B nel tenant.
- I test e2e girano in modalità dev; il flusso Entra reale va verificato a mano
  in preview prima del primo rilascio.
