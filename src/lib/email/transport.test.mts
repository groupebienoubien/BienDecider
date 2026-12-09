import assert from "node:assert/strict";
import { test } from "node:test";
import nodemailer from "nodemailer";
import { passwordResetEmail } from "./templates.ts";
import { accountEmailBaseUrl, accountEmailTransport } from "./transport.ts";

const smtpUrl = "smtps://mock:mock@smtp.example.org:465";
const from = "BienDecider <accounts@example.org>";

test("sends a reset message through the configured SMTP relay with the existing sender", async (t) => {
  const mailer = nodemailer.createTransport({ streamTransport: true, buffer: true });
  const sendMail = t.mock.method(mailer, "sendMail");
  const createTransport = t.mock.method(nodemailer, "createTransport", () => mailer);
  const transport = accountEmailTransport({
    NODE_ENV: "production", SERVICE_SMTP_URL: smtpUrl, SERVICE_MAIL_FROM: from,
  });
  assert.ok(transport);
  const url = new URL("https://example.org/reinitialiser?jeton=test&next=1");
  await transport.send(passwordResetEmail("user@example.org", url));

  assert.equal(createTransport.mock.callCount(), 1);
  const [options] = createTransport.mock.calls[0].arguments;
  assert.ok(typeof options === "object" && "url" in options && "requireTLS" in options);
  assert.equal(options.url, smtpUrl);
  assert.equal(options.requireTLS, true);
  assert.equal(sendMail.mock.callCount(), 1);
  const [message] = sendMail.mock.calls[0].arguments;
  assert.equal(message.from, from);
  assert.equal(message.to, "user@example.org");
  assert.ok(typeof message.text === "string" && message.text.includes(url.href));
  assert.ok(typeof message.html === "string" && message.html.includes("jeton=test&amp;next=1"));
});

test("rejects missing and invalid production SMTP settings without creating a mailer", (t) => {
  const createTransport = t.mock.method(nodemailer, "createTransport");
  const log = t.mock.method(console, "error", () => {});
  assert.equal(accountEmailTransport({ NODE_ENV: "production" }), null);
  assert.equal(accountEmailTransport({
    NODE_ENV: "production", SERVICE_SMTP_URL: "https://example.org", SERVICE_MAIL_FROM: from,
  }), null);
  assert.equal(accountEmailTransport({ NODE_ENV: "production", SERVICE_SMTP_URL: smtpUrl }), null);
  assert.equal(createTransport.mock.callCount(), 0);
  assert.equal(log.mock.callCount(), 3);
});

test("uses APP_BASE_URL for reset links and rejects insecure production URLs", (t) => {
  const log = t.mock.method(console, "error", () => {});
  assert.equal(accountEmailBaseUrl({ NODE_ENV: "production", APP_BASE_URL: "https://example.org" })?.origin, "https://example.org");
  assert.equal(accountEmailBaseUrl({ NODE_ENV: "production", APP_BASE_URL: "http://example.org" }), null);
  assert.equal(accountEmailBaseUrl({ NODE_ENV: "production" }), null);
  assert.equal(accountEmailBaseUrl({ NODE_ENV: "development" })?.origin, "http://localhost:3000");
  assert.equal(log.mock.callCount(), 2);
});

test("shows the reset link without sending when SMTP is not configured in development", async (t) => {
  const createTransport = t.mock.method(nodemailer, "createTransport");
  const log = t.mock.method(console, "info", () => {});
  const transport = accountEmailTransport({ NODE_ENV: "development" });
  assert.ok(transport);
  const url = new URL("http://localhost:3000/reinitialiser?jeton=test");
  await transport.send(passwordResetEmail("user@example.org", url));
  assert.equal(createTransport.mock.callCount(), 0);
  assert.equal(log.mock.callCount(), 1);
  assert.ok(log.mock.calls[0].arguments.join(" ").includes(url.href));
});
