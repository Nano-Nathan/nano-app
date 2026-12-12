---
status: todo
owner: null
depends_on: []
updated: 2026-12-12
---

# Candidate tools

Not tied to a milestone: taken only when the maintainer asks. Free tiers seen on https://itsfree.dev/es (2026-12-12), kept here so they are not searched for again. Email is already solved with Resend.

## Candidates

- **Sentry**: errors and traces from the backend and the frontend (free: 5,000 errors and 5 M spans a month). The most useful one: dev and prd today have no error tracking.
- **Uptime monitor with a status page** (50 monitors every 5 minutes, free): alerts when prd is down, from outside the cluster.
- **Groq or Gemini API**: free model inference, only if an app needs an AI feature.
- **Plausible**: cookieless web analytics; self-hosted in the cluster has no limits.

## Where to look

Sources an agent checks before adding a dependency or drawing an asset by hand:

- **Brand logos**: https://svgl.app (SVG logos of companies, often in light and dark). Copy the single SVG an app needs; do not add it as a dependency. UI icons stay with `@tabler/icons-react`, which already has many brands (`IconBrandGoogle`, `IconBrandGithub`): use svgl only for a logo in color or one Tabler lacks.
- **Free services**: https://itsfree.dev/es, a curated list of free tiers, when a feature needs an external service.

## Left out

Vercel, Netlify, Supabase, Neon, Turso and Clerk: they replace what nano-app already does (cluster, Drizzle, Better Auth) and tie the apps to a provider.

## Log

- 2026-12-12 · K.L.E.O · Listed from itsfree.dev at the maintainer's request; nothing decided.
- 2026-12-12 · K.L.E.O · Added svgl and itsfree.dev as sources to check.
