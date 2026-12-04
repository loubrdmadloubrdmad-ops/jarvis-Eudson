// Jarvis : point d'entrée. Le compte (src/account.js) passe en premier, tout le reste est dans src/worker.js.
import worker from "./worker.js";
import { handleAccount } from "./account.js";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const acc = await handleAccount(request, env, url);
    if (acc) return acc;
    return worker.fetch(request, env, ctx);
  }
};
