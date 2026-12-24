"use client";

import * as React from "react";
import { motion, useMotionValue, useSpring } from "motion/react";

import { useHydratedReducedMotion } from "./use-hydrated-reduced-motion";

const FORM_CONTROL_SELECTOR =
  'input, textarea, select, [contenteditable="true"], [data-native-cursor="true"]';

/**
 * WANDERLY-inspired custom spring cursor (mounted once inside MotionProvider).
 * - Fine pointer + hover devices only (disabled on mobile/touch).
 * - Respects prefers-reduced-motion.
 * - Fixed, pointer-events: none, never blocks clicks or form controls.
 * - Morphs into a labelled pill when hovering elements with data-cursor-label.
 */
const FINE_POINTER_QUERY = "(hover: hover) and (pointer: fine)";

function subscribeFinePointer(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia(FINE_POINTER_QUERY);
  if (typeof mq.addEventListener === "function") {
    mq.addEventListener("change", callback);
    return () => mq.removeEventListener("change", callback);
  }
  return () => {};
}

function getFinePointerSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia(FINE_POINTER_QUERY).matches;
}

function getFinePointerServerSnapshot(): boolean {
  return false;
}

export function CustomCursor() {
  const prefersReduced = useHydratedReducedMotion();
  const hasFinePointer = React.useSyncExternalStore(
    subscribeFinePointer,
    getFinePointerSnapshot,
    getFinePointerServerSnapshot,
  );
  const enabled = hasFinePointer && !prefersReduced;
  const [visible, setVisible] = React.useState(false);
  const [overInput, setOverInput] = React.useState(false);
  const [pressed, setPressed] = React.useState(false);
  const [label, setLabel] = React.useState<string | null>(null);

  const mouseX = useMotionValue(-100);
  const mouseY = useMotionValue(-100);

  const ringX = useSpring(mouseX, { stiffness: 320, damping: 28, mass: 0.45 });
  const ringY = useSpring(mouseY, { stiffness: 320, damping: 28, mass: 0.45 });

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    document.documentElement.classList.toggle("fluxora-cursor-enabled", enabled);
    return () => {
      document.documentElement.classList.remove("fluxora-cursor-enabled");
    };
  }, [enabled]);

  React.useEffect(() => {
    if (!enabled) return;

    const onMove = (event: PointerEvent) => {
      mouseX.set(event.clientX);
      mouseY.set(event.clientY);
      setVisible(true);
    };

    const onOver = (event: Event) => {
      const target = event.target as HTMLElement | null;
      if (!target || typeof target.closest !== "function") return;
      const isForm = Boolean(target.closest(FORM_CONTROL_SELECTOR));
      setOverInput(isForm);
      if (isForm) {
        setLabel(null);
        return;
      }
      const labelled = target.closest<HTMLElement>("[data-cursor-label]");
      const nextLabel = labelled?.getAttribute("data-cursor-label")?.trim() || null;
      setLabel(nextLabel);
    };

    const onDown = () => setPressed(true);
    const onUp = () => setPressed(false);
    const onLeave = () => {
      setVisible(false);
      setLabel(null);
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerover", onOver, { passive: true });
    document.addEventListener("pointerdown", onDown, { passive: true });
    document.addEventListener("pointerup", onUp, { passive: true });
    document.addEventListener("mouseleave", onLeave, { passive: true });

    return () => {
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerover", onOver);
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("pointerup", onUp);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, [enabled, mouseX, mouseY]);

  if (!enabled) return null;

  const isActive = Boolean(label);
  const hidden = !visible || overInput;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[9999] overflow-hidden"
      data-custom-cursor="true"
    >
      {/* Trailing outer ring / contextual label pill */}
      <motion.div
        style={{
          x: ringX,
          y: ringY,
          translateX: "-50%",
          translateY: "-50%",
        }}
        animate={{
          opacity: hidden ? 0 : 1,
          scale: pressed ? 0.9 : 1,
          width: isActive ? 88 : 34,
          height: isActive ? 34 : 34,
          backgroundColor: isActive ? "var(--color-obsidian)" : "rgba(8, 9, 11, 0)",
        }}
        transition={{
          width: { type: "spring", stiffness: 360, damping: 28 },
          height: { type: "spring", stiffness: 360, damping: 28 },
          scale: { duration: 0.12 },
          opacity: { duration: 0.16 },
          backgroundColor: { duration: 0.18 },
        }}
        className="fixed top-0 left-0 flex items-center justify-center rounded-full border-[1.5px] border-obsidian"
      >
        {isActive && (
          <motion.span
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.85 }}
            transition={{ duration: 0.15 }}
            className="font-mono-num text-[10px] font-semibold tracking-[0.14em] text-lime uppercase"
          >
            {label}
          </motion.span>
        )}
      </motion.div>

      {/* Sharp inner dot (8px) */}
      <motion.div
        style={{
          x: mouseX,
          y: mouseY,
          translateX: "-50%",
          translateY: "-50%",
        }}
        animate={{
          opacity: hidden || isActive ? 0 : 1,
          scale: pressed ? 0.7 : 1,
        }}
        transition={{ duration: 0.12 }}
        className="fixed top-0 left-0 size-2 rounded-full bg-obsidian"
      />
    </div>
  );
}
