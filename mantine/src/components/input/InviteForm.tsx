'use client';

import { Button, CopyButton, Stack, TextInput } from '@mantine/core';
import { InviteController } from '@nano-app/controllers';
import { createView } from '@nano-app/frontend';
import { INVITE_FIELDS } from '../../const';
import Form from './Form';

/** Form that invites a user with a role, and the link of the last invitation to copy */
export default createView(InviteController, invite => (
  <Stack>
    <Form key={invite.url()} name="invite" clear fields={INVITE_FIELDS} onSubmit={invite.invite}>
      <Button type="submit" size="md" loading={invite.isBusy()}>
        {invite.text('nano.invite.submit')}
      </Button>
    </Form>
    {invite.url() && (
      <>
        <TextInput
          readOnly
          label={invite.text('nano.invite.link')}
          description={invite.text('nano.invite.expires')}
          value={invite.url()}
        />
        <CopyButton value={invite.url()!}>
          {({ copied, copy }) => (
            <Button variant="default" size="md" onClick={copy}>
              {invite.text(`nano.invite.${copied ? 'copied' : 'copy'}`)}
            </Button>
          )}
        </CopyButton>
      </>
    )}
  </Stack>
));
