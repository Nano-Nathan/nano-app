---
status: todo
owner: null
depends_on: []
updated: 2026-12-23
---

# Login protection

Slow down password guessing from inside the app. Cloudflare only filters by country: a rule on the login path would tie it to the routes of each app and stop working in silence when one changes.

## Scope

- **Attempt limit** on sign-in and sign-up, per IP and per account, so changing IP does not reset the count of an account.
- **Captcha**, with Cloudflare Turnstile as the first candidate. To decide: always, or only after some failed attempts.
- **Same error** for an unknown mail and a wrong password, so the form does not reveal who has an account.
- **Real client IP** behind the Cloudflare Tunnel (`CF-Connecting-IP`), trusted only when the request comes through the tunnel. Without it every visitor could share one counter.

Check first what Better Auth already gives (rate limit and captcha plugin) before writing anything. With more than one replica the counters cannot live in memory.

## Left out

- Rules per path in Cloudflare.
- personal-app: it gets no new versions.

## Done when

- Going over the limit on the sign-in answers 429, and the count holds across replicas.
- The sign-in rejects a request with no valid captcha token when the captcha applies.
- An unknown mail and a wrong password get the same answer.

## Log

- 2026-12-23 · K.L.E.O · Written at the maintainer's request after publishing personal-app on finance.nano-app.com. Nothing decided yet.
