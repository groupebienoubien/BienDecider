import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { accountService } from "../auth/account-service.ts";
import { channelLinkService } from "../auth/channel-link.ts";
import { recordedResult } from "./storage.mts";
import { createEngineDialogue } from "./engine.mts";
import { projectService } from "./project-service.mts";

type Channel = "web" | "whatsapp";
type Turn = { kind: "text"; text: string } | { kind: "quick_reply"; actionId: string };

const databaseUrl = process.env.CONVERSATION_TEST_DATABASE_URL;
const uuid = z.uuid();
const created = z.object({ conversationId: uuid, projectId: uuid, projectVersion: z.int() });
const action = z.object({ id: z.string(), label: z.string() });
const processed = z.looseObject({ status: z.literal("processed"), projectVersion: z.int() });
const webReply = processed.extend({
  quickActions: z.array(action),
  response: recordedResult.shape.response,
});
const simulatedReply = processed.extend({
  channel: z.literal("whatsapp"),
  simulated: z.literal(true),
  notice: z.string().startsWith("Simulation"),
  reply: z.object({
    text: z.string().min(1).max(1024),
    quickReplies: z.array(action.extend({ label: z.string().max(20) })).max(3),
  }),
});
const consentRequired = z.object({
  status: z.literal("consent_required"),
  simulated: z.literal(true),
  consent: z.object({ textVersion: z.string(), text: z.string().min(1) }),
});
const resumed = z.object({
  status: z.literal("resumed"),
  projectId: uuid,
  conversationId: uuid,
  projectVersion: z.int(),
  maturity: z.enum(["exploration", "need_clarified", "ready_to_share"]),
  summaryValidated: z.boolean(),
  lastChannel: z.enum(["web", "whatsapp"]).nullable(),
  facts: z.array(z.object({
    field: z.object({ scope: z.literal("universal"), key: z.string() }),
    value: z.json(),
    status: z.enum(["confirmed", "inferred", "to_confirm", "unknown", "conflicted"]),
    source: z.object({ kind: z.enum(["user", "ai"]), messageId: uuid }),
  })),
  messages: z.array(z.object({
    id: uuid,
    role: z.enum(["user", "assistant"]),
    content: z.string(),
    display: recordedResult.shape.response.shape.display,
  })),
  quickActions: z.array(action),
});

async function startApp(url: string) {
  assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(new URL(url).hostname),
    "The recipe requires a disposable PostgreSQL instance on loopback.");
  const nextBin = fileURLToPath(new URL("../../../node_modules/next/dist/bin/next", import.meta.url));
  const app = spawn(process.execPath, [nextBin, "start", "--hostname", "127.0.0.1", "--port", "0"], {
    cwd: fileURLToPath(new URL("../../../", import.meta.url)),
    env: {
      ...process.env,
      DATABASE_URL: url,
      VERCEL_ENV: "",
      WHATSAPP_SIMULATOR_ENABLED: "1",
      CHANNEL_IDENTITY_HASH_KEY: "local-only-channel-recipes-test-key",
      COMPANION_ENGINE: "rules",
      ANTHROPIC_API_KEY: "",
    },
  });
  const closed = once(app, "close");
  let output = "";
  app.stdout.setEncoding("utf8").on("data", (chunk: string) => { output += chunk; });
  app.stderr.setEncoding("utf8").on("data", (chunk: string) => { output += chunk; });
  const stop = async () => {
    if (app.exitCode === null && app.signalCode === null) app.kill();
    await closed;
  };
  try {
    for (let attempt = 0; attempt < 150 && app.exitCode === null; attempt++) {
      const origin = output.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
      if (origin && /Ready in/.test(output)) return { origin, stop };
      await delay(100);
    }
    assert.fail("Next did not start. Run npm run build before the HTTP recipe.");
  } catch (error) {
    await stop();
    throw error;
  }
}

function request(url: string, init: RequestInit) {
  return fetch(url, { ...init, signal: AbortSignal.timeout(10_000) });
}

