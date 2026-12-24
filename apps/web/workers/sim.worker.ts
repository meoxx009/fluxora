/**
 * Dedicated Decision Simulator Web Worker entry (Decision 26 & ARCHITECTURE.md §6).
 * Kept export-free with unconditional listener registration so Turbopack never tree-shakes it.
 */

import {
  handleSimWorkerMessage,
  type SimWorkerResponseMessage,
  type SimWorkerRunMessage,
} from "../lib/sim-worker-handler";

self.addEventListener("message", (event: MessageEvent<SimWorkerRunMessage>) => {
  const response: SimWorkerResponseMessage = handleSimWorkerMessage(event.data);
  self.postMessage(response);
});
