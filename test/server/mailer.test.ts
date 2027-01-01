import assert from "node:assert/strict";
import { createServer } from "node:net";
import { describe, it } from "node:test";
import { mailerFromEnv, printEmail } from "../../local/server/mailer.ts";

const EMAILS = { buyer: "b@rafikov.com", supplier: "s@rafikov.com", arbiter: "a@rafikov.com" };

describe("email provider", () => {
  const env = {
    SMTP_HOST: "127.0.0.1",
    SMTP_PORT: "1",
    SMTP_USER: "user",
    SMTP_PASSWORD: "secret",
    SMTP_FROM: "escrow@rafikov.com",
  };

  it("prints without configuration and refuses half a configuration", () => {
    assert.equal(mailerFromEnv({}), printEmail);
    assert.throws(() => mailerFromEnv({ ...env, SMTP_PASSWORD: "" }), /Missing: SMTP_PASSWORD/);
    assert.throws(() => mailerFromEnv({ ...env, SMTP_PORT: "x" }), /valid port/);
  });

  it("logs in and delivers to a simulated mailbox, and reports a refusal", async () => {
    const lines: string[] = [];
    let refuse = false;
    const server = createServer((socket) => {
      let buffer = "",
        inData = false;
      const reply = (text: string) => socket.write(`${text}\r\n`);
      reply("220 test");
      socket.on("error", () => {});
      socket.on("data", (chunk) => {
        buffer += chunk;
        for (let end; (end = buffer.indexOf("\r\n")) >= 0;) {
          const line = buffer.slice(0, end);
          buffer = buffer.slice(end + 2);
          lines.push(line);
          if (inData) {
            if (line === ".") {
              inData = false;
              reply("250 stored");
            }
            continue;
          }
          if (/^EHLO/i.test(line)) {
            reply("250-test\r\n250 AUTH PLAIN");
          } else if (/^AUTH/i.test(line)) {
            reply("235 ok");
          } else if (/^RCPT/i.test(line)) {
            reply(refuse ? "550 refused" : "250 ok");
          } else if (/^DATA/i.test(line)) {
            inData = true;
            reply("354 go");
          } else if (/^QUIT/i.test(line)) {
            reply("221 bye");
            socket.end();
          } else {
            reply("250 ok");
          }
        }
      });
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    try {
      const send = mailerFromEnv({
        ...env,
        SMTP_PORT: String((server.address() as { port: number }).port),
      });
      await send({ to: EMAILS.arbiter, subject: "Order 1", text: "Hello arbiter" });
      assert.ok(lines.includes(`AUTH PLAIN ${Buffer.from("\0user\0secret").toString("base64")}`));
      assert.ok(lines.includes("RCPT TO:<a@rafikov.com>"));
      assert.ok(lines.includes("Subject: Order 1") && lines.includes("Hello arbiter"));
      refuse = true;
      await assert.rejects(send({ to: EMAILS.buyer, subject: "x", text: "y" }), /refused|rejected/);
    } finally {
      server.close();
    }
  });
});