async function openProject(origin: string, channel: Channel) {
  const creation = await request(`${origin}/api/conversations`, { method: "POST", headers: { origin } });
  assert.equal(creation.status, 201);
  const { conversationId, projectId, projectVersion } = created.parse(await creation.json());
  const cookie = creation.headers.get("set-cookie")?.split(";")[0];
  assert.ok(cookie && cookie.startsWith("bienaider_guest="));
  const headers = { origin, cookie, "content-type": "application/json" };
  const conversation = `${origin}/api/conversations/${conversationId}`;
  const sendTo = async (via: Channel, content: Turn, expectedProjectVersion: number, idempotencyKey: string) => {
    const submission = { content, expectedProjectVersion, idempotencyKey };
    const simulated = via === "whatsapp";
    const response = await request(simulated ? `${origin}/api/simulators/whatsapp/messages` : `${conversation}/messages`, {
      method: "POST", headers,
      body: JSON.stringify(simulated ? { ...submission, conversationId, from: "+12025550100" } : submission),
    });
    assert.equal(response.status, 200, `Expected a processed turn on ${via}`);
    const body: unknown = await response.json();
    if (simulated) {
      const result = simulatedReply.parse(body);
      assert.ok((result.reply.text.match(/\?/g) ?? []).length <= 1);
      return { raw: result, actions: result.reply.quickReplies };
    }
    const result = webReply.parse(body);
    const snapshot = await request(conversation, { headers });
    assert.equal(snapshot.status, 200);
    const message = resumed.parse(await snapshot.json()).messages
      .find(({ id }) => id === result.response.messageId);
    assert.ok(message, "The submitted assistant reply must be available on resume.");
    assert.deepEqual(message.display, result.response.display);
    return { raw: result, actions: result.quickActions };
  };

  let version = projectVersion;
  let turn = 0;
  let whatsappConsentGranted = false;
  if (channel === "whatsapp") {
    const requestBody = {
      conversationId, from: "+12025550100", idempotencyKey: "before-consent",
      expectedProjectVersion: projectVersion,
      content: { kind: "text", text: "Je veux une application de réservation pour mon club de padel." },
    };
    const denied = await request(`${origin}/api/simulators/whatsapp/messages`, {
      method: "POST", headers, body: JSON.stringify(requestBody),
    });
    assert.equal(denied.status, 428);
    const disclosure = consentRequired.parse(await denied.json()).consent;
    const unchanged = resumed.parse(await (await request(conversation, { headers })).json());
    assert.equal(unchanged.messages.length, 0, "A message is not stored before consent.");
    assert.equal(unchanged.projectVersion, projectVersion);
    const stale = await request(`${origin}/api/simulators/whatsapp/consent`, {
      method: "POST", headers,
      body: JSON.stringify({
        conversationId, from: "+12025550100", textVersion: "obsolete-version", decision: "granted",
      }),
    });
    assert.equal(stale.status, 409);
    const refused = await request(`${origin}/api/simulators/whatsapp/consent`, {
      method: "POST", headers,
      body: JSON.stringify({
        conversationId, from: "+12025550100", textVersion: disclosure.textVersion, decision: "refused",
      }),
    });
    assert.equal(refused.status, 200);
    assert.equal((await refused.json()).decision, "refused");
    const stillDenied = await request(`${origin}/api/simulators/whatsapp/messages`, {
      method: "POST", headers,
      body: JSON.stringify({ ...requestBody, idempotencyKey: "refused-consent-check" }),
    });
    assert.equal(stillDenied.status, 428, "A refusal must not permit WhatsApp messages.");
    const granted = await request(`${origin}/api/simulators/whatsapp/consent`, {
      method: "POST", headers,
      body: JSON.stringify({
        conversationId, from: "+12025550100", textVersion: disclosure.textVersion, decision: "granted",
      }),
    });
    assert.equal(granted.status, 200);
    const savedConsent = await granted.json();
    assert.equal(savedConsent.textVersion, disclosure.textVersion);
    assert.equal(savedConsent.consent.text, disclosure.text);
    whatsappConsentGranted = true;
  }
  return {
    conversationId,
    conversation,
    headers,
    async send(input: string | Turn, via: Channel = channel) {
      if (via === "whatsapp" && !whatsappConsentGranted) {
        const probe = await request(`${origin}/api/simulators/whatsapp/messages`, {
          method: "POST", headers,
          body: JSON.stringify({
            conversationId, from: "+12025550100", idempotencyKey: "consent-probe",
            expectedProjectVersion: version,
            content: { kind: "text", text: "Consentement préalable." },
          }),
        });
        assert.equal(probe.status, 428);
        const disclosure = consentRequired.parse(await probe.json()).consent;
        const grant = await request(`${origin}/api/simulators/whatsapp/consent`, {
          method: "POST", headers,
          body: JSON.stringify({
            conversationId, from: "+12025550100", textVersion: disclosure.textVersion, decision: "granted",
          }),
        });
        assert.equal(grant.status, 200);
        whatsappConsentGranted = true;
      }
      const content: Turn = typeof input === "string" ? { kind: "text", text: input } : input;
      const expected = version;
      const key = `turn-${++turn}`;
      const result = await sendTo(via, content, expected, key);
      version = result.raw.projectVersion;
      return { ...result, replay: () => sendTo(via, content, expected, key) };
    },
    async read(lastChannel: Channel = channel) {
      const response = await request(conversation, { headers });
      assert.equal(response.status, 200);
      const snapshot = resumed.parse(await response.json());
      assert.equal(snapshot.projectId, projectId);
      assert.equal(snapshot.conversationId, conversationId);
      assert.equal(snapshot.lastChannel, lastChannel);
      return {
        projectVersion: snapshot.projectVersion,
        maturity: snapshot.maturity,
        summaryValidated: snapshot.summaryValidated,
        facts: snapshot.facts.map(({ source, ...fact }) => {
          const turn = snapshot.messages.findIndex(({ id }) => id === source.messageId);
          assert.ok(turn >= 0, "The source must be a message of this conversation.");
          return { ...fact, source: { kind: source.kind, turn } };
        }).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))),
        messages: snapshot.messages.map(({ role, content, display }) => ({ role, content, display })),
        quickActions: snapshot.quickActions.map(({ label }) => label),
      };
    },
  };
}

