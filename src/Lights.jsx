const COLORS = ["#ef4444", "#f5b83d", "#22c55e", "#3b82f6", "#f472b6"];
const WIRE_Y = 6;
const rand = (a, b) => a + Math.random() * (b - a);

// Generated once, so the lights don't change on re-render
function buildLights() {
  const swags = [];
  let x = 0;
  while (x < 100) {
    const end = Math.min(x + rand(7, 16), 100);
    swags.push({ x0: x, x1: end, depth: rand(8, 22) });
    x = end;
  }

  const bulbs = [];
  let id = 0;
  for (const s of swags) {
    let bx = s.x0 + rand(0.4, 1.4);
    while (bx < s.x1 - 0.3) {
      const t = (bx - s.x0) / (s.x1 - s.x0);
      bulbs.push({
        id: id++,
        left: bx,
        top: WIRE_Y + 4 * t * (1 - t) * s.depth,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        size: rand(9, 14),
        tilt: rand(-14, 14),
        dur: rand(1.2, 3.8),
        delay: -rand(0, 4),
        off: Math.random() < 0.06,
      });
      bx += rand(1, 2.6);
    }
  }

  const curves = swags
    .map(
      (s) => `Q ${(s.x0 + s.x1) / 2} ${WIRE_Y + 2 * s.depth} ${s.x1} ${WIRE_Y}`,
    )
    .join(" ");

  return { bulbs, path: `M0 ${WIRE_Y} ${curves}` };
}

const LIGHTS = buildLights();

export default function Lights() {
  return (
    <div className="lights" aria-hidden="true">
      <svg
        className="lights-wire"
        viewBox="0 0 100 52"
        preserveAspectRatio="none"
      >
        <path d={LIGHTS.path} />
      </svg>
      {LIGHTS.bulbs.map((b) => (
        <span
          key={b.id}
          className={`bulb ${b.off ? "bulb--off" : ""}`}
          style={{
            left: `${b.left}%`,
            top: `${b.top}px`,
            "--c": b.color,
            "--s": `${b.size}px`,
            "--r": `${b.tilt}deg`,
            "--t": `${b.dur}s`,
            "--d": `${b.delay}s`,
          }}
        />
      ))}
    </div>
  );
}
