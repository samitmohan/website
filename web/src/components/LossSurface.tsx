"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

/*
 * Himmelblau's function, log-scaled so the four minima read as valleys rather
 * than a flat floor under one enormous peak. The balls descend the same
 * log1p(f) that is drawn, so what you see is what they optimise.
 */
const R = 5; // domain is [-R, R]^2
const H = 2.2; // world height of the tallest point
const himmel = (x: number, y: number) => (x * x + y - 11) ** 2 + (x + y * y - 7) ** 2;
const FMAX = Math.log1p(himmel(-R, -R));
const loss = (x: number, y: number) => Math.log1p(himmel(x, y)) / FMAX;
function grad(x: number, y: number): [number, number] {
  const a = x * x + y - 11;
  const b = x + y * y - 7;
  const k = 1 / ((1 + himmel(x, y)) * FMAX);
  return [(4 * x * a + 2 * b) * k, (2 * a + 4 * y * b) * k];
}

// The mirror ball's two lights (DiscoBall.tsx), swept over the grid when the lights go out.
const PINK = new THREE.Color("#eb4bbe"), BLUE = new THREE.Color("#5578ff");
const SWEEP_MS = 2400;

const S = 4; // world half-width of the surface
const toWorld = (x: number, y: number) => new THREE.Vector3((x / R) * S, loss(x, y) * H, (y / R) * S);

type Runner = {
  p: [number, number];
  m: [number, number];
  v: [number, number];
  t: number;
  kind: "sgd" | "adam";
  ball: THREE.Mesh;
  trail: THREE.Line;
  pts: THREE.Vector3[];
  done: boolean;
};

function step(r: Runner, noise = 1) {
  const [gx, gy] = grad(r.p[0], r.p[1]);
  if (r.kind === "sgd") {
    // Plain gradient descent with a little noise standing in for minibatches.
    // The step is clipped so a steep wall cannot fling the ball off the map.
    const lr = 0.9;
    const g = Math.hypot(gx, gy), c = g * lr > 0.12 ? 0.12 / (g * lr) : 1;
    r.p[0] -= lr * gx * c + (Math.random() - 0.5) * 0.01 * noise;
    r.p[1] -= lr * gy * c + (Math.random() - 0.5) * 0.01 * noise;
  } else {
    const lr = 0.06, b1 = 0.9, b2 = 0.999, eps = 1e-8;
    r.t += 1;
    r.m = [b1 * r.m[0] + (1 - b1) * gx, b1 * r.m[1] + (1 - b1) * gy];
    r.v = [b2 * r.v[0] + (1 - b2) * gx * gx, b2 * r.v[1] + (1 - b2) * gy * gy];
    const mh = [r.m[0] / (1 - b1 ** r.t), r.m[1] / (1 - b1 ** r.t)];
    const vh = [r.v[0] / (1 - b2 ** r.t), r.v[1] / (1 - b2 ** r.t)];
    r.p[0] -= (lr * mh[0]) / (Math.sqrt(vh[0]) + eps);
    r.p[1] -= (lr * mh[1]) / (Math.sqrt(vh[1]) + eps);
  }
  r.p[0] = Math.max(-R, Math.min(R, r.p[0]));
  r.p[1] = Math.max(-R, Math.min(R, r.p[1]));
  if (Math.hypot(gx, gy) < 2e-4 || r.pts.length > 600) r.done = true;
}

function cssColor(name: string) {
  return new THREE.Color(getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "#111");
}

