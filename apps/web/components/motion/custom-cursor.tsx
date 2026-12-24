"use client";

import * as React from "react";
import { useMotionValue, useSpring, motion } from "motion/react";

import { useHydratedReducedMotion } from "./use-hydrated-reduced-motion";

const FINE_POINTER_QUERY = "(hover: hover) and (pointer: fine)";
const FORM_CONTROL_SELECTOR =
  'input, textarea, select, [contenteditable="true"], [data-native-cursor="true"]';

function subscribeFinePointer(callback: () => void): () => void {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return () => {};
  }
  const mq = window.matchMedia(FINE_POINTER_QUERY);
  if (typeof mq.addEventListener === "function") {
    mq.addEventListener("change", callback);
    return () => mq.removeEventListener("change", callback);
  }
  return () => {};
}

function getFinePointerSnapshot(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia(FINE_POINTER_QUERY).matches;
}

function getFinePointerServerSnapshot(): boolean {
  return false;
}

/**
 * WANDERLY-inspired custom spring cursor (single global instance inside MotionProvider).
 *
 * Root-cause fixes vs v1:
 * 1. Uses margin-based centering (margin-left/top: -half) + translate3d via MotionValues
 *    instead of stacking CSS translateX(-50%) with Motion x/y transforms.
 * 2. Hides native cursor (.fluxora-cursor-active) ONLY after the first real mouse move
 *    confirms the custom cursor is mounted, visible, and tracking.
 * 3. Listens to both pointermove and mousemove, plus window blur & documentElement mouseleave.
 * 4. Adapts contrast cleanly over dark sections ([data-cursor-theme="dark"]).
 * 5. Expands into an 82px Obsidian circle with centered uppercase label on [data-cursor-label].
 */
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
  const [overDark, setOverDark] = React.useState(false);
  const [pressed, setPressed] = React.useState(false);
  const [label, setLabel] = React.useState<string | null>(null);

  const mouseX = useMotionValue(-100);
  const mouseY = useMotionValue(-100);
  const ringX = useSpring(mouseX, { stiffness: 300, damping: 28, mass: 0.5 });
  const ringY = useSpring(mouseY, { stiffness: 300, damping: 28, mass: 0.5 });

  React.useEffect(() => {
    if (!enabled) {
      document.documentElement.classList.remove("fluxora-cursor-active");
      return;
    }

    let isLive = false;

    const updateTargetState = (target: EventTarget | null) => {
      const el = target instanceof Element ? target : null;
      if (!el) return;
      const isForm = Boolean(el.closest(FORM_CONTROL_SELECTOR));
      setOverInput(isForm);
      setOverDark(Boolean(el.closest('[data-cursor-theme="dark"]')));
      if (isForm) {
        setLabel(null);
        return;
      }
      const labelled = el.closest("[data-cursor-label]");
      const next = labelled?.getAttribute("data-cursor-label")?.trim() || null;
      setLabel(next);
    };

    const handleMove = (event: PointerEvent | MouseEvent) => {
      if ("pointerType" in event && event.pointerType && event.pointerType !== "mouse") {
        return;
      }
      mouseX.set(event.clientX);
      mouseY.set(event.clientY);
      if (!isLive) {
        isLive = true;
        ringX.jump(event.clientX);
        ringY.jump(event.clientY);
        document.documentElement.classList.add("fluxora-cursor-active");
      }
      setVisible(true);
      updateTargetState(event.target);
    };

    const handleLeave = () => {
      isLive = false;
      setVisible(false);
      setLabel(null);
      setOverDark(false);
      document.documentElement.classList.remove("fluxora-cursor-active");
    };

    const handleDown = () => setPressed(true);
    const handleUp = () => setPressed(false);
    const handleScroll = () => {
      const x = mouseX.get();
      const y = mouseY.get();
      if (isLive && x >= 0 && y >= 0) {
        updateTargetState(document.elementFromPoint(x, y));
      }
    };

    window.addEventListener("pointermove", handleMove, { passive: true });
    window.addEventListener("mousemove", handleMove, { passive: true });
    window.addEventListener("pointerdown", handleDown, { passive: true });
    window.addEventListener("pointerup", handleUp, { passive: true });
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("blur", handleLeave);
    document.documentElement.addEventListener("mouseleave", handleLeave);

    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("pointerdown", handleDown);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("blur", handleLeave);
      document.documentElement.removeEventListener("mouseleave", handleLeave);
      document.documentElement.classList.remove("fluxora-cursor-active");
    };
  }, [enabled, mouseX, mouseY, ringX, ringY]);

  if (!enabled) return null;

  const isExpanded = Boolean(label) && !overInput;
  const isHidden = !visible || overInput;
  const ringSize = isExpanded ? 82 : 34;

  return (
    <div
      aria-hidden="true"
      data-custom-cursor="true"
      data-cursor-visible={visible ? "true" : "false"}
      data-cursor-expanded={isExpanded ? "true" : "false"}
      className="pointer-events-none fixed inset-0 z-[9999]"
    >
      {/* Trailing circular outer ring / contextual hover badge */}
      <motion.div
        style={{ x: ringX, y: ringY }}
        animate={{
          width: ringSize,
          height: ringSize,
          marginLeft: -ringSize / 2,
          marginTop: -ringSize / 2,
          opacity: isHidden ? 0 : 1,
          scale: pressed ? 0.9 : 1,
          backgroundColor: isExpanded ? "var(--color-obsidian)" : "rgba(8, 9, 11, 0)",
          borderColor: isExpanded
            ? "rgba(255, 255, 255, 0.32)"
            : overDark
              ? "rgba(255, 255, 255, 0.72)"
              : "rgba(8, 9, 11, 0.58)",
        }}
        transition={{
          width: { type: "spring", stiffness: 360, damping: 28 },
          height: { type: "spring", stiffness: 360, damping: 28 },
          marginLeft: { type: "spring", stiffness: 360, damping: 28 },
          marginTop: { type: "spring", stiffness: 360, damping: 28 },
          opacity: { duration: 0.16 },
          scale: { duration: 0.1 },
          backgroundColor: { duration: 0.18 },
          borderColor: { duration: 0.18 },
        }}
        data-cursor-part="ring"
        className="fixed top-0 left-0 flex items-center justify-center rounded-full border-[1.5px] shadow-none"
      >
        <span
          className="font-mono-num text-[9.5px] font-semibold tracking-[0.14em] text-lime uppercase select-none"
          style={{
            opacity: isExpanded ? 1 : 0,
            transition: "opacity 150ms ease",
          }}
        >
          {label ?? ""}
        </span>
      </motion.div>

      {/* Sharp 8px inner dot */}
      <motion.div
        style={{ x: mouseX, y: mouseY }}
        animate={{
          opacity: isHidden || isExpanded ? 0 : 1,
          scale: pressed ? 0.7 : 1,
          backgroundColor: overDark ? "var(--color-lime)" : "var(--color-obsidian)",
        }}
        transition={{ duration: 0.12 }}
        data-cursor-part="dot"
        className="fixed top-0 left-0 -mt-1 -ml-1 size-2 rounded-full"
      />
    </div>
  );
}
