import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useSpring,
  useTransform,
  useScroll,
  useVelocity,
  useAnimationFrame,
  useReducedMotion,
} from "framer-motion";
import { entropy } from "./crypto.js";

/* ---------- toasts ---------- */
const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const toast = useCallback((msg, kind = "ok") => {
    const id = Math.random().toString(36).slice(2);
    setItems((a) => [...a.slice(-2), { id, msg, kind }]);
    setTimeout(() => setItems((a) => a.filter((x) => x.id !== id)), 2600);
  }, []);
  return (
    <ToastCtx.Provider value={toast}>
      {children}
      <div className="toasts" aria-live="polite">
        <AnimatePresence>
          {items.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 20, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10 }}
              className={"toast " + t.kind}
            >
              {t.msg}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastCtx.Provider>
  );
}

/* ---------- cursor ---------- */
export function Cursor() {
  const fine = useMemo(() => typeof matchMedia !== "undefined" && matchMedia("(pointer:fine)").matches, []);
  const x = useMotionValue(-100);
  const y = useMotionValue(-100);
  const rx = useSpring(x, { stiffness: 500, damping: 40, mass: 0.5 });
  const ry = useSpring(y, { stiffness: 500, damping: 40, mass: 0.5 });
  const [label, setLabel] = useState("");
  const [big, setBig] = useState(false);
  const [down, setDown] = useState(false);
  const [off, setOff] = useState(false);
  useEffect(() => {
    if (!fine) return;
    document.documentElement.classList.add("has-cursor");
    const mv = (e) => {
      x.set(e.clientX);
      y.set(e.clientY);
      setOff(!!(e.target.matches && e.target.matches("input,textarea")));
      const t = e.target.closest ? e.target.closest("[data-cursor],a,button,[role=button],label") : null;
      if (t) {
        setBig(true);
        setLabel(t.getAttribute("data-cursor") || "");
      } else {
        setBig(false);
        setLabel("");
      }
    };
    const dn = (e) => {
      setDown(true);
      const d = document.createElement("div");
      d.className = "ripple";
      d.style.left = e.clientX + "px";
      d.style.top = e.clientY + "px";
      document.body.appendChild(d);
      setTimeout(() => d.remove(), 720);
    };
    const up = () => setDown(false);
    window.addEventListener("pointermove", mv);
    window.addEventListener("pointerdown", dn);
    window.addEventListener("pointerup", up);
    return () => {
      window.removeEventListener("pointermove", mv);
      window.removeEventListener("pointerdown", dn);
      window.removeEventListener("pointerup", up);
      document.documentElement.classList.remove("has-cursor");
    };
  }, [fine]);
  if (!fine) return null;
  return (
    <>
      <motion.div className="cur-dot" style={{ x, y }} />
      <motion.div className={"cur-ring" + (big ? " big" : "") + (down ? " down" : "") + (off ? " off" : "")} style={{ x: rx, y: ry }}>
        {label && <span>{label}</span>}
      </motion.div>
    </>
  );
}

/* ---------- magnetic button ---------- */
export function Magnetic({ children, strength = 0.35 }) {
  const ref = useRef(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 220, damping: 14, mass: 0.4 });
  const sy = useSpring(y, { stiffness: 220, damping: 14, mass: 0.4 });
  const move = (e) => {
    const r = ref.current.getBoundingClientRect();
    x.set((e.clientX - (r.left + r.width / 2)) * strength);
    y.set((e.clientY - (r.top + r.height / 2)) * strength);
  };
  const leave = () => {
    x.set(0);
    y.set(0);
  };
  return (
    <motion.div ref={ref} className="mag" style={{ x: sx, y: sy }} onPointerMove={move} onPointerLeave={leave}>
      {children}
    </motion.div>
  );
}
export function Btn({ children, variant = "primary", onClick, disabled, cursor, type = "button" }) {
  return (
    <Magnetic>
      <button type={type} className={"btn " + variant} onClick={onClick} disabled={disabled} data-cursor={cursor} onMouseEnter={(e) => e.currentTarget.style.setProperty("--h", pickRiso())}>
        <span>{children}</span>
      </button>
    </Magnetic>
  );
}

