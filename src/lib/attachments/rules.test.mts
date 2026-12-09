import assert from "node:assert/strict";
import { test } from "node:test";
import { checkDeclaration, cleanName, contentDisposition, contentMatches, expectedChunkSize } from "./rules.ts";

const zip = (folder: string) => Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.from(`[Content_Types].xml ${folder}/document.xml`)]);

test("attachments: declared formats, sizes and names", () => {
  assert.deepEqual(checkDeclaration({ name: "CV Alex.PDF", size: 10 }), { ok: true, name: "CV Alex.PDF", extension: "pdf" });
  assert.deepEqual(checkDeclaration({ name: "script.exe", size: 10 }), { ok: false, error: "invalid_type" });
  assert.deepEqual(checkDeclaration({ name: "archive.zip", size: 10 }), { ok: false, error: "invalid_type" });
  assert.deepEqual(checkDeclaration({ name: "vide.txt", size: 0 }), { ok: false, error: "empty" });
  assert.deepEqual(checkDeclaration({ name: "gros.png", size: 10_000_001 }), { ok: false, error: "too_large" });
  assert.equal(checkDeclaration({ name: "max.png", size: 10_000_000 }).ok, true);
  assert.equal(cleanName("..\\dossier/../note\u0007.txt"), "note.txt");
  const long = cleanName(`${"a".repeat(300)}.docx`);
  assert.equal(long.length, 180);
  assert.ok(long.endsWith(".docx"));
  assert.match(contentDisposition("Étude \"finale\".pdf"), /filename="_tude _finale_.pdf"; filename\*=UTF-8''%C3%89tude%20%22finale%22.pdf/);
});

test("attachments: real content must match the extension", () => {
  assert.equal(contentMatches("pdf", Buffer.from("%PDF-1.7 ...")), true);
  assert.equal(contentMatches("pdf", Buffer.from("<html>")), false);
  assert.equal(contentMatches("png", Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0])), true);
  assert.equal(contentMatches("jpg", Buffer.from([0x89, 0x50, 0x4e, 0x47])), false);
  assert.equal(contentMatches("jpeg", Buffer.from([0xff, 0xd8, 0xff, 0xe0])), true);
  assert.equal(contentMatches("docx", zip("word")), true);
  assert.equal(contentMatches("docx", zip("xl")), false, "a spreadsheet renamed as a document is refused");
  assert.equal(contentMatches("xlsx", zip("xl")), true);
  assert.equal(contentMatches("pptx", Buffer.from("PK\u0003\u0004 ppt/ only")), false);
  assert.equal(contentMatches("txt", Buffer.from("Bonjour, voici mes notes ✓")), true);
  assert.equal(contentMatches("txt", Buffer.from([0x4d, 0x5a, 0x00, 0x01])), false, "binary content is not text");
  assert.equal(contentMatches("txt", Buffer.from([0xc3, 0x28])), false, "invalid UTF-8");
});

test("attachments: blocks cover the file exactly", () => {
  assert.equal(expectedChunkSize(10_000_000, 0), 3_000_000);
  assert.equal(expectedChunkSize(10_000_000, 3), 1_000_000);
  assert.equal(expectedChunkSize(10_000_000, 4), null);
  assert.equal(expectedChunkSize(5, 0), 5);
  assert.equal(expectedChunkSize(5, -1), null);
});
