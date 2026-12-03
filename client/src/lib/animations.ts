import { useReducedMotion, type Variants, type Transition } from "framer-motion";

export const EASE_STANDARD = [0.4, 0, 0.2, 1] as const;
export const EASE_ENTRANCE = [0, 0, 0.2, 1] as const;
export const EASE_EXIT = [0.4, 0, 1, 1] as const;

export const DURATION_FAST = 0.15;
export const DURATION_BASE = 0.3;
export const DURATION_SLOW = 0.5;

export const transitionFast: Transition = {
  duration: DURATION_FAST,
  ease: EASE_STANDARD,
};

export const transitionBase: Transition = {
  duration: DURATION_BASE,
  ease: EASE_ENTRANCE,
};

export const transitionSlow: Transition = {
  duration: DURATION_SLOW,
  ease: EASE_ENTRANCE,
};

// Variantes para Header y Mega Menú
export const megaMenuVariants: Variants = {
  hidden: { opacity: 0, y: -8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: DURATION_FAST,
      ease: EASE_ENTRANCE,
      staggerChildren: 0.03,
      delayChildren: 0.02,
    },
  },
  exit: {
    opacity: 0,
    y: -8,
    transition: {
      duration: DURATION_FAST,
      ease: EASE_EXIT,
    },
  },
};

export const megaMenuColumnVariants: Variants = {
  hidden: { opacity: 0, y: 6 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: DURATION_FAST, ease: EASE_ENTRANCE },
  },
};

// Variantes de entrada en grillas de productos y categorías
export const cardInViewVariants: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: (customIndex: number = 0) => ({
    opacity: 1,
    y: 0,
    transition: {
      duration: DURATION_BASE,
      ease: EASE_ENTRANCE,
      delay: Math.min(customIndex * 0.05, 0.3),
    },
  }),
};

// Hero stagger
export const heroStaggerContainer: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.05,
    },
  },
};

export const heroChildVariants: Variants = {
  hidden: { opacity: 0, y: 16 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: DURATION_SLOW,
      ease: EASE_ENTRANCE,
    },
  },
};

// Carrito lateral Drawer
export const cartDrawerVariants: Variants = {
  hidden: { x: "100%" },
  visible: {
    x: 0,
    transition: {
      type: "spring",
      stiffness: 300,
      damping: 30,
    },
  },
  exit: {
    x: "100%",
    transition: {
      duration: DURATION_BASE,
      ease: EASE_EXIT,
    },
  },
};

export const cartOverlayVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 0.45,
    transition: { duration: DURATION_BASE },
  },
  exit: {
    opacity: 0,
    transition: { duration: DURATION_FAST },
  },
};

export const cartItemVariants: Variants = {
  initial: { opacity: 1, height: "auto" },
  exit: {
    opacity: 0,
    height: 0,
    marginBottom: 0,
    paddingTop: 0,
    paddingBottom: 0,
    overflow: "hidden",
    transition: {
      duration: DURATION_BASE,
      ease: EASE_STANDARD,
    },
  },
};

export function useAccessibleAnimation() {
  const shouldReduceMotion = useReducedMotion();

  return {
    shouldReduceMotion,
    getTransition: (standardTransition: Transition): Transition => {
      if (shouldReduceMotion) {
        return { duration: 0.01 };
      }
      return standardTransition;
    },
  };
}