export function LossSurface({ className = "" }: { className?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [hint, setHint] = useState(true);
  const [canHover, setCanHover] = useState(false);
  useEffect(() => setCanHover(matchMedia("(hover: hover) and (pointer: fine)").matches), []);
  const [stats, setStats] = useState<{ sgd: number; adam: number } | null>(null);
  const api = useRef<{ reset: () => void; drop: () => void } | null>(null);
  const [noGL, setNoGL] = useState(false);

  useEffect(() => {
    const el = host.current!;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    // No WebGL (blocked, old GPU, headless): three throws here and would take the whole page down.
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setNoGL(true);
      return;
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    el.appendChild(renderer.domElement);
    renderer.domElement.style.touchAction = "manipulation";

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    const pivot = new THREE.Group();
    scene.add(pivot);

    // Filled surface: paints the background colour so far grid lines are hidden.
    const N = 48;
    const geo = new THREE.PlaneGeometry(2 * S, 2 * S, N, N);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = (pos.getX(i) / S) * R, y = (pos.getZ(i) / S) * R;
      pos.setY(i, loss(x, y) * H);
    }
    const fill = new THREE.MeshBasicMaterial({ polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    const surface = new THREE.Mesh(geo, fill);
    pivot.add(surface);

    // Grid lines every few vertices, in ink.
    const lineMat = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.35 });
    const gridPts: THREE.Vector3[] = [];
    const G = 28;
    for (let i = 0; i <= G; i++) {
      for (let j = 0; j < G; j++) {
        const u = -R + (2 * R * i) / G, a = -R + (2 * R * j) / G, b = -R + (2 * R * (j + 1)) / G;
        gridPts.push(toWorld(u, a), toWorld(u, b), toWorld(a, u), toWorld(b, u));
      }
    }
    const gridGeo = new THREE.BufferGeometry().setFromPoints(gridPts);
    // Per-point light, multiplied into the ink: white at alpha 1 leaves the line as it is, a higher alpha brightens it.
    const lights = new THREE.Float32BufferAttribute(new Float32Array(gridPts.length * 4).fill(1), 4);
    gridGeo.setAttribute("color", lights);
    lineMat.vertexColors = true;
    const grid = new THREE.LineSegments(gridGeo, lineMat);
    pivot.add(grid);
    let sweepAt = 0; // when the running sweep started, 0 when there is none
    let spinning = false, glow = 0, glowAt = 0; // the faint light while the ball is hovered, eased from 0 to 1
    /**
     * Light from the mirror ball, in patches like light off small mirrors. The sweep (p from 0 to 1) takes pink across
     * from the right and blue from the left; the glow keeps each faintly on its own side. shine(1, 0) is plain ink.
     */
    const shine = (p: number, t: number) => {
      const beam = (d: number) => Math.exp(-((d / 1.5) ** 2));
      const reach = 1.6 * S * (1 - 2 * p), drift = t / 700;
      gridPts.forEach((v, i) => {
        let a = 0, b = 0;
        if (p < 1) {
          const patch = 0.35 + 0.65 * Math.max(0, Math.sin(3.2 * v.x + 9 * p) * Math.sin(3.2 * v.z - 7 * p));
          a = beam(v.x + 0.4 * v.z - reach) * patch;
          b = beam(v.x - 0.4 * v.z + reach) * patch;
        }
        if (glow > 0) {
          const patch = 0.7 * glow * Math.max(0, Math.sin(2.2 * v.x + drift) * Math.sin(2.2 * v.z - 0.7 * drift));
          const side = 0.5 + v.x / (2 * S);
          a += patch * side;
          b += patch * (1 - side);
        }
        const on = Math.min(1, 1.6 * (a + b));
        const mix = (k: "r" | "g" | "b") => 1 - on + (on * (a * PINK[k] + b * BLUE[k])) / (a + b + 1e-6);
        lights.setXYZW(i, mix("r"), mix("g"), mix("b"), 1 + 1.9 * on);
      });
      lights.needsUpdate = true;
      dirty = true;
    };

    const runners: Runner[] = [];
    const ballGeo = new THREE.SphereGeometry(0.09, 20, 20);
    const accentMat = new THREE.MeshBasicMaterial();
    const inkMat = new THREE.MeshBasicMaterial();
    const accentLine = new THREE.LineBasicMaterial();
    // Hover preview: the path SGD would take from the point under the pointer, dashed; a click commits it.
    const previewMat = new THREE.LineDashedMaterial({ dashSize: 0.1, gapSize: 0.07 });
    const inkLine = new THREE.LineBasicMaterial();

    // Only draw a frame when something on screen moved: a ball, the spin, the theme or the size.
    let dirty = true;

    const paint = () => {
      dirty = true;
      const bg = cssColor("--bg"), ink = cssColor("--ink"), accent = cssColor("--accent");
      fill.color = bg;
      lineMat.color = ink;
      inkMat.color = ink;
      inkLine.color = ink;
      accentMat.color = accent;
      accentLine.color = accent;
      previewMat.color = accent;
    };
    paint();
    const onTheme = (e: Event) =>
      requestAnimationFrame((t) => {
        paint();
        if (!still && (e as CustomEvent).detail === "dark") sweepAt = t;
        else if (sweepAt || glow) {
          sweepAt = glow = 0;
          shine(1, t);
        }
        kick();
      });
    window.addEventListener("themechange", onTheme);
    const onSpin = (e: Event) => {
      spinning = !still && (e as CustomEvent<boolean>).detail;
      kick();
    };
    window.addEventListener("discospin", onSpin);
    const mq = matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", onTheme);

    const spawn = (x: number, y: number) => {
      for (const kind of ["sgd", "adam"] as const) {
        const ball = new THREE.Mesh(ballGeo, kind === "sgd" ? accentMat : inkMat);
        const trail = new THREE.Line(new THREE.BufferGeometry(), kind === "sgd" ? accentLine : inkLine);
        pivot.add(ball, trail);
        // Adam starts a hair offset so the two balls never sit exactly on top of each other.
        const o = kind === "adam" ? 0.05 : 0;
        runners.push({ p: [x + o, y + o], m: [0, 0], v: [0, 0], t: 0, kind, ball, trail, pts: [], done: false });
      }
      while (runners.length > 8) {
        const r = runners.shift()!;
        pivot.remove(r.ball, r.trail);
        r.trail.geometry.dispose();
      }
      dirty = true;
      kick();
    };
    const reset = () => {
      for (const r of runners.splice(0)) {
        pivot.remove(r.ball, r.trail);
        r.trail.geometry.dispose();
      }
      setStats(null);
      dirty = true;
      kick();
    };
    // The keyboard path: a drop somewhere on the inner 80% of the map, away from the clamped edges.
    const drop = () => {
      spawn((Math.random() * 2 - 1) * R * 0.8, (Math.random() * 2 - 1) * R * 0.8);
      setHint(false);
    };
    api.current = { reset, drop };

    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const onClick = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObject(surface)[0];
      if (!hit) return;
      const local = pivot.worldToLocal(hit.point.clone());
      spawn((local.x / S) * R, (local.z / S) * R);
      setHint(false);
    };
    renderer.domElement.addEventListener("pointerdown", onClick);

    const preview = new THREE.Line(new THREE.BufferGeometry(), previewMat);
    preview.visible = false;
    pivot.add(preview);
    let hoverAt: PointerEvent | null = null;
    const showPreview = () => {
      const e = hoverAt!;
      hoverAt = null;
      const rect = renderer.domElement.getBoundingClientRect();
      ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObject(surface)[0];
      preview.visible = Boolean(hit);
      if (hit) {
        const local = pivot.worldToLocal(hit.point.clone());
        const r = { p: [(local.x / S) * R, (local.z / S) * R], m: [0, 0], v: [0, 0], t: 0, kind: "sgd", pts: [] as THREE.Vector3[], done: false } as unknown as Runner;
        while (!r.done) {
          step(r, 0);
          const w = toWorld(r.p[0], r.p[1]);
          w.y += 0.04;
          r.pts.push(w);
        }
        preview.geometry.dispose();
        preview.geometry = new THREE.BufferGeometry().setFromPoints(r.pts);
        preview.computeLineDistances();
      }
      dirty = true;
      kick();
    };
    // Mouse only (touch has no hover); at most one raycast per frame.
    // The spin holds still while the pointer is on the surface, so the previewed path stays under it.
    let hovering = false;
    const onHover = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      hovering = true;
      if (!hoverAt) requestAnimationFrame(showPreview);
      hoverAt = e;
    };
    const onLeave = () => {
      hovering = false;
      hoverAt = null;
      preview.visible = false;
      dirty = true;
      kick();
    };
    renderer.domElement.addEventListener("pointermove", onHover);
    renderer.domElement.addEventListener("pointerleave", onLeave);

    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      camera.aspect = w / h;
      camera.position.set(0, 8.6, 11.8);
      camera.lookAt(0, 0.4, 0);
      camera.updateProjectionMatrix();
      dirty = true;
    };
    resize();
    const ro = new ResizeObserver(() => {
      resize();
      kick();
    });
    ro.observe(el);

    // Frames are requested only while the surface is on screen and something moves (a ball, the
    // spin); a redraw (theme, size, reset) asks for one through kick().
    let visible = true;
    let raf = 0;
    const kick = () => {
      if (!raf && visible) raf = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      kick();
    });
    io.observe(el);

    const advance = (r: Runner) => {
      for (let k = 0; k < 2; k++) step(r);
      const w = toWorld(r.p[0], r.p[1]);
      w.y += 0.08;
      r.ball.position.copy(w);
      r.pts.push(w.clone());
    };
    const retrace = (r: Runner) => {
      r.trail.geometry.dispose();
      r.trail.geometry = new THREE.BufferGeometry().setFromPoints(r.pts);
    };

    let frame = 0;
    let lastSpin = 0;
    const loop = (t: number) => {
      raf = 0;
      if (!still || runners.some((r) => !r.done)) kick();
      frame++;
      let changed = false;
      const lit = spinning && document.documentElement.dataset.theme === "dark" ? 1 : 0;
      if (sweepAt || glow || lit) {
        const p = sweepAt ? Math.min(1, (t - sweepAt) / SWEEP_MS) : 1;
        glow += (lit - glow) * (1 - Math.exp(-Math.min(t - glowAt, 100) / 250));
        if (!lit && glow < 0.01) glow = 0;
        if (p === 1) sweepAt = 0;
        shine(p, t);
      }
      glowAt = t;
      for (const r of runners) {
        if (r.done) continue;
        advance(r);
        retrace(r);
        changed = true;
      }
      if (changed && frame % 6 === 0) {
        const last = (k: Runner["kind"]) => runners.filter((r) => r.kind === k).at(-1);
        const s = last("sgd"), a = last("adam");
        if (s && a) setStats({ sgd: loss(s.p[0], s.p[1]), adam: loss(a.p[0], a.p[1]) });
      }
      // The idle spin alone is capped near 30fps; with balls rolling it rides along at the display
      // rate. Time-based, 0.072 rad/s (the old 0.0012 per 60Hz frame), capped so a return from
      // off-screen does not jump.
      if (!still && !hovering && (changed || dirty || t - lastSpin >= 33)) {
        pivot.rotation.y += 0.000072 * Math.min(t - lastSpin, 100);
        lastSpin = t;
        dirty = true;
      }
      if (!changed && !dirty) return;
      dirty = false;
      renderer.render(scene, camera);
    };
    kick();

    // An opening drop, so the toy explains itself before anyone clicks. With reduced motion it
    // does not roll: the finished descent is drawn in one frame.
    const opener = setTimeout(() => {
      spawn(-0.6, 4.4);
      if (!still) return;
      for (const r of runners) {
        while (!r.done) advance(r);
        retrace(r);
      }
    }, still ? 0 : 1400);

    return () => {
      clearTimeout(opener);
      visible = false; // a queued theme or resize callback must not restart the loop
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("themechange", onTheme);
      window.removeEventListener("discospin", onSpin);
      mq.removeEventListener("change", onTheme);
      renderer.domElement.removeEventListener("pointerdown", onClick);
      renderer.domElement.removeEventListener("pointermove", onHover);
      renderer.domElement.removeEventListener("pointerleave", onLeave);
      renderer.dispose();
      geo.dispose();
      el.removeChild(renderer.domElement);
    };
  }, []);

  if (noGL) return null;

  return (
    <figure className={`relative ${className}`}>
      <div
        ref={host}
        role="button"
        tabIndex={0}
        aria-label="Loss surface with four valleys. Drop a ball and two optimisers, SGD and Adam, roll downhill from the same spot. Press Enter to drop one."
        onKeyDown={(e) => {
          if (e.key !== "Enter" && e.key !== " ") return;
          e.preventDefault();
          api.current?.drop();
        }}
        className="aspect-[3/2] w-full cursor-crosshair overflow-hidden rounded-[var(--radius)] md:aspect-[4/3]"
      />
      <figcaption className="pointer-events-none absolute inset-x-0 bottom-2 flex items-end justify-between gap-2">
        <span className="meta">
          {hint ? (canHover ? "loss surface: hover to see where SGD rolls, click to drop a ball" : "loss surface: click to drop a ball") : (
            <>
              <span className="text-accent">● sgd</span> {stats ? stats.sgd.toFixed(3) : "-"}
              <span className="ml-3 text-ink">● adam</span> {stats ? stats.adam.toFixed(3) : "-"}
            </>
          )}
        </span>
        <button
          type="button"
          onClick={() => api.current?.reset()}
          className="meta pointer-events-auto rounded-full bg-surface px-2.5 py-1 hover:text-ink"
        >
          reset
        </button>
      </figcaption>
    </figure>
  );
}
