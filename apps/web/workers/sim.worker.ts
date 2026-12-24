/**
 * Decision Simulator Web Worker (Decision 26 & ARCHITECTURE.md §6).
 *
 * Protocol:
 *   Request:  { type: 'run', id: number, inputs: SimulatorInputs, seed?: number }
 *   Response: { type: 'result', id: number, stats: SimulatorOutputs }
 *          |  { type: 'error', id: number, code: string, message: string, fields: string[] }
 */

import {
  DEFAULT_SIMULATION_SEED,
  runSimulation,
  type SimulatorInputs,
  type SimulatorOutputs,
} from "../lib/simulator";

export interface SimWorkerRunMessage {
  type: "run";
  id: number;
  inputs: SimulatorInputs;
  seed?: number;
}

export interface SimWorkerResultMessage {
  type: "result";
  id: number;
  stats: SimulatorOutputs;
}

export interface SimWorkerErrorMessage {
  type: "error";
  id: number;
  code: string;
  message: string;
  fields: string[];
}

export type SimWorkerResponseMessage = SimWorkerResultMessage | SimWorkerErrorMessage;

/**
 * Pure message handler extracted for deterministic unit testing.
 */
export function handleSimWorkerMessage(msg: SimWorkerRunMessage): SimWorkerResponseMessage {
  try {
    if (!msg || msg.type !== "run" || typeof msg.id !== "number") {
      return {
        type: "error",
        id: typeof msg?.id === "number" ? msg.id : -1,
        code: "invalid_message",
        message: "Malformed simulation worker request.",
        fields: [],
      };
    }

    const res = runSimulation({
      ...msg.inputs,
      seed: msg.seed ?? msg.inputs.seed ?? DEFAULT_SIMULATION_SEED,
    });

    if (!res.ok) {
      const fields = Array.from(new Set(res.errors.map((e) => e.field)));
      return {
        type: "error",
        id: msg.id,
        code: res.errors[0]?.code ?? "validation_error",
        message: res.errors[0]?.message ?? "Invalid simulation inputs.",
        fields,
      };
    }

    return {
      type: "result",
      id: msg.id,
      stats: res.value,
    };
  } catch {
    return {
      type: "error",
      id: typeof msg?.id === "number" ? msg.id : -1,
      code: "worker_exception",
      message: "Simulation failed unexpectedly.",
      fields: [],
    };
  }
}

// Attach listener only inside a real Web Worker global scope.
if (
  typeof self !== "undefined" &&
  typeof (self as { postMessage?: unknown }).postMessage === "function" &&
  typeof window === "undefined"
) {
  self.addEventListener("message", (event: MessageEvent<SimWorkerRunMessage>) => {
    const response = handleSimWorkerMessage(event.data);
    (self as unknown as { postMessage: (data: SimWorkerResponseMessage) => void }).postMessage(
      response,
    );
  });
}
