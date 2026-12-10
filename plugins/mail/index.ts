import { createTransport } from 'nodemailer';
import { createPlugin, NanoError } from '@nano-app/backend';
import type { Transporter } from 'nodemailer';
import type { NanoObject } from '@nano-app/backend';
import type { MailMessage, MailOptions } from '../types/mail';

/** The transporter of the mounted plugin */
let oTransporter: Transporter | undefined;

/** Sends a message with the plugin's transport; resolves when the server accepts it */
export async function sendMail(oMessage: MailMessage): Promise<NanoObject> {
  // Only once the plugin mounted
  if (!oTransporter) throw new NanoError('Plugin mail is not mounted: add mail() to plugins.');
  return oTransporter.sendMail(oMessage);
}

/** Mail: one transport for the app, `from` by default, sent with `sendMail`; no routes */
export default createPlugin((options?: MailOptions) => ({
  name: 'mail',
  options,
  callbacks: {
    onMount: async () => {
      // Its transport and sender are required
      if (!options)
        throw new NanoError('Plugin mail needs its options: mail({ transport, from }).');

      // One transporter for the app, with its default sender
      oTransporter = createTransport(options.transport, { from: options.from });
    },
  },
}));
