import assert from "node:assert/strict";
import { test } from "node:test";
import { hashPassword, verifyPassword } from "./password.ts";
import { internalReturnPath } from "./return-to.ts";

test("validates a salted versioned password without accepting corrupted hashes", async () => {
  const password = "Mot de passe fort";
  const first = await hashPassword(password);
  assert.match(first, /^scrypt\$15\$8\$1\$[\w-]{22}\$[\w-]{86}$/);
  assert.notEqual(await hashPassword(password), first);
  assert.equal(await verifyPassword(password, first), true);
  assert.equal(await verifyPassword("Mot de passe faux", first), false);
  assert.equal(await verifyPassword(password, first.replace("$15$", "$16$")), false);
  assert.equal(await verifyPassword(password, `${first}=`), false);
  await assert.rejects(hashPassword("court"), RangeError);
  await assert.rejects(hashPassword("a".repeat(201)), RangeError);
});

test("only allows internal return paths and preserves their query and fragment", () => {
  for (const value of ["/", "/projets/abc?vue=fiche#resume", "/caf%C3%A9", "/projets?url=https://example.com"]) {
    assert.equal(internalReturnPath(value), value);
  }
  for (const value of [
    null, "projets", "https://example.com", "//example.com", "/\\example.com", "/\t/example.com",
    "/a/..//example.com", "/%2fexample.com", "/%255cexample.com", "/a%5cexample.com",
  ]) {
    assert.equal(internalReturnPath(value), null, JSON.stringify(value));
  }
});
