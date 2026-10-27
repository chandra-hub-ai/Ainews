// Future authorization boundary; these stubs deliberately have no provider implementation.
export const extensionPoints = {
  collect: async () => {
    throw Error("External collection is disabled");
  },
  draftWithAI: async () => {
    throw Error("AI drafting and spending are disabled");
  },
  schedule: async () => {
    throw Error("Scheduling is disabled");
  },
};