/* ---------- scramble text ---------- */
const GL = "ABCDEF0123456789#%&*+<>/=";
export function useScramble(target, { duration = 700 } = {}) {
  const [out, setOut] = useState(target);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) {
      setOut(target);
      return;
    }
    let raf;
    const start = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - start) / duration);
      let s = "";
      for (let i = 0; i < target.length; i++) {
        const ch = target[i];
        if (ch === " " || ch === "\n") {
          s += ch;
          continue;
        }
        s += p >= (i / target.length) * 0.65 + 0.3 ? ch : GL[(Math.random() * GL.length) | 0];
      }
      setOut(s);
      if (p < 1) raf = requestAnimationFrame(tick);
      else setOut(target);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration, reduce]);
  return out;
}
export function Scramble({ text, duration, className }) {
  const s = useScramble(text, { duration });
  return <span className={className}>{s}</span>;
}

/* ---------- marquee driven by scroll velocity ---------- */
const wrap = (min, max, v) => {
  const r = max - min;
  return ((((v - min) % r) + r) % r) + min;
};
export function Marquee({ children, base = -3 }) {
  const baseX = useMotionValue(0);
  const { scrollY } = useScroll();
  const vel = useVelocity(scrollY);
  const smooth = useSpring(vel, { damping: 50, stiffness: 400 });
  const vf = useTransform(smooth, [0, 1000], [0, 5], { clamp: false });
  const x = useTransform(baseX, (v) => wrap(-25, 0, v) + "%");
  const dir = useRef(1);
  const reduce = useReducedMotion();
  useAnimationFrame((t, delta) => {
    if (reduce) return;
    let mv = dir.current * base * (delta / 1000);
    if (vf.get() < 0) dir.current = -1;
    else if (vf.get() > 0) dir.current = 1;
    mv += dir.current * mv * vf.get();
    baseX.set(baseX.get() + mv);
  });
  return (
    <div className="marquee" aria-hidden="true">
      <motion.div className="mq-track" style={{ x }}>
        {[0, 1, 2, 3].map((i) => (
          <span key={i}>{children}</span>
        ))}
      </motion.div>
    </div>
  );
}

/* ---------- spotlight card ---------- */
export function Spot({ children, className = "", ...rest }) {
  const ref = useRef(null);
  const move = (e) => {
    const r = ref.current.getBoundingClientRect();
    ref.current.style.setProperty("--mx", e.clientX - r.left + "px");
    ref.current.style.setProperty("--my", e.clientY - r.top + "px");
  };
  return (
    <div ref={ref} className={"spot " + className} onPointerMove={move} {...rest}>
      {children}
    </div>
  );
}

/* ---------- count up ---------- */
export function Count({ value, decimals = 0, suffix = "", locale = false }) {
  const mv = useSpring(0, { stiffness: 90, damping: 20 });
  const txt = useTransform(mv, (v) => (locale ? Math.round(v).toLocaleString("en-US") : v.toFixed(decimals)) + suffix);
  useEffect(() => {
    mv.set(value);
  }, [value]);
  return <motion.span>{txt}</motion.span>;
}

/* ---------- reveal helpers ---------- */
export function Reveal({ children, delay = 0, y = 28, className = "" }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-8% 0px" }}
      transition={{ duration: 0.8, delay, ease: [0.2, 0.7, 0.1, 1] }}
    >
      {children}
    </motion.div>
  );
}
export function SplitTitle({ text, className = "", delay = 0, inView = true }) {
  const words = text.split(" ");
  const label = text.replace(/_/g, "");
  return (
    <h2 className={"split " + className} aria-label={label}>
      {words.map((w, i) => {
        const em = w.startsWith("_");
        const t = em ? w.replace(/^_|_$/g, "") : w;
        const anim = inView
          ? { whileInView: { y: 0 }, viewport: { once: true, margin: "-10% 0px" } }
          : { animate: { y: 0 } };
        return (
          <span className="w" key={i} aria-hidden="true">
            <motion.span
              className={em ? "em" : ""}
              initial={{ y: "110%" }}
              {...anim}
              transition={{ duration: 0.9, delay: delay + i * 0.07, ease: [0.2, 0.8, 0.1, 1] }}
            >
              {t}
            </motion.span>
          </span>
        );
      })}
    </h2>
  );
}