type Guest = Awaited<ReturnType<typeof openProject>>;
type Snapshot = Awaited<ReturnType<Guest["read"]>>;

async function say(guest: Guest, ...texts: string[]) {
  for (const text of texts) await guest.send(text);
}

function values(snapshot: Snapshot, key: string) {
  return snapshot.facts.filter(({ field }) => field.key === key).map(({ value }) => value).join(" | ");
}

const scenarios = {
  async "A · idée précise et récapitulatif"(guest: Guest) {
    const first = await guest.send("Je veux une application de réservation pour mon club de padel avec paiement.");
    const confirmation = first.actions.find(({ label }) => label.startsWith("Confirmer"));
    assert.ok(confirmation, "The channel must offer the suggested activity for confirmation.");
    await guest.send({ kind: "quick_reply", actionId: confirmation.id });
    await say(guest, "Les adhérents appellent le club ou envoient un SMS, et on note sur un cahier.",
      "On rate des réservations et on a des doubles réservations.", "Les adhérents et l’équipe du club.",
      "Que les adhérents réservent seuls, sans appeler.", "Finalement sans paiement.",
      "Avant la saison de printemps.", "Zéro double réservation et moitié moins d’appels.");
    const recap = await guest.read();
    assert.equal(recap.maturity, "need_clarified");
    assert.equal(recap.messages.at(-1)?.display?.card?.type, "recap");
    assert.ok(recap.messages.some(({ display }) => display?.notes.length));
    assert.match(values(recap, "exclusions"), /paiement/i);
    assert.doesNotMatch(values(recap, "perimetre"), /paiement/i);
    await guest.send("Oui, c’est fidèle");
    const validated = await guest.read();
    assert.equal(validated.maturity, "ready_to_share");
    assert.equal(validated.summaryValidated, true);
    await guest.send("Contrainte : budget de 3 000 euros maximum.");
    const corrected = await guest.read();
    assert.equal(corrected.summaryValidated, false);
    return [recap, validated, corrected];
  },
  async "B · problème flou et choix d’une piste"(guest: Guest) {
    await say(guest, "Bonjour", "Je suis kiné, et franchement l’administratif me tue",
      "Les relances de patients qui oublient leurs rendez-vous", "Moi et ma secrétaire", "Moins de rendez-vous ratés",
      "Proposez-moi des pistes", "La 2");
    const snapshot = await guest.read();
    assert.match(values(snapshot, "activite"), /kiné/i);
    assert.match(values(snapshot, "perimetre"), /réservation en ligne/i);
    return snapshot;
  },
  async "C · solution inconnue et rejet des pistes"(guest: Guest) {
    await say(guest, "On reçoit 50 mails par jour de clients et on s’y perd",
      "Nous sommes une agence immobilière de 4 personnes", "Tout arrive dans une seule boîte mail que tout le monde lit",
      "Toute l’équipe", "Répondre à chaque client dans la journée", "Je ne sais pas");
    const offered = await guest.read();
    assert.match(offered.messages.at(-1)?.content ?? "", /boîte de réception partagée/i);
    assert.equal(offered.messages.at(-1)?.display?.card?.type, "ideas");
    await guest.send("Aucune ne me convient");
    const declined = await guest.read();
    assert.equal(values(declined, "perimetre"), "");
    return [offered, declined];
  },
  async "D · correction et contradiction"(guest: Guest) {
    await say(guest, "Je veux une application mobile pour mes clients afin de commander en ligne.",
      "En fait non, plutôt un simple site web", "Je tiens une pizzeria", "Je suis traiteur");
    const pending = await guest.read();
    assert.match(values(pending, "perimetre"), /simple site web/i);
    assert.ok(pending.facts.some(({ field, status, value }) =>
      field.key === "activite" && status === "confirmed" && value === "Une pizzeria"));
    assert.ok(pending.facts.some(({ field, status, value }) =>
      field.key === "activite" && status === "conflicted" && typeof value === "string" && /^traiteur$/i.test(value)));
    await guest.send("Je retiens la nouvelle");
    const resolved = await guest.read();
    assert.equal(values(resolved, "activite"), "Traiteur");
    return [pending, resolved];
  },
  async "E · reprise et retransmission sans doublon"(guest: Guest, channel: Channel) {
    const first = await guest.send("Je suis plombier et je perds trop de temps à préparer mes devis.");
    const saved = await guest.read();
    assert.equal(saved.messages.length, 2);
    const otherChannel = channel === "web" ? "whatsapp" : "web";
    await guest.send("Je les prépare sur papier puis je recopie tout.", otherChannel);
    const continued = await guest.read(otherChannel);
    assert.deepEqual((await first.replay()).raw, first.raw);
    assert.deepEqual(await guest.read(otherChannel), continued);
    assert.equal(continued.messages.length, 4);
    assert.ok(continued.projectVersion > saved.projectVersion);
    return [saved, continued];
  },
};

