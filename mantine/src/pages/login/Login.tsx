'use client';

import { Anchor, Button, Divider, Group, Paper, Stack, Text, Title } from '@mantine/core';
import { AuthController } from '@nano-app/controllers';
import { createView } from '@nano-app/frontend';
import { Form } from '../../components/input';
import { FORGOT_FIELDS, HEADINGS, LOGIN_FIELDS, LOGIN_MODES, RESET_FIELDS } from '../../const';
import GoogleIcon from './components/GoogleIcon';
import type { LoginProvider } from '../../types/login';

/** Login card: the providers, the form of the current mode, and the link to the mode it goes to */
export default createView(
  AuthController,
  (auth, { providers, signUp, fields = LOGIN_FIELDS, signUpFields = fields }) => {
    // The keys of the texts and the fields of the current mode, a form for each
    const sMode = auth.mode();
    const oFields = {
      signIn: fields,
      signUp: signUpFields,
      forgot: FORGOT_FIELDS,
      reset: RESET_FIELDS,
    };
    const oMode = { ...LOGIN_MODES[sMode], fields: oFields[sMode] };
    return (
      <Paper withBorder shadow="md" p={{ base: 'lg', sm: 'xl' }}>
        <Stack gap="lg">
          <Stack gap="xs" align="center">
            <Title order={HEADINGS.page} ta="center">
              {auth.text('nano.login.title')}
            </Title>
            <Text c="dimmed" ta="center">
              {auth.text(`nano.login.${oMode.subtitle}`)}
            </Text>
          </Stack>
          {oMode.entry && providers.length > 0 && (
            <>
              {providers.map((sProvider: LoginProvider) => (
                <Button
                  key={sProvider}
                  variant="default"
                  leftSection={<GoogleIcon />}
                  disabled={auth.isBusy()}
                  onClick={() => auth.signIn({ provider: sProvider }, 'social')}
                >
                  {auth.text(`nano.login.${sProvider}`)}
                </Button>
              ))}
              <Divider label={auth.text('nano.login.divider')} labelPosition="center" />
            </>
          )}
          <Form key={oMode.submit} name="login" clear fields={oMode.fields} onSubmit={auth.send}>
            {sMode === 'signIn' && (
              <Group justify="flex-end">
                <Anchor component="button" type="button" onClick={() => auth.show('forgot')}>
                  {auth.text('nano.login.forgot')}
                </Anchor>
              </Group>
            )}
            <Button type="submit" mt="xs" loading={auth.isBusy()}>
              {auth.text(`nano.login.${oMode.submit}`)}
            </Button>
          </Form>
          {(signUp || !oMode.entry) && (
            <Text c="dimmed" ta="center">
              {auth.text(`nano.login.${oMode.question}`)}{' '}
              <Anchor component="button" type="button" fw={600} onClick={() => auth.show(oMode.to)}>
                {auth.text(`nano.login.${oMode.link}`)}
              </Anchor>
            </Text>
          )}
        </Stack>
      </Paper>
    );
  },
);
