'use client';

import { Anchor, Button, Divider, Group, Paper, Stack, Text, Title } from '@mantine/core';
import { AuthController } from '@nano-app/controllers';
import { createView } from '@nano-app/frontend';
import { Form } from '../../components/input';
import {
  FORGOT_FIELDS,
  HEADINGS,
  LOGIN_FIELDS,
  LOGIN_MODES,
  NAME_FIELD,
  RESET_FIELDS,
} from '../../const';
import GoogleIcon from './components/GoogleIcon';
import type { FormField } from '@nano-app/controllers';
import type { LoginProvider } from '../../types/login';

/** Login card: the providers, the form of the current mode, and the link to the mode it goes to */
export default createView(
  AuthController,
  (auth, { providers, signUp, email, fields = LOGIN_FIELDS, signUpFields = fields }) => {
    // The keys of the texts and the fields of the current mode, a form for each
    const sMode = auth.mode();
    const oFields = {
      signIn: fields,
      signUp: signUpFields,
      forgot: FORGOT_FIELDS,
      reset: RESET_FIELDS,
      accept: [
        NAME_FIELD,
        ...signUpFields.filter(({ name }: FormField) => name !== NAME_FIELD.name),
      ],
    };
    const { entry, subtitle, submit, question, link, to } = LOGIN_MODES[sMode];
    return (
      <Paper withBorder shadow="md" p={{ base: 'lg', sm: 'xl' }}>
        <Stack gap="lg">
          <Stack gap="xs" align="center">
            <Title order={HEADINGS.page} ta="center">
              {auth.text('nano.login.title')}
            </Title>
            <Text c="dimmed" ta="center">
              {auth.text(`nano.login.${subtitle}`)}
            </Text>
          </Stack>
          {(entry || sMode === 'accept') && providers.length > 0 && (
            <>
              {providers.map((sProvider: LoginProvider) => (
                <Button
                  key={sProvider}
                  variant="default"
                  leftSection={<GoogleIcon />}
                  disabled={auth.isBusy()}
                  onClick={() => auth.signInWith(sProvider)}
                >
                  {auth.text(`nano.login.${sProvider}`)}
                </Button>
              ))}
              <Divider label={auth.text('nano.login.divider')} labelPosition="center" />
            </>
          )}
          <Form
            key={sMode}
            name="login"
            clear
            fields={oFields[sMode]}
            values={sMode === 'accept' ? { email } : undefined}
            onSubmit={auth.send}
          >
            {sMode === 'signIn' && (
              <Group justify="flex-end">
                <Anchor component="button" type="button" onClick={() => auth.show('forgot')}>
                  {auth.text('nano.login.forgot')}
                </Anchor>
              </Group>
            )}
            <Button type="submit" mt="xs" loading={auth.isBusy()}>
              {auth.text(`nano.login.${submit}`)}
            </Button>
          </Form>
          {(signUp || !entry) && (
            <Text c="dimmed" ta="center">
              {auth.text(`nano.login.${question}`)}{' '}
              <Anchor component="button" type="button" fw={600} onClick={() => auth.show(to)}>
                {auth.text(`nano.login.${link}`)}
              </Anchor>
            </Text>
          )}
        </Stack>
      </Paper>
    );
  },
);
