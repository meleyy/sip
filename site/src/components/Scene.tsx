// Flat sky and sea, smooth shapes, no gradients. Fills its parent.

const CLOUD = "M0 30a18 18 0 0 1 18-18 24 24 0 0 1 44-4 16 16 0 0 1 22 14 12 12 0 0 1 0 24H12A12 12 0 0 1 0 30Z";

export function Scene({ night = false, shift = 0 }: { night?: boolean; shift?: number }) {
  const c = night
    ? { sky: "#1d3f7a", cloud: "#9fb6d8", back: "#3a6bb0", mid: "#27508f", front: "#163463" }
    : { sky: "#3d8bfd", cloud: "#ffffff", back: "#8cc8ff", mid: "#58a6ff", front: "#2e7cf0" };
  const wave = (y: number, a: number) =>
    `M${-shift} ${y} q57 ${-a} 114 0 t114 0 t114 0 t114 0 t114 0 t114 0 t114 0 t114 0 t114 0 V420 H${-shift}Z`;
  return (
    <svg
      viewBox="0 0 912 420"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" }}
    >
      <rect width="912" height="420" fill={c.sky} />
      <path d={CLOUD} fill={c.cloud} transform="translate(90 206) scale(1.1)" />
      <path d={CLOUD} fill={c.cloud} transform="translate(730 232) scale(0.8)" />
      <path d={wave(272, 14)} fill={c.back} />
      <path d={wave(312, 18)} fill={c.mid} />
      <path d={wave(356, 20)} fill={c.front} />
    </svg>
  );
}
