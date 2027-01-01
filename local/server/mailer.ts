/**
 * Sends emails through the configured provider.
 *
 * Works with any SMTP provider, using the five SMTP settings from .env. Without them, messages are
 * printed on screen. The connection must be encrypted, except to a mailbox on this computer.
 */

import nodemailer from "nodemailer";

export interface Email {
  to: string;
  subject: string;
  text: string;
}

/** Delivers one email, or throws so that the notifier tries again later. */
export type SendEmail = (email: Email) => Promise<void>;

const VARIABLES = ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASSWORD", "SMTP_FROM"] as const;
const LOCAL_HOSTS = ["localhost", "127.0.0.1", "::1"];

export const printEmail: SendEmail = async ({ to, subject, text }) => {
  console.log(`\n[email, printed only] To: ${to}\nSubject: ${subject}\n${text}`);
};

/** Uses the configured email provider, or prints messages when none is configured. */
export function mailerFromEnv(env: Record<string, string | undefined>): SendEmail {
  const missing = VARIABLES.filter((name) => !env[name]);
  if (missing.length === VARIABLES.length) {
    return printEmail;
  }
  if (missing.length > 0) {
    throw new Error(`Email settings are incomplete. Missing: ${missing.join(", ")}`);
  }

  const host = env.SMTP_HOST!;
  const port = Number(env.SMTP_PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("SMTP_PORT is not a valid port.");
  }

  const transport = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    // Never send the password unencrypted, except to a mailbox on this computer.
    requireTLS: port !== 465 && !LOCAL_HOSTS.includes(host),
    auth: { user: env.SMTP_USER!, pass: env.SMTP_PASSWORD! },
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 30_000,
  });
  return async (email) => {
    await transport.sendMail({ from: env.SMTP_FROM!, ...email });
  };
}
