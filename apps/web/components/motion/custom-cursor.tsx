"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { motion, useMotionValue, useSpring } from "motion/react";

const FINE_POINTER_QUERY = "(hover: hover) and (pointer: fine)";
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
const INTERACTIVE_SELECTOR = 'a, button, [role="button"], [data-cursor-label]';
const FORM_CONTROL_SELECTOR =
  'input, textarea, select, [contenteditable="true"], [data-native-cursor="true"]';

/**
 * FLUXORA Custom Cursor (classic editorial dot + trailing ring).
 * - Inner dot: 8px solid #08090B, follows pointer directly.
 * - Outer ring: 34px transparent circle, 1px solid #08090B, spring trailing delay.
 * - Hover: smooth scale expansion on links, buttons, interactive cards, and [data-cursor-label].
 * - Rendered via document.body portal so parent transforms never break position: fixed.
 * - Native cursor stays visible until data-custom-cursor-ready="true" is confirmed on <html>.
 * - Disabled on touch/coarse-pointer devices and when prefers-reduced-motion is enabled.
 */
export function CustomCursor() {
  const [mounted, setMounted] = React.useState(false);
  const [enabled, setEnabled] = React.useState(false);
  const [visible, setVisible] = React.useState(false);
  const [hovered, setHovered] = React.useState(false);
  const [overInput, setOverInput] = React.useState(false);
  const [overDark, setOverDark] = React.useState(false);
  const [pressed, setPressed] = React.useState(false);

  const mouseX = useMotionValue(-100);
  const mouseY = useMotionValue(-100);
  const ringX = useSpring(mouseX, { stiffness: 280, damping: 26, mass: 0.48 });
  const ringY = useSpring(mouseY, { stiffness: 280, damping: 26, mass: 0.48 });

  // Browser-only initialization via useEffect (no SSR hydration mismatch, no synchronous setState)
  React.useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }

    const pointerMq = window.matchMedia(FINE_POINTER_QUERY);
    const motionMq = window.matchMedia(REDUCED_MOTION_QUERY);

    const evaluate = () => {
      setMounted(true);
      const userReduced = document.documentElement?.dataset.reduceMotion === "true";
      const canEnable = pointerMq.matches && !motionMq.matches && !userReduced;
      setEnabled(canEnable);
      if (!canEnable) {
        setVisible(false);
        setHovered(false);
        document.documentElement.removeAttribute("data-custom-cursor-ready");
      }
    };

    const rafId = window.requestAnimationFrame(evaluate);
    pointerMq.addEventListener?.("change", evaluate);
    motionMq.addEventListener?.("change", evaluate);
    const observer = new MutationObserver(evaluate);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-reduce-motion"],
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      pointerMq.removeEventListener?.("change", evaluate);
      motionMq.removeEventListener?.("change", evaluate);
      observer.disconnect();
      document.documentElement.removeAttribute("data-custom-cursor-ready");
    };
  }, []);

  React.useEffect(() => {
    if (!enabled) {
      document.documentElement.removeAttribute("data-custom-cursor-ready");
      return;
    }

    let isLive = false;

    const inspectTarget = (target: EventTarget | null) => {
      const el = target instanceof Element ? target : null;
      if (!el) return;
      const isForm = Boolean(el.closest(FORM_CONTROL_SELECTOR));
      setOverInput(isForm);
      setOverDark(Boolean(el.closest('[data-cursor-theme="dark"], .bg-obsidian')));
      setHovered(!isForm && Boolean(el.closest(INTERACTIVE_SELECTOR)));
    };

    const handleMove = (event: PointerEvent | MouseEvent) => {
      if ("pointerType" in event && event.pointerType && event.pointerType !== "mouse") {
        return;
      }

      const x = event.clientX;
      const y = event.clientY;
      mouseX.set(x);
      mouseY.set(y);

      if (!isLive) {
        isLive = true;
        ringX.jump(x);
        ringY.jump(y);
        document.documentElement.setAttribute("data-custom-cursor-ready", "true");
      }

      setVisible(true);
      inspectTarget(event.target);
    };

    const handleLeave = () => {
      isLive = false;
      setVisible(false);
      setHovered(false);
      setOverInput(false);
      setOverDark(false);
      document.documentElement.removeAttribute("data-custom-cursor-ready");
    };

    const handleDown = () => setPressed(true);
    const handleUp = () => setPressed(false);
    const handleScroll = () => {
      const x = mouseX.get();
      const y = mouseY.get();
      if (isLive && x >= 0 && y >= 0) {
        inspectTarget(document.elementFromPoint(x, y));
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
      document.documentElement.removeAttribute("data-custom-cursor-ready");
    };
  }, [enabled, mouseX, mouseY, ringX, ringY]);

  if (!mounted || !enabled) return null;

  const isHidden = !visible || overInput;
  const ringScale = pressed ? 0.85 : hovered ? 1.55 : 1;
  const dotScale = pressed ? 0.72 : 1;

  return createPortal(
    <div
      aria-hidden="true"
      data-custom-cursor="true"
      data-cursor-visible={visible ? "true" : "false"}
      data-cursor-hovered={hovered ? "true" : "false"}
      className="pointer-events-none fixed inset-0 z-[99999]"
    >
      {/* 34px outer ring — 1px solid #08090B, transparent background, spring trail */}
      <motion.div
        data-cursor-part="ring"
        style={{
          x: ringX,
          y: ringY,
          width: 34,
          height: 34,
          marginLeft: -17,
          marginTop: -17,
          backgroundColor: "transparent",
        }}
        animate={{
          opacity: isHidden ? 0 : 1,
          scale: ringScale,
          borderColor: overDark ? "rgba(255, 255, 255, 0.88)" : "var(--color-obsidian)",
        }}
        transition={{
          scale: { type: "spring", stiffness: 360, damping: 24 },
          opacity: { duration: 0.14 },
          borderColor: { duration: 0.14 },
        }}
        className="fixed top-0 left-0 rounded-full border border-solid"
      />

      {/* 8px inner dot — solid #08090B, direct pointer position */}
      <motion.div
        data-cursor-part="dot"
        style={{
          x: mouseX,
          y: mouseY,
          width: 8,
          height: 8,
          marginLeft: -4,
          marginTop: -4,
        }}
        animate={{
          opacity: isHidden ? 0 : 1,
          scale: dotScale,
          backgroundColor: overDark ? "var(--color-lime)" : "var(--color-obsidian)",
        }}
        transition={{
          scale: { duration: 0.1 },
          opacity: { duration: 0.14 },
          backgroundColor: { duration: 0.14 },
        }}
        className="fixed top-0 left-0 rounded-full"
      />
    </div>,
    document.body,
  );
}
