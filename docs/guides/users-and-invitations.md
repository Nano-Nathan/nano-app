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
    admin: { email: process.env.ADMIN_EMAIL },
    invitations: {
      login: `${process.env.FRONTEND_URL}/login`,
      sendInvitation: async ({ email, url }) => {
        await sendMail({ to: email, subject: 'You were invited', text: url });
      },
    },
  },
});
```

The admin gets the first of the `adminRoles`, and only those roles invite. See the [options](/reference/backend#standard-users).

## Sign in for the first time

1. Start the app with `ADMIN_EMAIL` set to your email and an empty database.
2. Open the link of the mail, and choose your name and a password, or Google.

If the mail does not arrive, look at the log of the app and start it again: it mails another link unless one is in force.

## Invite

Show the users on a page of the admin:

```tsx
// src/app/users/page.tsx
import { DataTable } from '@nano-app/mantine';
import { createPage } from '@nano-app/frontend/server';

export default createPage({ redirect: '/login', roles: ['trainer'] }, () => (
  <DataTable path="/auth/users" />
));
```

1. Create the user, with its email and its role. Nothing is mailed, and it cannot sign in yet.
2. Open it and choose **Actions → Invite**. The link is mailed with `sendInvitation` and shown to copy.
3. The guest opens the link and chooses a name and a password, or Google.

While the invitation is in force the menu has **Resend invitation**, whose new link replaces the one before, and **Cancel invitation**, after which the link stops working and the user stays. A registered user has none of them.

Hide the sign-up from the login, which would answer that it needs an invitation:

```tsx
export default createLoginPage({ signUp: false });
```

## Password and Google

With [Google](./social-login) in the backend and in the `providers` of the login, the link also offers to sign up with it. Later the guest signs in both ways:

- **After a password**: "Continue with Google" with the same email signs in the same user, when Google says that email is verified.
- **After Google**: "Forgot your password?" mails a link that sets a password. It needs [`sendResetPassword`](/reference/controllers#authcontroller).

Whoever invites vouches for the email: nano-app does not ask the guest to verify it. Invite only emails you know.