/* ---------- hash visuals ---------- */
export function HashPrint({ bytes }) {
  const cells = useMemo(() => {
    const a = [];
    const src = bytes && bytes.length ? bytes : new Uint8Array(32);
    for (const b of src) a.push(b >> 4, b & 15);
    return a;
  }, [bytes]);
  return (
    <div className="hp" aria-label="SHA-256 fingerprint grid" role="img">
      {cells.map((n, i) => (
        <motion.i
          key={i}
          title={n.toString(16)}
          animate={{ opacity: 0.1 + (n / 15) * 0.9, scale: 0.55 + (n / 15) * 0.45 }}
          transition={{ duration: 0.5, delay: i * 0.005 }}
        />
      ))}
    </div>
  );
}
export function BitGrid({ bits }) {
  return (
    <div className="bg256" role="img" aria-label="256 bit difference map">
      {Array.from(bits).map((d, i) => (
        <motion.i
          key={i}
          className={d ? "on" : ""}
          animate={{ scale: d ? 1 : 0.7, opacity: d ? 1 : 0.3 }}
          transition={{ type: "spring", stiffness: 300, damping: 18, delay: (i % 32) * 0.006 + Math.floor(i / 32) * 0.004 }}
        />
      ))}
    </div>
  );
}

/* ---------- encryption visuals ---------- */
export function Pipeline({ steps, stage, times }) {
  return (
    <div className="pipe">
      {steps.map((s, i) => (
        <React.Fragment key={s.k}>
          <div className={"node" + (stage > i ? " done" : "") + (stage === i ? " act" : "")}>
            <motion.b animate={{ scale: stage === i ? 1.18 : 1 }}>{String(i + 1).padStart(2, "0")}</motion.b>
            <span>{s.t}</span>
            <small>{times[i] != null ? times[i].toFixed(1) + " ms" : s.d}</small>
          </div>
          {i < steps.length - 1 && (
            <div className="wire">
              <motion.u initial={false} animate={{ scaleX: stage > i ? 1 : 0 }} transition={{ duration: 0.4 }} />
            </div>
          )}
        </React.Fragment>
      ))}
    </div>
  );
}
export function ByteMatrix({ bytes, orig, tagLen = 16, onFlip, max = 160 }) {
  const shown = Math.min(bytes.length, max);
  return (
    <div className="bm">
      {Array.from(bytes.slice(0, shown)).map((b, i) => {
        const flipped = b !== orig[i];
        const tag = i >= bytes.length - tagLen;
        return (
          <motion.button
            key={i}
            type="button"
            className={"by" + (flipped ? " fl" : "") + (tag ? " tag" : "")}
            data-cursor="FLIP"
            whileTap={{ scale: 0.8 }}
            onClick={(e) => onFlip(i, e)}
            title={tag ? "authentication tag byte" : "ciphertext byte"}
          >
            {b.toString(16).padStart(2, "0")}
          </motion.button>
        );
      })}
      {bytes.length > shown && <span className="more">+{bytes.length - shown} bytes</span>}
    </div>
  );
}
export function Strength({ pw }) {
  const e = entropy(pw);
  const lvl = e < 28 ? 0 : e < 45 ? 1 : e < 64 ? 2 : 3;
  const names = ["Weak", "Fair", "Strong", "Excellent"];
  return (
    <div className="str">
      <div className="bars">
        {[0, 1, 2, 3].map((n) => (
          <motion.i key={n} animate={{ opacity: pw && n <= lvl ? 1 : 0.18, scaleY: pw && n <= lvl ? 1 : 0.6 }} />
        ))}
      </div>
      <span>{pw ? names[lvl] + " · about " + Math.round(e) + " bits" : "Empty"}</span>
    </div>
  );
}

/* ---------- signature visuals ---------- */
export function Stamp({ state }) {
  const label = state === "valid" ? "VERIFIED" : state === "invalid" ? "TAMPERED" : "UNSIGNED";
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={state}
        className={"stamp " + state}
        initial={{ scale: 2.2, opacity: 0, rotate: -14 }}
        animate={{ scale: 1, opacity: 1, rotate: -5 }}
        exit={{ opacity: 0 }}
        transition={{ type: "spring", stiffness: 380, damping: 16 }}
      >
        {label}
      </motion.div>
    </AnimatePresence>
  );
}
export function SigBars({ sig }) {
  const arr = sig && sig.length ? Array.from(sig) : new Array(64).fill(0);
  return (
    <div className="sigbars" role="img" aria-label="signature barcode">
      {arr.map((b, i) => (
        <motion.i key={i} animate={{ height: 8 + (b / 255) * 52 + "px", opacity: sig ? 1 : 0.2 }} transition={{ delay: i * 0.008 }} />
      ))}
    </div>
  );
}

