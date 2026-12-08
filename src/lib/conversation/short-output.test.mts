import assert from "node:assert/strict";
import test from "node:test";

import { toShortReply } from "./short-output.mts";

test("keeps a short engine answer and its quick replies unchanged", () => {
  const reply = toShortReply({
    text: "Noté. Qui serait concerné : la salle, la cuisine, vos clients ?",
    quickActions: [{ id: "Je ne sais pas", label: "Je ne sais pas" }],
  });
  assert.deepEqual(reply, {
    text: "Noté. Qui serait concerné : la salle, la cuisine, vos clients ?",
    quickReplies: [{ id: "Je ne sais pas", label: "Je ne sais pas" }],
    continueOnWeb: false,
  });
});

test("keeps only the last question and always keeps it when context is trimmed", () => {
  const reply = toShortReply(
    {
      text: "J’ai noté votre activité. Le site doit aussi gérer les retraits. Qui commande ? Quand faut-il livrer ?",
      quickActions: [],
    },
    { maxTextLength: 50, maxQuickReplies: 3, maxLabelLength: 20 },
  );
  assert.equal(reply.text, "J’ai noté votre activité. Quand faut-il livrer ?");
  assert.equal(reply.continueOnWeb, true);
});

test("caps quick replies to the channel limits without changing their identifiers", () => {
  const actions = ["Confirmer l’hypothèse sur le budget", "Corriger", "Rejeter", "Plus tard"].map((label) => ({
    id: `action:${label}`,
    label,
  }));
  const reply = toShortReply({ text: "Est-ce juste ?", quickActions: actions });
  assert.deepEqual(reply.quickReplies.map((action) => action.id), actions.slice(0, 3).map((action) => action.id));
  assert.equal(reply.quickReplies[0].label, "Confirmer l’hypothè…");
  assert.ok(reply.quickReplies.every((action) => action.label.length <= 20));
  assert.equal(reply.continueOnWeb, true);
});
