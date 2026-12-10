---
status: todo
owner: null
depends_on: []
updated: 2026-12-01
---

# roles managed from the UI

## Goal

An admin creates, changes and deletes roles, with their permissions, from the admin page, and assigns them to users, with no change in the code and no deploy. Every nano-app gets it.

## Context

- Today an app defines its roles in code: `admin({ ac, roles })` of Better Auth's admin plugin (`docs/guides/permissions.md`). A new role is a change of code that goes through CI/CD.
- The admin plugin reads `opts.roles` on each call (`hasPermission`, the check of `setRole` that the role exists), never from the database. Verified in its source (`plugins/admin/has-permission.ts`, `routes.ts`).
- Better Auth has no dynamic roles in the admin plugin: issue [#4557](https://github.com/better-auth/better-auth/issues/4557) is open, and PR [#6536](https://github.com/better-auth/better-auth/pull/6536) (`feat(admin): dynamic access control`: a `role` table and `createRole`, `updateRole`, `deleteRole`, `listRoles`, `getRole`) is open since 2025-12-04, last activity 2026-04-05.
- The organization plugin has `dynamicAccessControl`, but its roles belong to an organization (`member.role`): every user in one organization, and two role systems beside the admin plugin's `user.role`. Rejected for that.

## Scope

- A `role` table in `nano_auth` with the shape of PR #6536 (name and permissions), managed with crud's contract on `<auth basePath>/roles` (today read only, `AuthRoles`).
- The permissions a role may take come from the routes: `Access.register` already gathers each route's `permissions`. The UI shows them per resource.
- The backend builds the roles of the admin plugin from the table (`ac.newRole`) at startup and after each write, so `setRole`, `userHasPermission` and the session's `access` work as today.
- To solve before code: Better Auth reading `opts.roles` on each call is not a documented contract, and with several replicas a write in one does not reach the others (read the table on each check, or a short cache).
- Out of scope: roles per organization.

## Done when

An admin creates a role from the UI, assigns it to a user, and that user gets exactly its permissions in the backend and the UI, with no deploy.

## Log

- 2026-12-01 · claude · Written from the analysis with the maintainer. Postponed: roles stay in code for now. If PR #6536 is merged first, this feature uses it instead of its own table.