/* ---------- telemetry ---------- */
export function Sparkbars({ times }) {
  const arr = [...Array(Math.max(0, 14 - times.length)).fill(null), ...times.slice(-14)];
  const max = Math.max(...times, 1);
  return (
    <div className="sb">
      {arr.map((t, i) => (
        <motion.div
          key={i}
          className={i === arr.length - 1 && t != null ? "last" : ""}
          animate={{ height: t == null ? "3%" : Math.max(5, (t / max) * 100) + "%" }}
          transition={{ type: "spring", stiffness: 200, damping: 20 }}
          title={t == null ? "" : t.toFixed(2) + " ms"}
        />
      ))}
    </div>
  );
}

/* ---------- copy ---------- */
export function Copy({ value, children, className = "" }) {
  const toast = useToast();
  const go = async () => {
    try {
      await navigator.clipboard.writeText(value);
      toast("Copied to clipboard");
    } catch (e) {
      toast("Clipboard blocked here, select the text instead", "warn");
    }
  };
  return (
    <button type="button" className={"cp " + className} data-cursor="COPY" onClick={go}>
      {children}
    </button>
  );
}

/* ---------- theme toggle with circular reveal ---------- */
export function ThemeToggle({ theme, setTheme }) {
  const flip = (e) => {
    const next = theme === "dark" ? "light" : "dark";
    const apply = () => {
      document.documentElement.dataset.theme = next;
      flushSync(() => setTheme(next));
    };
    try {
      if (document.startViewTransition && !matchMedia("(prefers-reduced-motion:reduce)").matches) {
        const x = e.clientX;
        const y = e.clientY;
        const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
        const t = document.startViewTransition(apply);
        t.ready
          .then(() =>
            document.documentElement.animate(
              { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
              { duration: 700, easing: "cubic-bezier(.2,.7,.1,1)", pseudoElement: "::view-transition-new(root)" }
            )
          )
          .catch(() => {});
        return;
      }
    } catch (err) {}
    apply();
  };
  return (
    <button type="button" className="icon-btn" onClick={flip} aria-label="Toggle light and dark theme" data-cursor="THEME">
      <span className={"sun " + theme} />
    </button>
  );
}

/* ---------- command palette ---------- */
export function Palette({ open, onClose, commands }) {
  const [q, setQ] = useState("");
  const [i, setI] = useState(0);
  const inp = useRef(null);
  const list = commands.filter((c) => c.label.toLowerCase().includes(q.toLowerCase()));
  useEffect(() => {
    if (open) {
      setQ("");
      setI(0);
      setTimeout(() => inp.current && inp.current.focus(), 60);
    }
  }, [open]);
  const key = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setI((x) => Math.min(list.length - 1, x + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setI((x) => Math.max(0, x - 1));
    } else if (e.key === "Enter") {
      const c = list[i];
      if (c) {
        onClose();
        c.run();
      }
    } else if (e.key === "Escape") onClose();
  };
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="pal-bg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div
            className="pal"
            role="dialog"
            aria-label="Command palette"
            initial={{ y: -24, scale: 0.97, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: -10, opacity: 0 }}
            transition={{ type: "spring", stiffness: 340, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
          >
            <input
              ref={inp}
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setI(0);
              }}
              onKeyDown={key}
              placeholder="Type a command"
              aria-label="Search commands"
            />
            <ul>
              {list.map((c, n) => (
                <li
                  key={c.label}
                  className={n === i ? "on" : ""}
                  onMouseEnter={() => setI(n)}
                  onClick={() => {
                    onClose();
                    c.run();
                  }}
                >
                  <span>{c.label}</span>
                  <kbd>{c.hint}</kbd>
                </li>
              ))}
              {!list.length && <li className="none">No match</li>}
            </ul>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------- preloader ---------- */
export function Preloader({ onDone }) {
  const [n, setN] = useState(0);
  const label = useScramble("INITIALISING CRYPTO.SUBTLE", { duration: 800 });
  useEffect(() => {
    let raf;
    const s = performance.now();
    const D = 900;
    let to;
    const t = (now) => {
      const p = Math.min(1, (now - s) / D);
      setN(Math.floor(p * p * (3 - 2 * p) * 100));
      if (p < 1) raf = requestAnimationFrame(t);
      else to = setTimeout(onDone, 250);
    };
    raf = requestAnimationFrame(t);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(to);
    };
  }, []);
  return (
    <motion.div className="pre" initial={{ clipPath: "inset(0 0 0% 0)" }} exit={{ clipPath: "inset(0 0 100% 0)" }} transition={{ duration: 0.9, ease: [0.8, 0, 0.2, 1] }}>
      <div className="pre-n">{String(n).padStart(3, "0")}</div>
      <div className="pre-l">{label}</div>
      <div className="pre-bar">
        <i style={{ transform: `scaleX(${n / 100})` }} />
      </div>
    </motion.div>
  );
}

/* ---------- shared riso palette + burst helper ---------- */
export const RISO = ["#FF5B1F", "#FFC72C", "#FF8FC7", "#19C3A6", "#6FA8FF"];
export const pickRiso = () => RISO[(Math.random() * RISO.length) | 0];
export function burst(x, y, n = 26, colors) {
  window.dispatchEvent(new CustomEvent("cl:burst", { detail: { x, y, n, colors } }));
}
export function burstEl(el, n, colors) {
  if (!el || !el.getBoundingClientRect) return;
  const r = el.getBoundingClientRect();
  burst(r.left + r.width / 2, r.top + r.height / 2, n, colors);
}
const reducedMotion = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion:reduce)").matches;

