"use client";

import * as React from "react";
import { motion, type HTMLMotionProps } from "motion/react";

import { useHydratedReducedMotion } from "./use-hydrated-reduced-motion";

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

export interface StaggerProps extends HTMLMotionProps<"div"> {
  staggerDelay?: number;
  immediate?: boolean;
}

export function Stagger({
  children,
  staggerDelay = 0.06,
  immediate = false,
  className,
  ...props
}: StaggerProps) {
  const prefersReduced = useHydratedReducedMotion();
  const variants = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: prefersReduced ? 0 : staggerDelay,
      },
    },
  };

  if (immediate) {
    return (
      <motion.div
        variants={variants}
        initial="hidden"
        animate="visible"
        className={className}
        {...props}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      variants={variants}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.12 }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({ children, className, ...props }: HTMLMotionProps<"div">) {
  const prefersReduced = useHydratedReducedMotion();
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: prefersReduced ? 0 : 16 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: prefersReduced ? 0.15 : 0.4, ease: EASE_OUT },
        },
      }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
}
