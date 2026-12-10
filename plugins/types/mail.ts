import type { SendMailOptions } from 'nodemailer';
import type JSONTransport from 'nodemailer/lib/json-transport';
import type SMTPTransport from 'nodemailer/lib/smtp-transport';

/** Options of the mail plugin */
export type MailOptions = {
  /** SMTP options of nodemailer (`host`, `port`, `auth`), or its `jsonTransport` for tests */
  transport: SMTPTransport.Options | JSONTransport.Options;
  /** Sender of every message that does not set its own */
  from: string;
};

/** A message: nodemailer's (`to`, `subject`, `html`, `text`, `from`) */
export type MailMessage = SendMailOptions;