/* ---------- ink particle field (hero) ---------- */
export function ParticleField() {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0;
    let h = 0;
    let raf;
    const mouse = { x: -999, y: -999 };
    const P = [];
    const size = () => {
      const ow = w || 1;
      const oh = h || 1;
      w = c.clientWidth;
      h = c.clientHeight;
      c.width = w * dpr;
      c.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      P.forEach((p) => {
        p.hx *= w / ow;
        p.hy *= h / oh;
      });
    };
    size();
    for (let i = 0; i < 120; i++) {
      const hx = Math.random() * w;
      const hy = Math.random() * h;
      P.push({ hx, hy, x: hx, y: hy, vx: 0, vy: 0, r: 3 + Math.random() * 8, col: RISO[i % 5], shape: i % 4, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.03, ph: Math.random() * 6.28 });
    }
    const mv = (e) => {
      const r = c.getBoundingClientRect();
      mouse.x = e.clientX - r.left;
      mouse.y = e.clientY - r.top;
    };
    const reduce = reducedMotion();
    const loop = (t) => {
      ctx.clearRect(0, 0, w, h);
      for (const p of P) {
        const tx = p.hx + Math.sin(t * 0.0006 + p.ph) * 7;
        const ty = p.hy + Math.cos(t * 0.0005 + p.ph) * 7;
        let ax = (tx - p.x) * 0.014;
        let ay = (ty - p.y) * 0.014;
        const dx = p.x - mouse.x;
        const dy = p.y - mouse.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < 190) {
          const f = (190 - d) / 190;
          ax += (dx / d) * f * 3.4;
          ay += (dy / d) * f * 3.4;
          p.rot += 0.12 * f;
        }
        p.vx = (p.vx + ax) * 0.9;
        p.vy = (p.vy + ay) * 0.9;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = 0.92;
        ctx.fillStyle = p.col;
        ctx.strokeStyle = p.col;
        ctx.lineWidth = 2.5;
        if (p.shape === 0) {
          ctx.beginPath();
          ctx.arc(0, 0, p.r, 0, 6.283);
          ctx.fill();
        } else if (p.shape === 1) {
          ctx.beginPath();
          ctx.arc(0, 0, p.r, 0, 6.283);
          ctx.stroke();
        } else if (p.shape === 2) {
          ctx.fillRect(-p.r, -1.5, p.r * 2, 3);
          ctx.fillRect(-1.5, -p.r, 3, p.r * 2);
        } else {
          ctx.fillRect(-p.r * 0.7, -p.r * 0.7, p.r * 1.4, p.r * 1.4);
        }
        ctx.restore();
      }
      if (!reduce) raf = requestAnimationFrame(loop);
    };
    loop(0);
    window.addEventListener("pointermove", mv);
    window.addEventListener("resize", size);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", mv);
      window.removeEventListener("resize", size);
    };
  }, []);
  return <canvas ref={ref} className="field" aria-hidden="true" />;
}

