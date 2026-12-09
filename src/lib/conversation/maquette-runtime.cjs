"use strict";

globalThis.BA = globalThis.BA || {};

// eslint-disable-next-line @typescript-eslint/no-require-imports
require("../../../maquette/js/core/util.js");
// eslint-disable-next-line @typescript-eslint/no-require-imports
require("../../../maquette/js/data/lexicon.js");
// eslint-disable-next-line @typescript-eslint/no-require-imports
require("../../../maquette/js/engine/model.js");
// eslint-disable-next-line @typescript-eslint/no-require-imports
require("../../../maquette/js/engine/understand.js");
// eslint-disable-next-line @typescript-eslint/no-require-imports
require("../../../maquette/js/engine/companion.js");
// eslint-disable-next-line @typescript-eslint/no-require-imports
require("../../../maquette/js/engine/adapter.js");

function withoutAdapterHistory(project) {
  const state = globalThis.BA.model.conversationState();
  for (const key of Object.keys(state)) state[key] = project[key];
  return state;
}

module.exports = {
  create: () => globalThis.BA.model.conversationState(),
  maturity: (state) => globalThis.BA.model.maturity(state),
  title: (state) => globalThis.BA.model.title(state),
  sectorLabel: (state) => globalThis.BA.lexicon.SECTORS.find((sector) => sector.id === state.sector)?.label || null,
  fieldOwner: (key) => globalThis.BA.model.field(key)?.owner,
  fieldRequiresConfirmation: (key) => !!globalThis.BA.model.field(key)?.essential,
  confirmationChoice: (text) => {
    const result = globalThis.BA.understand.analyze(text, { awaiting: "confirm" });
    if (result.yes) return "confirm";
    if (result.no || result.kind === "noise") return "reject";
    return null;
  },
  send: async (state, text) => {
    const project = { ...state, history: [] };
    const result = await globalThis.BA.conversation.send(project, text);
    return { state: withoutAdapterHistory(project), result };
  },
  resume: (state) => {
    const project = { ...state, history: [] };
    const text = globalThis.BA.conversation.resume(project);
    return { state: withoutAdapterHistory(project), text };
  },
};
