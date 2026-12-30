# First admin and invitations

Use this to start an app with an admin of its own and let that admin bring in the other users.

## Turn them on in the backend

Both need Better Auth's admin plugin and the sign-in with a password:

```ts
import { admin } from 'better-auth/plugins';
import { sendMail } from '@nano-app/plugins/mail';

createNanoApp({
  auth: {
    emailAndPassword: { enabled: true },
    trustedOrigins: [process.env.FRONTEND_URL!],
    plugins: [admin({ adminRoles: ['trainer'], defaultRole: 'student', roles })],
    admin: {
      password: process.env.ADMIN_PASSWORD,
      sendConfirmation: async ({ email, url }) => {
        await sendMail({ to: email, subject: 'Confirm your email', text: url });
      },
    },
    invitations: {
      sendInvitation: async ({ email, url }) => {
        await sendMail({ to: email, subject: 'You were invited', text: url });
      },
    },
  },
});
```

The admin gets the first of the `adminRoles`, and only those roles invite. See the [options](/reference/backend#standard-users).

## Sign in for the first time

1. Start the app with `ADMIN_PASSWORD` set and an empty database.
2. Sign in with `admin@nano-app.com` and that password. The login asks a new password and a real email; nothing else opens.
3. Open the link of the mail and confirm.

If the mail does not arrive, sign in again with `admin@nano-app.com` and the new password, and correct the email. Once confirmed, sign in with the real one: `ADMIN_PASSWORD` is no longer used.

## Invite

Show the form on a page of the admin:

```tsx
// src/app/invite/page.tsx
import { InviteForm } from '@nano-app/mantine';
import { createPage } from '@nano-app/frontend/server';

export default createPage({ redirect: '/login', roles: ['trainer'] }, () => <InviteForm />);
```

It asks a role and the email of the guest and gives a link to share, which it also mails with `sendInvitation`. The link opens the login, where the guest creates the account with that email: any other answers `nano.auth.INVITATION_EMAIL` and leaves the invitation unused.

Hide the sign-up from the login, which would answer that it needs an invitation:

```tsx
export default createLoginPage({ signUp: false });
```

## Password and Google

With [Google](./social-login) in the backend and in the `providers` of the login, the link also offers to sign up with it. Later the guest signs in both ways:

- **After a password**: "Continue with Google" with the same email signs in the same user, when Google says that email is verified.
- **After Google**: "Forgot your password?" mails a link that sets a password. It needs [`sendResetPassword`](/reference/controllers#authcontroller).

Whoever invites vouches for the email: nano-app does not ask the guest to verify it. Invite only emails you know.