/* ---------- splash colour cursor: gooey ink droplets ---------- */
export function Splash() {
  const ref = useRef(null);
  useEffect(() => {
    if (reducedMotion()) return;
    const c = ref.current;
    const ctx = c.getContext("2d");
    let w = 0;
    let h = 0;
    let raf;
    let ci = 0;
    let lastCol = performance.now();
    let last = null;
    const P = [];
    const size = () => {
      w = c.width = innerWidth;
      h = c.height = innerHeight;
    };
    size();
    const spawn = (x, y, vx, vy, r, color) => {
      if (P.length > 520) P.shift();
      P.push({ x, y, vx, vy, r, life: 1, dec: 0.006 + Math.random() * 0.01, color });
    };
    const mv = (e) => {
      const now = performance.now();
      if (now - lastCol > 380) {
        ci++;
        lastCol = now;
      }
      if (last) {
        const dx = e.clientX - last.x;
        const dy = e.clientY - last.y;
        const sp = Math.hypot(dx, dy);
        if (sp > 2) {
          const n = Math.min(4, 1 + ((sp / 18) | 0));
          for (let i = 0; i < n; i++) {
            const t = Math.random();
            spawn(last.x + dx * t, last.y + dy * t, dx * 0.12 + (Math.random() - 0.5) * 3, dy * 0.12 + (Math.random() - 0.5) * 3, 3 + Math.random() * Math.min(11, sp * 0.18), RISO[ci % RISO.length]);
          }
        }
      }
      last = { x: e.clientX, y: e.clientY };
    };
    const bu = (x, y, n, colors) => {
      const cs = colors || RISO;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 2 + Math.random() * 9;
        spawn(x, y, Math.cos(a) * s, Math.sin(a) * s, 5 + Math.random() * (i % 5 === 0 ? 22 : 12), cs[(Math.random() * cs.length) | 0]);
      }
    };
    const onBurst = (e) => bu(e.detail.x, e.detail.y, e.detail.n || 26, e.detail.colors);
    const dn = (e) => bu(e.clientX, e.clientY, 16);
    const loop = () => {
      ctx.clearRect(0, 0, w, h);
      for (let i = P.length - 1; i >= 0; i--) {
        const p = P[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.93;
        p.vy = p.vy * 0.93 + 0.05;
        p.r *= 0.993;
        p.life -= p.dec;
        if (p.life <= 0 || p.r < 0.8) {
          P.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.min(1, p.life * 1.6);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, 6.283);
        ctx.fill();
      }
      raf = requestAnimationFrame(loop);
    };
    loop();
    window.addEventListener("pointermove", mv);
    window.addEventListener("pointerdown", dn);
    window.addEventListener("cl:burst", onBurst);
    window.addEventListener("resize", size);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", mv);
      window.removeEventListener("pointerdown", dn);
      window.removeEventListener("cl:burst", onBurst);
      window.removeEventListener("resize", size);
    };
  }, []);
  return <canvas ref={ref} className="splash" aria-hidden="true" />;
}

