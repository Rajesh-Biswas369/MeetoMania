"use client";

import {
  motion,
  MotionValue,
  useMotionValue,
  useSpring,
  useTransform,
  type SpringOptions,
  AnimatePresence,
  useReducedMotion,
} from "motion/react";
import {
  Children,
  cloneElement,
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  isValidElement,
} from "react";
import { cn } from "@/lib/utils";

const DEFAULT_MAGNIFICATION = 52;
const DEFAULT_DISTANCE = 120;
const DEFAULT_PANEL_HEIGHT = 56;

type DockProps = {
  children: React.ReactNode;
  className?: string;
  distance?: number;
  panelHeight?: number;
  magnification?: number;
  spring?: SpringOptions;
};
type DockItemProps = {
  className?: string;
  children: React.ReactNode;
  onClick?: () => void;
  title?: string;
  ariaLabel?: string;
};
type DockLabelProps = {
  className?: string;
  children: React.ReactNode;
};
type DockIconProps = {
  className?: string;
  children: React.ReactNode;
};

type DockContextType = {
  mouseX: MotionValue<number>;
  spring: SpringOptions;
  magnification: number;
  distance: number;
};

const DockContext = createContext<DockContextType | undefined>(undefined);

function useDock() {
  const context = useContext(DockContext);
  if (!context) {
    throw new Error("useDock must be used within a Dock");
  }
  return context;
}

function Dock({
  children,
  className,
  spring = { mass: 0.1, stiffness: 180, damping: 14 },
  magnification = DEFAULT_MAGNIFICATION,
  distance = DEFAULT_DISTANCE,
  panelHeight = DEFAULT_PANEL_HEIGHT,
}: DockProps) {
  const mouseX = useMotionValue(Infinity);

  return (
    <motion.div
      onMouseMove={({ pageX }) => mouseX.set(pageX)}
      onMouseLeave={() => mouseX.set(Infinity)}
      className={cn(
        "mx-auto flex w-fit max-w-full flex-wrap items-center justify-center gap-1.5 sm:gap-2 rounded-2xl border border-white/[0.08] bg-[#121216]/90 px-3 py-1.5 backdrop-blur-xl shadow-2xl shadow-surface-inset",
        className
      )}
      style={{ minHeight: panelHeight }}
      role="toolbar"
      aria-label="Meeting controls dock"
    >
      <DockContext.Provider value={{ mouseX, spring, distance, magnification }}>
        {children}
      </DockContext.Provider>
    </motion.div>
  );
}

function DockItem({
  children,
  className,
  onClick,
  title,
  ariaLabel,
}: DockItemProps) {
  const ref = useRef<HTMLButtonElement>(null);
  const { distance, magnification, mouseX, spring } = useDock();
  const isHovered = useMotionValue(0);
  const prefersReduced = useReducedMotion();

  const mouseDistance = useTransform(mouseX, (val) => {
    const domRect = ref.current?.getBoundingClientRect() ?? { x: 0, width: 0 };
    return val - domRect.x - domRect.width / 2;
  });

  const widthTransform = useTransform(
    mouseDistance,
    [-distance, 0, distance],
    [42, prefersReduced ? 42 : magnification, 42]
  );

  const width = useSpring(widthTransform, spring);

  return (
    <motion.button
      ref={ref}
      type="button"
      onClick={onClick}
      title={title}
      aria-label={ariaLabel || title}
      style={prefersReduced ? undefined : { minWidth: width }}
      onHoverStart={() => isHovered.set(1)}
      onHoverEnd={() => isHovered.set(0)}
      onFocus={() => isHovered.set(1)}
      onBlur={() => isHovered.set(0)}
      className={cn(
        "relative inline-flex h-10 min-w-[42px] cursor-pointer items-center justify-center rounded-xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF233C]/60",
        className
      )}
    >
      {Children.map(children, (child) =>
        isValidElement(child)
          ? cloneElement(child as React.ReactElement<Record<string, unknown>>, {
              isHovered,
            })
          : child
      )}
    </motion.button>
  );
}

function DockLabel({ children, className, ...rest }: DockLabelProps) {
  const restProps = rest as Record<string, unknown>;
  const isHovered = restProps["isHovered"] as MotionValue<number> | undefined;
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (!isHovered) return;
    const unsubscribe = isHovered.on("change", (latest) => {
      setIsVisible(latest === 1);
    });
    return () => unsubscribe();
  }, [isHovered]);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0, y: 2 }}
          animate={{ opacity: 1, y: -8 }}
          exit={{ opacity: 0, y: 2 }}
          transition={{ duration: 0.14 }}
          className={cn(
            "pointer-events-none absolute -top-7 left-1/2 z-50 whitespace-pre rounded-lg border border-white/[0.1] bg-[#141418] px-2 py-0.5 font-mono text-[10px] text-[#F5F5F7] shadow-xl",
            className
          )}
          role="tooltip"
          style={{ x: "-50%" }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function DockIcon({ children, className }: DockIconProps) {
  return (
    <div className={cn("flex items-center justify-center gap-1.5 px-2.5", className)}>
      {children}
    </div>
  );
}

export { Dock, DockIcon, DockItem, DockLabel };
