# Spec Delta

## Purpose

Lets people sign in with accounts managed by the organization itself, with strong authentication, and lets administrators manage the user lifecycle.

## ADDED Requirements

### Requirement: Sign-in through the organization's identity provider
Users SHALL sign in through the organization's identity provider; the application SHALL never receive or store passwords.

#### Scenario: IA-001 First sign-in links the identity to a user
- **GIVEN** "E1" was invited by an administrator
- **WHEN** "E1" completes sign-in for the first time
- **THEN** "E1" lands on the home screen
- **AND** the identity is linked to user "E1" by issuer and subject
- **TAGS** @app @ui

#### Scenario: IA-002 Unknown identity is refused
- **GIVEN** a valid identity that was never invited
- **WHEN** it completes sign-in
- **THEN** access is refused with message key "auth.notInvited"
- **TAGS** @app

#### Scenario: IA-003 Suspended user is refused
- **GIVEN** "E1" is suspended
- **WHEN** "E1" calls any protected endpoint with a valid token
- **THEN** the response is "403" with problem type "user-suspended"
- **TAGS** @api

#### Scenario: IA-004 Token from another issuer is refused
- **GIVEN** a token signed by an issuer that is not configured
- **WHEN** it is used on a protected endpoint
- **THEN** the response is "401"
- **TAGS** @api

### Requirement: Strong authentication
The identity provider SHALL require multi-factor authentication or a passkey for every user.

#### Scenario: IA-005 Sign-in without second factor is not completed
- **GIVEN** "E1" entered a correct password and has no passkey
- **WHEN** "E1" skips the second factor
- **THEN** sign-in is not completed
- **TAGS** @ui

### Requirement: User lifecycle managed by administrators
Administrators SHALL be able to invite, suspend and reactivate users from the application.

#### Scenario: IA-006 Invite a user
- **GIVEN** "A1" is an administrator
- **WHEN** "A1" invites "e5@example.test" as "E5" with manager "M1"
- **THEN** an invitation is sent to "e5@example.test"
- **AND** "E5" appears as "invited" under "M1"
- **TAGS** @app @ui

#### Scenario: IA-007 Suspend a user
- **GIVEN** "E1" is active
- **WHEN** "A1" suspends "E1"
- **THEN** "E1" cannot sign in
- **AND** pending approvals assigned to "E1" are listed for reassignment
- **TAGS** @app

### Requirement: Signed-in work continues offline
A signed-in user SHALL keep working on local data while offline even if the access token expires, and SHALL be asked to sign in again only when synchronization needs it and the refresh fails.

#### Scenario: IA-008 Expired token while offline
- **GIVEN** "E1" is signed in on a phone
- **AND** the phone is offline
- **AND** the access token expired
- **WHEN** "E1" records an expense
- **THEN** the expense is saved locally
- **TAGS** @ui @offline

#### Scenario: IA-009 Sign-out wipes local data
- **GIVEN** "E1" has local unsynced data
- **WHEN** "E1" signs out
- **THEN** the app warns that unsynced items will be lost and asks for confirmation
- **AND** after confirmation no data of "E1" remains on the device
- **TAGS** @ui