/* ---------- liquid curtain page transition ---------- */
const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
export function wipeTo(cb) {
  if (reducedMotion()) {
    cb();
    return;
  }
  window.dispatchEvent(new CustomEvent("cl:wipe", { detail: { cb } }));
}
export function LiquidWipe() {
  const svg = useRef(null);
  const a = useRef(null);
  const b = useRef(null);
  const busy = useRef(false);
  useEffect(() => {
    const N = 28;
    const edge = (W, H, q, phase, seed) => {
      const amp = 110 * Math.sin(Math.PI * q);
      const base = H * (1 - q);
      let d = "";
      for (let i = 0; i <= N; i++) {
        const x = (W * i) / N;
        const y = base + amp * (Math.sin(i * 0.55 + seed + q * 5) * 0.6 + Math.sin(i * 1.3 - seed * 2 + q * 8) * 0.4);
        d += (i ? " L" : "M") + x.toFixed(1) + "," + y.toFixed(1);
      }
      return phase === 0 ? d + ` L${W},${H + 200} L0,${H + 200} Z` : d + ` L${W},-200 L0,-200 Z`;
    };
    const run = (e) => {
      if (busy.current) {
        e.detail.cb();
        return;
      }
      busy.current = true;
      const W = innerWidth;
      const H = innerHeight;
      const s = svg.current;
      s.setAttribute("viewBox", `0 0 ${W} ${H}`);
      s.style.display = "block";
      const c1 = pickRiso();
      let c2 = pickRiso();
      while (c2 === c1) c2 = pickRiso();
      a.current.setAttribute("fill", c1);
      b.current.setAttribute("fill", c2);
      const t0 = performance.now();
      let called = false;
      const step = (now) => {
        const t = now - t0;
        if (t < 860) {
          const cov = (k) => easeIO(clamp01((t - k * 150) / 640));
          a.current.setAttribute("d", edge(W, H, cov(0), 0, 1));
          b.current.setAttribute("d", edge(W, H, cov(1), 0, 3));
        } else {
          if (!called) {
            called = true;
            try { e.detail.cb(); } catch (err) {}
          }
          const unc = (k) => easeIO(clamp01((t - 860 - (1 - k) * 150) / 640));
          a.current.setAttribute("d", edge(W, H, unc(0), 1, 5));
          b.current.setAttribute("d", edge(W, H, unc(1), 1, 7));
        }
        if (t < 1660) requestAnimationFrame(step);
        else {
          s.style.display = "none";
          busy.current = false;
        }
      };
      requestAnimationFrame(step);
    };
    window.addEventListener("cl:wipe", run);
    return () => window.removeEventListener("cl:wipe", run);
  }, []);
  return (
    <svg ref={svg} className="wipe" preserveAspectRatio="none" style={{ display: "none" }} aria-hidden="true">
      <path ref={a} d="" />
      <path ref={b} d="" />
    </svg>
  );
}

