import { motion } from "motion/react";
import { useId } from "react";

const PATH = "M12 1.6C12 1.6 3.6 10.6 3.6 15.6a8.4 8.4 0 0 0 16.8 0C20.4 10.6 12 1.6 12 1.6Z";

/** A water drop. `filled` animates the water rising inside it. */
export function Drop({ filled, size = 18, delay = 0, current = false, tone = "dark" }: {
  filled: boolean; size?: number; delay?: number; current?: boolean; tone?: "dark" | "light";
}) {
  const id = useId().replace(/:/g, "");
  return (
    <motion.svg
      width={size}
      height={size * 1.08}
      viewBox="0 0 24 26"
      animate={current && !filled ? { y: [0, -2, 0] } : { y: 0 }}
      transition={current && !filled ? { duration: 1.4, repeat: Infinity, ease: "easeInOut" } : { duration: 0.2 }}
    >
      <defs>
        <clipPath id={`d-${id}`}><path d={PATH} /></clipPath>
        <linearGradient id={`g-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8FD0FF" />
          <stop offset="1" stopColor="#2F7BF2" />
        </linearGradient>
      </defs>
      <path d={PATH} fill={tone === "dark" ? "#26262b" : "#e9e9e5"} />
      <g clipPath={`url(#d-${id})`}>
        <motion.rect
          x="0"
          width="24"
          height="26"
          fill={`url(#g-${id})`}
          initial={false}
          animate={{ y: filled ? 0 : 26 }}
          transition={{ type: "spring", stiffness: 120, damping: 16, delay }}
        />
        <motion.ellipse
          cx="9" cy="15" rx="2" ry="3.2" fill="#fff"
          initial={false}
          animate={{ opacity: filled ? 0.55 : 0 }}
          transition={{ delay: delay + 0.15 }}
        />
      </g>
      {current && !filled && (
        <path d={PATH} fill="none" stroke="#5AA2FF" strokeOpacity="0.7" strokeWidth="1.4" />
      )}
    </motion.svg>
  );
}
