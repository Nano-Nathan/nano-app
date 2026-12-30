---
status: review
owner: K.L.E.O
depends_on: []
updated: 2026-12-30
---

# Standard users

Every app needs a first admin and a way to bring in the rest of its users. Each one wrote its own script and its own invitation; the core gives both, off by default.

## Scope

- **Initial admin**: at startup, in an app without users, a user with the email `admin@nano-app.com` (or the configured one), the password the app gives and the highest role. Without a password it creates nobody.
- **Highest role**: the `adminRoles` of Better Auth's admin plugin, with no option of its own.
- **Invitations**: only that role invites, with a role and an email. The link works once, for 7 days, only for that email, and is mailed when the app says how. The guest signs up with a password or a social provider, and later uses both. With them on, nobody signs up without one.
- **First sign-in**: the backend closes everything to the initial admin until it has its own password and an email confirmed with a link.
- **Views**: the login accepts the invitation and shows the first sign-in; `InviteForm` invites.

## Left out

- Listing and cancelling pending invitations.
- Moving the apps that have their own to this one.

## Done when

- A new app with a password in its environment signs in, finishes the first sign-in and invites a user, with no script.
- An app that sets neither option behaves as before.

## Log

- 2026-12-29 · K.L.E.O · The maintainer approved the proposal: the five points of the scope.
- 2026-12-29 · K.L.E.O · Implemented on `feat/standard-users`. Choices of the implementation, to validate: `admin` requires `sendConfirmation`; the link that confirms the email lasts 1 hour and asks the session of the same admin; the initial email keeps signing in until the real one is confirmed, so a wrong one is corrected.
- 2026-12-30 · K.L.E.O · The maintainer decided that every invitation has an email, that it is accepted with a password or Google, and that whoever invites vouches for the email. Implemented on `feat/invitation-google`.