/* ---------- crumpled paper that catches light + type that wobbles with cursor speed ---------- */
export function Wrinkle() {
  const light = useRef(null);
  const disp = useRef(null);
  const turb = useRef(null);
  useEffect(() => {
    if (reducedMotion()) return;
    let mx = innerWidth / 2;
    let my = innerHeight / 2;
    let px = mx;
    let py = my;
    let speed = 0;
    let lastT = 0;
    let tick = 0;
    let targets = [];
    let raf;
    const mv = (e) => {
      mx = e.clientX;
      my = e.clientY;
    };
    window.addEventListener("pointermove", mv);
    const loop = (now) => {
      tick++;
      const sp = Math.hypot(mx - px, my - py);
      px = mx;
      py = my;
      speed += (sp - speed) * 0.15;
      if (now - lastT > 120) {
        lastT = now;
        const ang = (Math.atan2(my - innerHeight / 2, mx - innerWidth / 2) * 180) / Math.PI;
        if (light.current) light.current.setAttribute("azimuth", ang.toFixed(0));
      }
      if (tick % 30 === 1) targets = [...document.querySelectorAll(".display")];
      const s = Math.min(46, speed * 1.1);
      if (disp.current) disp.current.setAttribute("scale", s.toFixed(1));
      if (turb.current) turb.current.setAttribute("baseFrequency", "0.012 " + (0.018 + s * 0.0006).toFixed(4));
      const f = s > 1 ? "url(#wobble)" : "none";
      targets.forEach((el) => {
        if (el.style.filter !== f) el.style.filter = f;
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", mv);
    };
  }, []);
  return (
    <>
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
        <defs>
          <filter id="goo">
            <feGaussianBlur in="SourceGraphic" stdDeviation="7" result="b" />
            <feColorMatrix in="b" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -10" />
          </filter>
          <filter id="paper" x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.014 0.022" numOctaves="5" seed="7" result="n" />
            <feDiffuseLighting in="n" surfaceScale="7" diffuseConstant="1.1" lightingColor="#ffffff">
              <feDistantLight ref={light} azimuth="225" elevation="58" />
            </feDiffuseLighting>
          </filter>
          <filter id="wobble" x="-5%" y="-15%" width="110%" height="130%">
            <feTurbulence ref={turb} type="fractalNoise" baseFrequency="0.012 0.02" numOctaves="2" seed="3" result="t" />
            <feDisplacementMap ref={disp} in="SourceGraphic" in2="t" scale="0" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
      </svg>
      <div className="wrinkle" aria-hidden="true" />
    </>
  );
}

/* ---------- spinning sticker, faster when you scroll ---------- */
export function SpinBadge() {
  const rot = useMotionValue(0);
  const { scrollY } = useScroll();
  const vel = useVelocity(scrollY);
  const sm = useSpring(vel, { damping: 50, stiffness: 400 });
  const btn = useRef(null);
  useAnimationFrame((t, d) => {
    rot.set(rot.get() + d * 0.04 + Math.abs(sm.get()) * d * 0.0004);
  });
  return (
    <button ref={btn} type="button" className="spin" data-cursor="SPLASH" aria-label="Splash some colour" onClick={() => burstEl(btn.current, 46)}>
      <motion.svg viewBox="0 0 200 200" style={{ rotate: rot }}>
        <defs>
          <path id="circ" d="M100,100 m-78,0 a78,78 0 1,1 156,0 a78,78 0 1,1 -156,0" />
        </defs>
        <text>
          <textPath href="#circ" textLength="486" lengthAdjust="spacing">MAKE A MESS · MAKE A MESS · MAKE A MESS ·</textPath>
        </text>
      </motion.svg>
      <span className="dot">+</span>
    </button>
  );
}

/* ---------- preview card that follows the cursor ---------- */
export function FollowPreview({ show, label, children }) {
  const x = useMotionValue(-300);
  const y = useMotionValue(-300);
  const sx = useSpring(x, { stiffness: 260, damping: 26 });
  const sy = useSpring(y, { stiffness: 260, damping: 26 });
  useEffect(() => {
    const mv = (e) => {
      x.set(e.clientX + 28);
      y.set(e.clientY - 96);
    };
    window.addEventListener("pointermove", mv);
    return () => window.removeEventListener("pointermove", mv);
  }, []);
  return (
    <motion.div className="follow" style={{ x: sx, y: sy }} aria-hidden="true">
      <AnimatePresence mode="wait">
        {show && (
          <motion.div
            key={label}
            className="follow-in"
            initial={{ opacity: 0, scale: 0.8, rotate: -5 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ type: "spring", stiffness: 320, damping: 24 }}
          >
            <small>{label}</small>
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

/* ---------- letters that react to cursor distance ---------- */
export function Proximity({ text, className = "" }) {
  const refs = useRef([]);
  useEffect(() => {
    let raf;
    const mv = (e) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        refs.current.forEach((el) => {
          if (!el) return;
          const r = el.getBoundingClientRect();
          const d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
          const f = Math.max(0, 1 - d / 280);
          el.style.transform = `translateY(${(-f * f * 30).toFixed(1)}px) scaleY(${(1 + f * 0.1).toFixed(3)})`;
          el.style.fontVariationSettings = `"wght" ${Math.round(500 + f * 300)}`;
          el.style.color = f > 0.5 ? "var(--acc)" : "";
          el.style.webkitTextStrokeColor = f > 0.5 ? "var(--acc)" : "";
        });
      });
    };
    window.addEventListener("pointermove", mv);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", mv);
    };
  }, []);
  return (
    <div className={"prox " + className} aria-hidden="true">
      {[...text].map((c, i) => (
        <span key={i} ref={(el) => (refs.current[i] = el)}>{c}</span>
      ))}
    </div>
  );
}

/* ---------- subtle 3D tilt toward the cursor ---------- */
export function Tilt({ children, max = 7 }) {
  const ref = useRef(null);
  const rx = useSpring(0, { stiffness: 200, damping: 20 });
  const ry = useSpring(0, { stiffness: 200, damping: 20 });
  const move = (e) => {
    const r = ref.current.getBoundingClientRect();
    ry.set(((e.clientX - r.left) / r.width - 0.5) * max);
    rx.set(-((e.clientY - r.top) / r.height - 0.5) * max);
  };
  const leave = () => {
    rx.set(0);
    ry.set(0);
  };
  return (
    <motion.div ref={ref} className="tilt" style={{ rotateX: rx, rotateY: ry, transformPerspective: 900 }} onPointerMove={move} onPointerLeave={leave}>
      {children}
    </motion.div>
  );
}