test("Web and simulated WhatsApp preserve the same project through recipes A to E", {
  skip: databaseUrl ? false : "Requires a disposable, migrated PostgreSQL database and a Next build.",
}, async (t) => {
  assert.ok(databaseUrl);
  const { origin, stop } = await startApp(databaseUrl);
  try {
    await t.test("Web and WhatsApp return 503 without saving failed LLM turns or consuming their keys", async () => {
      const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
      try {
        for (const channel of ["web", "whatsapp"] as const) {
          const guest = await openProject(origin, channel);
          const dialogue = createEngineDialogue({
            COMPANION_ENGINE: "llm", ANTHROPIC_API_KEY: "test-placeholder-never-used",
          });
          await db.conversation.update({ where: { id: guest.conversationId }, data: { dialogue } });
          const body = {
            idempotencyKey: "retry-unavailable", expectedProjectVersion: 0,
            content: { kind: "text", text: "Ce message doit rester dans la saisie." },
            ...(channel === "whatsapp" ? { conversationId: guest.conversationId, from: "+12025550100" } : {}),
          };
          for (let attempt = 0; attempt < 2; attempt++) {
            const response = await request(channel === "web" ? `${guest.conversation}/messages`
              : `${origin}/api/simulators/whatsapp/messages`, {
              method: "POST", headers: guest.headers, body: JSON.stringify(body),
            });
            assert.equal(response.status, 503);
            const unavailable = await response.json();
            assert.equal(unavailable.status, "engine_unavailable");
            if (channel === "whatsapp") {
              assert.equal(unavailable.simulated, true);
              assert.equal(unavailable.reply.text, "Le compagnon n'a pas pu répondre. Votre message est conservé, vous pouvez le renvoyer.");
            }
          }
          assert.equal(await db.conversationMessage.count({ where: { conversationId: guest.conversationId } }), 0);
          assert.deepEqual((await db.conversation.findUniqueOrThrow({ where: { id: guest.conversationId } })).dialogue, dialogue);
          await db.conversation.update({
            where: { id: guest.conversationId }, data: { dialogue: { ...dialogue, turns: 80 } },
          });
          const limit = await request(channel === "web" ? `${guest.conversation}/messages`
            : `${origin}/api/simulators/whatsapp/messages`, {
            method: "POST", headers: guest.headers, body: JSON.stringify(body),
          });
          assert.equal(limit.status, 503);
          const limited = await limit.json();
          if (channel === "web") assert.equal(limited.reason, "turn_limit");
          else assert.match(limited.reply.text, /80 tours/);
        }
      } finally {
        await db.$disconnect();
      }
    });
    for (const [name, run] of Object.entries(scenarios)) {
      await t.test(name, async () => {
        const web = await run(await openProject(origin, "web"), "web");
        const whatsapp = await run(await openProject(origin, "whatsapp"), "whatsapp");
        assert.deepEqual(whatsapp, web);
      });
    }
    await t.test("a fictitious number alone or another consenting session cannot access a project", async () => {
      const owner = await openProject(origin, "whatsapp");
      const stranger = await openProject(origin, "whatsapp");
      const text = "Je veux une application de réservation pour mon club de padel.";
      await owner.send(text);
      const saved = await owner.read();
      for (const cookie of [undefined, stranger.headers.cookie]) {
        const headers = {
          origin, "content-type": "application/json",
          ...(cookie ? { cookie } : {}),
        };
        const read = await request(owner.conversation, { headers });
        assert.equal(read.status, 404);
        const consent = await request(`${origin}/api/simulators/whatsapp/consent`, {
          method: "POST", headers,
          body: JSON.stringify({
            conversationId: owner.conversationId, from: "+12025550100",
            textVersion: "whatsapp-session-v1", decision: "granted",
          }),
        });
        assert.equal(consent.status, 404);
        const replay = await request(`${origin}/api/simulators/whatsapp/messages`, {
          method: "POST", headers,
          body: JSON.stringify({
            conversationId: owner.conversationId, from: "+12025550100",
            content: { kind: "text", text }, expectedProjectVersion: 0, idempotencyKey: "turn-1",
          }),
        });
        assert.equal(replay.status, 404, "Ownership must be checked before replaying a recorded turn.");
      }
      assert.deepEqual(await owner.read(), saved);
    });
    for (const channel of ["web", "whatsapp"] as const) {
      await t.test(`${channel} recovers from a version conflict without persisting the rejected turn`, async () => {
        const guest = await openProject(origin, channel);
        const otherChannel = channel === "web" ? "whatsapp" : "web";
        await guest.send("Je veux une application mobile pour commander en ligne.", otherChannel);
        const saved = await guest.read(otherChannel);
        assert.ok(saved.projectVersion > 0);
        const content = { kind: "text", text: "En fait non, plutôt un simple site web" };
        const stale = { content, expectedProjectVersion: 0, idempotencyKey: "stale-version" };
        const conflict = await request(channel === "web"
          ? `${guest.conversation}/messages` : `${origin}/api/simulators/whatsapp/messages`, {
          method: "POST", headers: guest.headers,
          body: JSON.stringify(channel === "web" ? stale : {
            ...stale, conversationId: guest.conversationId, from: "+12025550100",
          }),
        });
        assert.equal(conflict.status, 409);
        const body = await conflict.json();
        assert.equal(body.status, "version_conflict");
        assert.equal(body.currentProjectVersion, saved.projectVersion);
        const reloaded = await guest.read(otherChannel);
        assert.deepEqual(reloaded, saved);
        const recovered = await guest.send(content.text);
        const corrected = await guest.read();
        assert.ok(corrected.projectVersion > reloaded.projectVersion);
        assert.equal(corrected.messages.length, reloaded.messages.length + 2);
        assert.match(values(corrected, "perimetre"), /simple site web/i);
        assert.deepEqual((await recovered.replay()).raw, recovered.raw);
        assert.deepEqual(await guest.read(), corrected);
      });
    }
  } finally {
    await stop();
  }
});

