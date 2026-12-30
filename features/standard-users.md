---
status: review
owner: K.L.E.O
depends_on: []
updated: 2026-12-30
---

# Standard users

Every app needs a first admin and a way to bring in the rest of its users. Each one wrote its own script and its own invitation; the core gives both, off by default.

## Scope

- **Initial admin**: at startup, in an app without users, a user with the email the app gives and the highest role, who is mailed an invitation as any other. While it is not registered, a startup without an invitation in force mails another. Without an email it creates nobody.
- **Highest role**: the `adminRoles` of Better Auth's admin plugin, with no option of its own.
- **Invitations**: an admin creates a user from the table and, from the menu of its actions, invites it, sends the invitation again or cancels it. The link works once, for 7 days, only for that email. The guest accepts with a password or a social provider, as the same user, and later uses both.
- **Closed**: a user not registered and without an invitation in force does not get in with a provider or a reset, and nobody signs up.
- **Views**: `DataTable` shows the actions that apply to each user and the link to copy; the login accepts the invitation and asks the name.

## Left out

- Moving the apps that have their own to this one.

## Done when

- A new app with the email of its admin in its environment mails it an invitation; that admin registers, creates a user and invites it, with no script.
- An app that sets neither option behaves as before.

## Log

- 2026-12-29 · K.L.E.O · The maintainer approved the proposal: the five points of the scope.
- 2026-12-29 · K.L.E.O · Implemented on `feat/standard-users`. Choices of the implementation, to validate: `admin` requires `sendConfirmation`; the link that confirms the email lasts 1 hour and asks the session of the same admin; the initial email keeps signing in until the real one is confirmed, so a wrong one is corrected.
- 2026-12-30 · K.L.E.O · The maintainer decided that every invitation has an email, that it is accepted with a password or Google, and that whoever invites vouches for the email. Implemented on `feat/invitation-google`.
- 2026-12-30 · K.L.E.O · The maintainer decided that users are created from the table and invited from the menu of their actions, with resend and cancel, that accepting completes that user, and that the initial admin registers the same way with its real email. It replaces the initial password, its setup and `InviteForm`. Implemented on `feat/invite-from-users`.
