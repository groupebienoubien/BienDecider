import assert from "node:assert/strict";
import { test } from "node:test";
import { passwordResetEmail } from "./templates.ts";
import { accountEmailTransport } from "./transport.ts";

test("sends a reset message to Brevo with the configured sender and an escaped link", async (t) => {
  const fetchMock = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 201 }));
  const transport = accountEmailTransport({
    NODE_ENV: "production", BREVO_API_KEY: "test-key", EMAIL_FROM: "BienAIder <accounts@example.org>",
  });
  assert.ok(transport);
  const url = new URL("https://example.org/reinitialiser?jeton=test&next=1");
  await transport.send(passwordResetEmail("user@example.org", url));

  assert.equal(fetchMock.mock.callCount(), 1);
  const [endpoint, request] = fetchMock.mock.calls[0].arguments;
  assert.equal(endpoint, "https://api.brevo.com/v3/smtp/email");
  assert.equal(request?.method, "POST");
  assert.equal(new Headers(request?.headers).get("api-key"), "test-key");
  assert.equal(typeof request?.body, "string");
  if (typeof request?.body !== "string") assert.fail("Missing email body");
  const body = JSON.parse(request.body);
  assert.deepEqual(body.sender, { name: "BienAIder", email: "accounts@example.org" });
  assert.deepEqual(body.to, [{ email: "user@example.org" }]);
  assert.ok(body.textContent.includes(url.href));
  assert.ok(body.htmlContent.includes("jeton=test&amp;next=1"));
});

test("does not send without a key and shows the reset link only in development", async (t) => {
  const fetchMock = t.mock.method(globalThis, "fetch");
  const log = t.mock.method(console, "info", () => {});
  assert.equal(accountEmailTransport({ NODE_ENV: "production" }), null);

  const transport = accountEmailTransport({ NODE_ENV: "development" });
  assert.ok(transport);
  const url = new URL("http://localhost:3000/reinitialiser?jeton=test");
  await transport.send(passwordResetEmail("user@example.org", url));
  assert.equal(fetchMock.mock.callCount(), 0);
  assert.equal(log.mock.callCount(), 1);
  assert.ok(log.mock.calls[0].arguments.join(" ").includes(url.href));
});
