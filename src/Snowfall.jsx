import { useEffect, useRef } from "react";

// Canvas snowfall: 3 depth layers, wind gusts, gentle sway.
// Far flakes are grey-blue (visible on light bg), near ones white with outline.
export default function Snowfall({ density = 0.00011, maxFlakes = 200 }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    let w = 0;
    let h = 0;
    let flakes = [];
    let raf = 0;
    let last = performance.now();
    let time = 0;

    const createFlake = (randomY) => {
      const depth = Math.random(); // 0 = far, 1 = near
      const near = depth > 0.45;
      return {
        x: Math.random() * w,
        y: randomY ? Math.random() * h : -12,
        r: 1.2 + depth * 3.4,
        vy: 20 + depth * 55,
        sway: 6 + Math.random() * 22,
        phase: Math.random() * Math.PI * 2,
        freq: 0.4 + Math.random() * 0.8,
        depth,
        near,
        fill: near
          ? "rgba(255,255,255,0.96)"
          : `rgba(148,163,184,${0.35 + depth * 0.5})`,
        stroke: near ? "rgba(100,116,139,0.45)" : null,
      };
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const target = Math.min(maxFlakes, Math.round(w * h * density));
      while (flakes.length < target) flakes.push(createFlake(true));
      if (flakes.length > target) flakes.length = target;
    };

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      ctx.lineWidth = 0.9;
      for (const f of flakes) {
        const x = f.x + Math.sin(time * f.freq + f.phase) * f.sway;
        ctx.beginPath();
        ctx.arc(x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = f.fill;
        ctx.fill();
        if (f.stroke) {
          ctx.strokeStyle = f.stroke;
          ctx.stroke();
        }
      }
    };

    const tick = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      time += dt;

      // slow wind gusts, stronger on near flakes
      const wind = Math.sin(time * 0.17) * 14 + Math.sin(time * 0.53) * 5;

      for (const f of flakes) {
        f.y += f.vy * dt;
        f.x += wind * (0.35 + f.depth) * dt;
        if (f.x < -30) f.x = w + 30;
        if (f.x > w + 30) f.x = -30;
        if (f.y - f.r > h) {
          f.y = -12;
          f.x = Math.random() * w;
        }
      }
      draw();
      raf = requestAnimationFrame(tick);
    };

    resize();
    window.addEventListener("resize", resize);
    if (reduceMotion) draw();
    else raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [density, maxFlakes]);

  return <canvas ref={canvasRef} className="snowfall" aria-hidden="true" />;
}
