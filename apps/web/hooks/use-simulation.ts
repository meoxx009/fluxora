"use client";

import * as React from "react";

import { SLIDER_DEBOUNCE_MS, type SimulatorInputs, type SimulatorOutputs } from "@/lib/simulator";
import type {
  SimWorkerErrorMessage,
  SimWorkerResponseMessage,
  SimWorkerRunMessage,
} from "@/lib/sim-worker-handler";

export interface UseSimulationState {
  stats: SimulatorOutputs | null;
  error: Omit<SimWorkerErrorMessage, "type" | "id"> | null;
  running: boolean;
  lastDurationMs: number | null;
}

/**
 * Client hook running Decision Simulator in a Web Worker (Decision 26).
 * - Debounces rapid slider updates by 150 ms.
 * - Uses incrementing request IDs; latest id wins and stale responses are ignored.
 */
export function useSimulation(
  inputs: SimulatorInputs | null,
  seed?: number,
  debounceMs = SLIDER_DEBOUNCE_MS,
): UseSimulationState {
  const workerRef = React.useRef<Worker | null>(null);
  const latestIdRef = React.useRef(0);
  const startedAtRef = React.useRef<Map<number, number>>(new Map());

  const [state, setState] = React.useState<UseSimulationState>({
    stats: null,
    error: null,
    running: false,
    lastDurationMs: null,
  });

  React.useEffect(() => {
    const worker = new Worker(new URL("../workers/sim.worker.ts", import.meta.url));
    workerRef.current = worker;

    worker.addEventListener("message", (event: MessageEvent<SimWorkerResponseMessage>) => {
      const msg = event.data;
      if (!msg || msg.id !== latestIdRef.current) {
        // Ignore stale responses (latest id wins, Decision 26).
        return;
      }

      const startedAt = startedAtRef.current.get(msg.id);
      startedAtRef.current.delete(msg.id);
      const durationMs = typeof startedAt === "number" ? performance.now() - startedAt : null;

      if (msg.type === "result") {
        setState({
          stats: msg.stats,
          error: null,
          running: false,
          lastDurationMs: durationMs,
        });
      } else {
        setState({
          stats: null,
          error: { code: msg.code, message: msg.message, fields: msg.fields },
          running: false,
          lastDurationMs: durationMs,
        });
      }
    });

    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  React.useEffect(() => {
    if (!inputs) {
      return;
    }

    const timer = window.setTimeout(() => {
      const worker = workerRef.current;
      if (!worker) return;

      const id = latestIdRef.current + 1;
      latestIdRef.current = id;
      startedAtRef.current.set(id, performance.now());

      setState((prev) => ({ ...prev, running: true }));

      const payload: SimWorkerRunMessage = { type: "run", id, inputs, seed };
      worker.postMessage(payload);
    }, debounceMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [inputs, seed, debounceMs]);

  return state;
}