test("a linked WhatsApp identity resumes the account's latest project without a guest cookie", {
  skip: databaseUrl ? false : "Requires a disposable, migrated PostgreSQL database.",
}, async () => {
  assert.ok(databaseUrl);
  assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(new URL(databaseUrl).hostname));
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
  const key = "local-only-channel-recipes-test-key";
  const email = `linked-whatsapp-${crypto.randomUUID()}@example.org`;
  const phone = "+12025550123";
  const app = await startApp(databaseUrl);
  try {
    const registration = await accountService(db).register({
      email, password: "Mot de passe initial", name: "Compte test", role: "entrepreneur", termsAccepted: true,
    });
    if (registration.status !== "authenticated") assert.fail();
    const actor = { kind: "user", userId: registration.user.id } as const;
    const project = await projectService(db, { env: { COMPANION_ENGINE: "rules" } })
      .create(actor, new Date(Date.now() + 60_000));
    const code = await channelLinkService(db, { ...process.env, CHANNEL_IDENTITY_HASH_KEY: key })
      .issueCode(registration.user.id, true);
    assert.equal(code.status, "issued");
    if (code.status !== "issued") assert.fail();

    const linked = await request(`${app.origin}/api/simulators/whatsapp/link`, {
      method: "POST",
      headers: { origin: app.origin, "content-type": "application/json" },
      body: JSON.stringify({ from: phone, text: `LIER ${code.code}` }),
    });
    assert.equal(linked.status, 200);
    assert.equal((await linked.json()).status, "linked");

    const submission = {
      from: phone, idempotencyKey: "linked-first-turn",
      content: { kind: "text", text: "Je suis plombier et je perds du temps sur mes devis." },
    };
    const send = () => request(`${app.origin}/api/simulators/whatsapp/messages`, {
      method: "POST",
      headers: { origin: app.origin, "content-type": "application/json" },
      body: JSON.stringify(submission),
    });
    const resumed = await send();
    assert.equal(resumed.status, 200);
    const result = await resumed.json();
    assert.equal(result.status, "processed");
    assert.equal(result.channel, "whatsapp");
    assert.ok(result.projectVersion > project.projectVersion);
    const replay = await send();
    assert.equal(replay.status, 200);
    assert.deepEqual(await replay.json(), result, "omitted version must not break linked retransmissions");
    assert.equal(await db.conversationMessage.count({
      where: { conversationId: project.conversationId, channel: "whatsapp", role: "user" },
    }), 1);
  } finally {
    try {
      await db.user.deleteMany({ where: { email } });
    } finally {
      await app.stop();
      await db.$disconnect();
    }
  }
});
