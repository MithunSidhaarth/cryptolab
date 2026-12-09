import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence, useScroll, useSpring } from "framer-motion";
import {
  enc, dec, hex, b64, rnd, ALGS, ITER, deriveKey, bitDiff, shortStr,
} from "./crypto.js";
import {
  ToastProvider, useToast, Cursor, Btn, Scramble, useScramble, Marquee, Spot, Count, Reveal, SplitTitle,
  HashPrint, BitGrid, Pipeline, ByteMatrix, Strength, Stamp, SigBars, Sparkbars, Copy, ThemeToggle,
  Palette, Preloader, ParticleField, FollowPreview, Proximity, Tilt, Splash, LiquidWipe, Wrinkle, SpinBadge, wipeTo, burstEl, pickRiso,
} from "./ui.jsx";
import { NonceSection } from "./labs.jsx";

const Tele = createContext({ track: () => {}, setKeyStatus: () => {} });
const useTele = () => useContext(Tele);

const SECTIONS = [
  { id: "hash", n: "01", t: "Hashing", d: "Fingerprints and the avalanche effect" },
  { id: "encrypt", n: "02", t: "Encryption", d: "Password based AES-256-GCM" },
  { id: "sign", n: "03", t: "Signatures", d: "ECDSA P-256 sign and verify" },
  { id: "vault", n: "04", t: "Vault", d: "Encrypt fields in a records table" },
  { id: "nonce", n: "05", t: "Nonce", d: "Reuse a nonce and leak a secret" },
];
const go = (id) => {
  const el = document.getElementById(id);
  if (el) wipeTo(() => el.scrollIntoView({ behavior: "instant", block: "start" }));
};

function SecHead({ n, title, sub }) {
  return (
    <div className="sechead">
      <Reveal className="secnum">{n}</Reveal>
      <div>
        <SplitTitle text={title} className="h2" />
        <Reveal delay={0.15}>
          <p className="sub">{sub}</p>
        </Reveal>
      </div>
    </div>
  );
}

/* =========================== 01 HASH =========================== */
function HashSection() {
  const { track } = useTele();
  const toast = useToast();
  const [text, setText] = useState("Hello, WebCrypto!");
  const [file, setFile] = useState(null);
  const [digs, setDigs] = useState({});
  const [over, setOver] = useState(false);
  const timer = useRef(null);
  const bytes = useMemo(() => (file ? file.bytes : enc.encode(text)), [file, text]);

  useEffect(() => {
    let live = true;
    (async () => {
      const t0 = performance.now();
      const out = {};
      for (const a of ALGS) out[a] = new Uint8Array(await crypto.subtle.digest(a, bytes));
      if (!live) return;
      setDigs(out);
      const ms = performance.now() - t0;
      clearTimeout(timer.current);
      timer.current = setTimeout(() => track("Hash " + (file ? "file" : "text"), ms, "good", bytes.length + " bytes"), 600);
    })();
    return () => {
      live = false;
    };
  }, [bytes]);

  const readFile = async (f) => {
    if (!f) return;
    if (f.size > 25e6) {
      toast("File too large for this demo (25 MB max)", "warn");
      return;
    }
    setFile({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) });
  };

  return (
    <section id="hash" className="sec">
      <SecHead n="01" title="Hash it. _Fingerprint_ anything." sub="One way functions turn any input into a fixed size fingerprint. Same input, same digest. Change one character and it all changes." />
      <div className="grid2">
        <Spot className="card">
          <label htmlFor="h-in">Input text</label>
          <textarea id="h-in" rows={4} value={text} onChange={(e) => { setFile(null); setText(e.target.value); }} />
          <div
            className={"drop" + (over ? " over" : "")}
            data-cursor="DROP"
            onDragOver={(e) => { e.preventDefault(); setOver(true); }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); readFile(e.dataTransfer.files[0]); }}
          >
            <span>Drop a file here to hash it, or</span>
            <label className="filebtn" htmlFor="h-file">choose one</label>
            <input id="h-file" type="file" onChange={(e) => readFile(e.target.files[0])} />
          </div>
          {file && (
            <div className="chip">
              {file.name} · {file.bytes.length} bytes
              <button type="button" onClick={() => setFile(null)}>clear</button>
            </div>
          )}
        </Spot>
        <Tilt>
          <Spot className="card printcard">
            <HashPrint bytes={digs["SHA-256"]} />
            <p className="cap">SHA-256 as 64 cells. Each cell is one hex digit, brighter means higher.</p>
          </Spot>
        </Tilt>
      </div>
      <div className="digests">
        {ALGS.map((a) => (
          <Spot key={a} className="dig">
            <b>{a}</b>
            <Copy value={digs[a] ? hex(digs[a]) : ""} className="hexv">{digs[a] ? hex(digs[a]) : "..."}</Copy>
            <small>{digs[a] ? digs[a].length * 8 : 0} bit</small>
          </Spot>
        ))}
      </div>
      <Avalanche />
    </section>
  );
}

function Avalanche() {
  const [a, setA] = useState("Pay Aarav 1000 rupees");
  const [b, setB] = useState("Pay Aarav 1001 rupees");
  const [res, setRes] = useState({ bits: new Uint8Array(256), count: 0, ha: "", hb: "" });
  useEffect(() => {
    let live = true;
    (async () => {
      const x = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(a)));
      const y = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(b)));
      if (!live) return;
      const { bits, count } = bitDiff(x, y);
      setRes({ bits, count, ha: hex(x), hb: hex(y) });
    })();
    return () => {
      live = false;
    };
  }, [a, b]);
  const nudge = () => setB((s) => (s.length ? s.slice(0, -1) + String.fromCharCode(s.charCodeAt(s.length - 1) + 1) : "a"));
  return (
    <Spot className="card av">
      <div className="avhead">
        <div>
          <h3>Avalanche effect</h3>
          <p className="cap">Two inputs, one character apart. Lit cells are SHA-256 bits that flipped.</p>
        </div>
        <div className="avnum">
          <strong><Count value={res.count} /></strong>
          <span>of 256 bits</span>
          <em><Count value={res.count / 2.56} decimals={1} suffix="%" /></em>
        </div>
      </div>
      <div className="grid2 tight">
        <div>
          <label htmlFor="av-a">Message A</label>
          <input id="av-a" type="text" value={a} onChange={(e) => setA(e.target.value)} />
        </div>
        <div>
          <label htmlFor="av-b">Message B</label>
          <input id="av-b" type="text" value={b} onChange={(e) => setB(e.target.value)} />
        </div>
      </div>
      <div className="row-actions"><Btn variant="ghost" onClick={nudge} cursor="NUDGE">Nudge last character of B</Btn></div>
      <BitGrid bits={res.bits} />
      <div className="hexpair"><code>A {res.ha}</code><code>B {res.hb}</code></div>
    </Spot>
  );
}

/* =========================== 02 ENCRYPT =========================== */
const STEPS = [
  { k: "pw", t: "Password", d: "your secret" },
  { k: "kdf", t: "PBKDF2", d: "150k rounds" },
  { k: "key", t: "AES key", d: "256 bit" },
  { k: "gcm", t: "AES-GCM", d: "encrypt and tag" },
  { k: "pkg", t: "Package", d: "salt, iv, data" },
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function EncryptSection() {
  const { track } = useTele();
  const [pt, setPt] = useState("Bought 75 lots of NIFTY 24500 CE at 112.5");
  const [pw, setPw] = useState("correct horse battery");
  const [pw2, setPw2] = useState("correct horse battery");
  const [stage, setStage] = useState(-1);
  const [times, setTimes] = useState([]);
  const [pkg, setPkg] = useState(null);
  const [res, setRes] = useState({ state: "idle", text: "", n: 0 });
  const [busy, setBusy] = useState(false);
  const cache = useRef({ id: "", key: null });

  const getKey = async (pass, salt) => {
    const id = pass + "|" + b64(salt);
    if (cache.current.id === id) return cache.current.key;
    const key = await deriveKey(pass, salt);
    cache.current = { id, key };
    return key;
  };

  const encrypt = async (e) => {
    const origin = e && e.currentTarget;
    if (!pw || busy) return;
    setBusy(true);
    setRes({ state: "idle", text: "", n: 0 });
    setPkg(null);
    setTimes([]);
    const salt = rnd(16);
    const iv = rnd(12);
    setStage(0);
    await sleep(260);
    setStage(1);
    const t1 = performance.now();
    const key = await deriveKey(pw, salt);
    const d1 = performance.now() - t1;
    cache.current = { id: pw + "|" + b64(salt), key };
    setTimes([null, d1]);
    setStage(2);
    await sleep(260);
    setStage(3);
    const t2 = performance.now();
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(pt)));
    const d2 = performance.now() - t2;
    setTimes([null, d1, null, d2]);
    await sleep(260);
    setStage(4);
    await sleep(260);
    setStage(5);
    setPkg({ salt, iv, ct, orig: ct.slice() });
    setBusy(false);
    burstEl(origin, 36);
    track("AES-GCM encrypt", d1 + d2, "good", "PBKDF2 " + d1.toFixed(0) + " ms");
  };

  const decrypt = async (p = pkg, pass = pw2) => {
    if (!p) return;
    const t0 = performance.now();
    try {
      const key = await getKey(pass, p.salt);
      const out = await crypto.subtle.decrypt({ name: "AES-GCM", iv: p.iv }, key, p.ct);
      setRes({ state: "ok", text: dec.decode(out), n: Date.now() });
      track("AES-GCM decrypt", performance.now() - t0, "good", "tag verified");
    } catch (e) {
      setRes({ state: "fail", text: "", n: Date.now() });
      track("AES-GCM decrypt", performance.now() - t0, "bad", "tag mismatch");
    }
  };
  const flip = (i, e) => {
    if (!pkg) return;
    if (e) burstEl(e.currentTarget, 12, ["#FF5B1F"]);
    const ct = pkg.ct.slice();
    ct[i] ^= 1;
    const np = { ...pkg, ct };
    setPkg(np);
    decrypt(np);
  };
  const reset = () => {
    const np = { ...pkg, ct: pkg.orig.slice() };
    setPkg(np);
    decrypt(np);
  };
  const tampered = pkg ? pkg.ct.reduce((n, b, i) => n + (b !== pkg.orig[i] ? 1 : 0), 0) : 0;
  const pkgJson = pkg ? JSON.stringify({ v: 1, alg: "AES-256-GCM", kdf: "PBKDF2-SHA256", iter: ITER, salt: b64(pkg.salt), iv: b64(pkg.iv), ct: b64(pkg.ct) }) : "";
  const shown = res.state === "ok" ? res.text : res.state === "fail" ? "AUTHENTICATION FAILED" : "Awaiting decryption";

  return (
    <section id="encrypt" className="sec">
      <SecHead n="02" title="Lock it. _Break_ it. Watch it fail." sub="PBKDF2 stretches your password into a key. AES-GCM encrypts and adds an authentication tag, so even a one bit change is caught." />
      <Spot className="card">
        <div className="grid2">
          <div>
            <label htmlFor="e-pt">Plaintext</label>
            <textarea id="e-pt" rows={3} value={pt} onChange={(e) => setPt(e.target.value)} />
          </div>
          <div>
            <label htmlFor="e-pw">Password</label>
            <input id="e-pw" type="password" value={pw} onChange={(e) => setPw(e.target.value)} />
            <Strength pw={pw} />
          </div>
        </div>
        <div className="row-actions"><Btn onClick={encrypt} disabled={busy || !pw} cursor="RUN">{busy ? "Encrypting" : "Encrypt"}</Btn></div>
        <Pipeline steps={STEPS} stage={stage} times={times} />
      </Spot>

      <AnimatePresence>
        {pkg && (
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.6, ease: [0.2, 0.8, 0.1, 1] }}>
            <Spot className="card">
              <div className="avhead">
                <div>
                  <h3>Ciphertext bytes</h3>
                  <p className="cap">Click any byte to flip one bit, as an attacker would. The last 16 bytes (tinted) are the authentication tag.</p>
                </div>
                <div className="row-actions inline">
                  <Btn variant="ghost" onClick={reset} disabled={!tampered} cursor="UNDO">Restore</Btn>
                  <Copy value={pkgJson} className="pill">Copy package JSON</Copy>
                </div>
              </div>
              <ByteMatrix bytes={pkg.ct} orig={pkg.orig} onFlip={flip} />
              <div className="meta"><span>salt {shortStr(hex(pkg.salt), 6)}</span><span>iv {hex(pkg.iv)}</span><span>{tampered} byte{tampered === 1 ? "" : "s"} tampered</span></div>
            </Spot>
            <Spot className="card">
              <div className="grid2">
                <div>
                  <label htmlFor="e-pw2">Password to decrypt with</label>
                  <input id="e-pw2" type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
                  <div className="row-actions"><Btn onClick={() => decrypt()} cursor="RUN">Decrypt</Btn></div>
                </div>
                <div>
                  <label>Result</label>
                  <div key={res.n} className={"result " + res.state + (res.state === "fail" ? " shake" : "")}>
                    <Scramble text={shown} duration={650} />
                  </div>
                </div>
              </div>
            </Spot>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

/* =========================== 03 SIGN =========================== */
function SignSection() {
  const { track, setKeyStatus } = useTele();
  const [keys, setKeys] = useState(null);
  const [jwk, setJwk] = useState(null);
  const [fp, setFp] = useState("");
  const [msg, setMsg] = useState("Transfer approved by KC Tejaswi");
  const [sig, setSig] = useState(null);
  const [state, setState] = useState("none");
  const prev = useRef("none");

  const gen = useCallback(async () => {
    const t = performance.now();
    const k = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    track("ECDSA keygen", performance.now() - t, "good", "P-256");
    const j = await crypto.subtle.exportKey("jwk", k.publicKey);
    const h = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(j.x + j.y)));
    setKeys(k);
    setJwk(j);
    setFp(hex(h).slice(0, 16));
    setSig(null);
    setKeyStatus("P-256 ready");
  }, []);
  useEffect(() => {
    gen();
    const h = () => { go("sign"); gen(); };
    window.addEventListener("cl:genkeys", h);
    return () => window.removeEventListener("cl:genkeys", h);
  }, []);

  const sign = async () => {
    if (!keys) return;
    const t = performance.now();
    const s = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, keys.privateKey, enc.encode(msg)));
    track("ECDSA sign", performance.now() - t, "good", "64 byte signature");
    setSig(s);
  };

  useEffect(() => {
    let live = true;
    if (!sig || !keys) {
      setState("none");
      prev.current = "none";
      return;
    }
    (async () => {
      const t = performance.now();
      const ok = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, keys.publicKey, sig, enc.encode(msg));
      if (!live) return;
      const s = ok ? "valid" : "invalid";
      setState(s);
      if (prev.current !== s) {
        track("ECDSA verify", performance.now() - t, ok ? "good" : "bad", ok ? "valid" : "INVALID");
        setTimeout(() => burstEl(document.querySelector(".stamp"), ok ? 34 : 22, ok ? ["#19C3A6", "#FFC72C", "#6FA8FF"] : ["#FF5B1F", "#E5421E"]), 220);
      }
      prev.current = s;
    })();
    return () => {
      live = false;
    };
  }, [sig, msg, keys]);

  return (
    <section id="sign" className="sec">
      <SecHead n="03" title="Sign it. _Prove_ it is yours." sub="The private key signs. Anyone with the public key can verify. Edit the message after signing and verification flips live." />
      <div className="grid2">
        <Spot className="card">
          <div className="avhead">
            <div>
              <h3>Key pair</h3>
              <p className="cap">ECDSA on curve P-256, generated in your browser just now.</p>
            </div>
            <Btn variant="ghost" onClick={gen} cursor="NEW">New keys</Btn>
          </div>
          <div className="kv"><b>fingerprint</b><code>{fp || "..."}</code></div>
          <div className="kv"><b>public x</b><code>{jwk ? shortStr(jwk.x, 14) : "..."}</code></div>
          <div className="kv"><b>public y</b><code>{jwk ? shortStr(jwk.y, 14) : "..."}</code></div>
          <label htmlFor="s-msg">Message</label>
          <textarea id="s-msg" rows={3} value={msg} onChange={(e) => setMsg(e.target.value)} />
          <div className="row-actions">
            <Btn onClick={sign} disabled={!keys} cursor="SIGN">Sign</Btn>
            <Btn variant="warn" onClick={() => sig && setSig(rnd(64))} disabled={!sig} cursor="FORGE">Forge signature</Btn>
          </div>
        </Spot>
        <Tilt>
          <Spot className="card sigcard">
            <Stamp state={state} />
            <SigBars sig={sig} />
            <p className="cap">Signature as 64 bars, one per byte. {sig ? "Copy it below." : "Press Sign to create one."}</p>
            {sig && <Copy value={b64(sig)} className="hexv">{shortStr(b64(sig), 22)}</Copy>}
          </Spot>
        </Tilt>
      </div>
    </section>
  );
}

/* =========================== 04 VAULT =========================== */
const RECORDS = [
  { id: "TXN-1042", name: "Aarav Mehta", instr: "NIFTY 24500 CE", qty: 75, acct: "4417 2210 9981" },
  { id: "TXN-1043", name: "Diya Rao", instr: "BANKNIFTY 52000 PE", qty: 30, acct: "5521 8830 1176" },
  { id: "TXN-1044", name: "Kabir Shah", instr: "NIFTY FUT DEC", qty: 150, acct: "3098 7745 2203" },
  { id: "TXN-1045", name: "Meera Iyer", instr: "FINNIFTY 23800 CE", qty: 60, acct: "6612 4098 5531" },
  { id: "TXN-1046", name: "Rohan Nair", instr: "BANKNIFTY FUT DEC", qty: 30, acct: "7720 1156 9042" },
];
function VaultSection() {
  const { track } = useTele();
  const [pass, setPass] = useState("vault-demo-2026");
  const [rows, setRows] = useState(RECORDS);
  const [v, setV] = useState({ locked: false, salt: null, cipher: [] });
  const [msg, setMsg] = useState({ ok: true, t: "Records are in plain text." });
  const [shake, setShake] = useState(0);

  const lock = useCallback(async (e) => {
    const origin = e && e.currentTarget;
    if (v.locked || !pass) return;
    const salt = rnd(16);
    const t = performance.now();
    const key = await deriveKey(pass, salt);
    const cipher = [];
    for (const r of rows) {
      const iv = rnd(12);
      const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(r.acct));
      cipher.push({ iv: b64(iv), ct: b64(ct) });
    }
    track("Vault lock", performance.now() - t, "good", rows.length + " fields");
    setV({ locked: true, salt, cipher });
    burstEl(origin, 30);
    setMsg({ ok: true, t: rows.length + " account fields encrypted, each with its own random IV." });
  }, [v, pass, rows]);

  const unlock = useCallback(async (e) => {
    const origin = e && e.currentTarget;
    if (!v.locked) return;
    const t = performance.now();
    try {
      const key = await deriveKey(pass, v.salt);
      const plain = [];
      for (const c of v.cipher) {
        const out = await crypto.subtle.decrypt({ name: "AES-GCM", iv: Uint8Array.from(atob(c.iv), (x) => x.charCodeAt(0)) }, key, Uint8Array.from(atob(c.ct), (x) => x.charCodeAt(0)));
        plain.push(dec.decode(out));
      }
      setRows((rs) => rs.map((r, i) => ({ ...r, acct: plain[i] })));
      setV({ locked: false, salt: null, cipher: [] });
      track("Vault unlock", performance.now() - t, "good", rows.length + " fields");
      setMsg({ ok: true, t: "Unlocked. Every field passed its authentication check." });
      burstEl(origin, 36, ["#19C3A6", "#FFC72C", "#6FA8FF"]);
    } catch (e) {
      track("Vault unlock", performance.now() - t, "bad", "wrong passphrase");
      setMsg({ ok: false, t: "Wrong passphrase. Authentication failed, nothing was decrypted." });
      setShake((n) => n + 1);
      burstEl(origin, 22, ["#FF5B1F", "#E5421E"]);
    }
  }, [v, pass, rows]);

  useEffect(() => {
    const h = () => { go("vault"); lock(); };
    window.addEventListener("cl:lock", h);
    return () => window.removeEventListener("cl:lock", h);
  }, [lock]);

  return (
    <section id="vault" className="sec">
      <SecHead n="04" title="Vault it. _Records_ that guard themselves." sub="Sample trade records with fake account numbers. Lock them with a passphrase, then try the wrong one." />
      <Spot className="card">
        <div className="grid2 tight">
          <div>
            <label htmlFor="v-pass">Passphrase</label>
            <input id="v-pass" type="password" value={pass} onChange={(e) => setPass(e.target.value)} />
            <Strength pw={pass} />
          </div>
          <div className="row-actions vend">
            <Btn onClick={lock} disabled={v.locked || !pass} cursor="LOCK">Lock accounts</Btn>
            <Btn variant="ghost" onClick={unlock} disabled={!v.locked} cursor="OPEN">Unlock</Btn>
          </div>
        </div>
        <div key={shake} className={"vmsg " + (msg.ok ? "ok" : "bad") + (shake && !msg.ok ? " shake" : "")}>{msg.t}</div>
        <div className="vtable" role="table">
          <div className="vrow vh" role="row"><span>ID</span><span>Client</span><span>Instrument</span><span>Qty</span><span>Account</span></div>
          {rows.map((r, i) => (
            <motion.div key={r.id} className="vrow" role="row" initial={{ opacity: 0, x: -20 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.06, duration: 0.5 }}>
              <span>{r.id}</span>
              <span>{r.name}</span>
              <span>{r.instr}</span>
              <span>{r.qty}</span>
              <span className={"acct " + (v.locked ? "lk" : "un")}>
                <Scramble text={v.locked ? shortStr(v.cipher[i].ct, 8) : r.acct} duration={900} />
              </span>
            </motion.div>
          ))}
        </div>
      </Spot>
    </section>
  );
}

/* =========================== rail / hero / shell =========================== */
function Labs() {
  const { track } = useTele();
  return <NonceSection track={track} />;
}

function Rail({ stats, log, times, active }) {
  return (
    <aside className="rail">
      <Spot className="card railcard">
        <div className="railhead"><i className="pulse" /> Live telemetry</div>
        <div className="kpis">
          <div><small>Operations</small><strong><Count value={stats.ops} /></strong></div>
          <div><small>Average</small><strong><Count value={stats.ops ? stats.total / stats.ops : 0} decimals={1} suffix=" ms" /></strong></div>
        </div>
        <div className="kline"><small>Last</small><span>{stats.last}</span></div>
        <div className="kline"><small>Signing key</small><span>{stats.key}</span></div>
        <small className="lab">Timing per operation</small>
        <Sparkbars times={times} />
      </Spot>
      <Spot className="card railcard">
        <div className="railhead">Activity</div>
        <ul className="log">
          <AnimatePresence initial={false}>
            {log.map((l) => (
              <motion.li key={l.id} layout initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className={l.kind}>
                <time>{l.t.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</time>
                <b>{l.label}</b>
                <span>{l.ms.toFixed(1)} ms{l.note ? " · " + l.note : ""}</span>
              </motion.li>
            ))}
          </AnimatePresence>
          {!log.length && <li className="empty">Waiting for the first operation</li>}
        </ul>
      </Spot>
      <nav className="mini" aria-label="Sections">
        {SECTIONS.map((s) => (
          <button key={s.id} type="button" className={active === s.id ? "on" : ""} onClick={() => go(s.id)} data-cursor="GO">
            <b>{s.n}</b> {s.t}
          </button>
        ))}
      </nav>
    </aside>
  );
}

const PREVIEWS = {
  hash: () => (
    <div className="pv pv-grid">
      {Array.from({ length: 48 }, (_, i) => <i key={i} style={{ opacity: 0.15 + ((i * 37) % 11) / 13 }} />)}
    </div>
  ),
  encrypt: () => (
    <div className="pv pv-bytes">
      {["a4", "09", "f3", "7c", "5e", "d1", "82", "3b", "c0", "6a", "1f", "e7", "4d", "b8", "20", "9c"].map((b, i) => <span key={i}>{b}</span>)}
    </div>
  ),
  sign: () => (
    <div className="pv pv-bars">
      {Array.from({ length: 24 }, (_, i) => <i key={i} style={{ height: 12 + ((i * 53) % 70) + "px" }} />)}
    </div>
  ),
  vault: () => (
    <div className="pv pv-rows">
      {[0, 1, 2, 3, 4].map((i) => <div key={i}><b /><s /></div>)}
    </div>
  ),
};

function EntropyCard() {
  const mk = () => hex(rnd(8)).replace(/(.{4})/g, "$1 ").trim();
  const [rows, setRows] = useState(() => Array.from({ length: 8 }, mk));
  const [frozen, setFrozen] = useState(false);
  const [n, setN] = useState(64);
  useEffect(() => {
    if (frozen || matchMedia("(prefers-reduced-motion:reduce)").matches) return;
    const id = setInterval(() => {
      setRows((r) => [...r.slice(1), mk()]);
      setN((x) => x + 8);
    }, 140);
    return () => clearInterval(id);
  }, [frozen]);
  const toggle = () => setFrozen((f) => !f);
  return (
    <Spot
      className="entropy"
      role="button"
      tabIndex={0}
      aria-pressed={frozen}
      data-cursor={frozen ? "RESUME" : "FREEZE"}
      onClick={toggle}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } }}
    >
      <div className="lab-top"><span>getRandomValues</span><span className={frozen ? "st off" : "st"}>{frozen ? "frozen" : "live"}</span></div>
      <div className="erows">
        {rows.map((r, i) => <code key={i} style={{ opacity: 0.2 + (i / rows.length) * 0.8 }}>{r}</code>)}
      </div>
      <div className="ecount"><strong>{n.toLocaleString("en-US")}</strong><small>random bytes drawn. Click to freeze.</small></div>
    </Spot>
  );
}

function StatTile({ v, label, unit }) {
  const [x, setX] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setX(v), 1500);
    return () => clearTimeout(t);
  }, [v]);
  return (
    <Spot className="stat" data-cursor="">
      <strong><Count value={x} locale /><em>{unit}</em></strong>
      <small>{label}</small>
    </Spot>
  );
}

function HeroLab() {
  const [t, setT] = useState("hello");
  const [d, setD] = useState(new Uint8Array(32));
  const [changed, setChanged] = useState(0);
  const prev = useRef(null);
  useEffect(() => {
    let live = true;
    crypto.subtle.digest("SHA-256", enc.encode(t)).then((b) => {
      if (!live) return;
      const nd = new Uint8Array(b);
      if (prev.current) setChanged(bitDiff(prev.current, nd).count);
      prev.current = nd;
      setD(nd);
    });
    return () => {
      live = false;
    };
  }, [t]);
  const groups = hex(d).match(/.{8}/g) || [];
  return (
    <Tilt max={4}>
      <Spot className="labcard">
        <div className="lab-top"><span>Live SHA-256</span><span>try it</span></div>
        <label className="sr" htmlFor="lab-in" style={{ position: "absolute", left: -9999 }}>Type anything to hash</label>
        <input id="lab-in" className="lab-in" type="text" value={t} onChange={(e) => setT(e.target.value)} placeholder="Type anything" autoComplete="off" spellCheck={false} />
        <div className="lab-hash">
          {groups.map((g, i) => <Scramble key={i} text={g} duration={420} />)}
        </div>
        <div className="lab-foot">
          <HashPrint bytes={d} />
          <div className="lab-stat">
            <strong><Count value={changed} /></strong>
            <small>of 256 bits changed<br />by your last keystroke</small>
          </div>
        </div>
      </Spot>
    </Tilt>
  );
}

function Hero() {
  const [hov, setHov] = useState(null);
  const cur = SECTIONS.find((s) => s.id === hov);
  const Pv = hov ? PREVIEWS[hov] : null;
  return (
    <header className="hero">
      <ParticleField />
      <div className="wrap herowrap">
        <SpinBadge />
        <div className="herotop">
          <div>
            <div className="eyebrow"><i className="pulse" /> window.crypto.subtle · serverless · nothing leaves this tab</div>
            <SplitTitle text="Cryptography," className="display" inView={false} delay={1.1} />
            <SplitTitle text="_without_ a server." className="display" inView={false} delay={1.3} />
          </div>
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.5, duration: 0.9, ease: [0.2, 0.8, 0.1, 1] }}>
            <EntropyCard />
          </motion.div>
        </div>
        <div className="herogrid">
          <div>
            <motion.p className="lede" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.6, duration: 0.8 }}>
              Five live experiments on the WebCrypto API. Press 1 to 5 to jump between them, or Ctrl K for commands.
            </motion.p>
            <motion.div className="index" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.8 }}>
              {SECTIONS.map((s) => (
                <button key={s.id} type="button" className="irow" onClick={() => go(s.id)} onMouseEnter={(e) => { e.currentTarget.style.setProperty("--h", pickRiso()); setHov(s.id); }} onMouseLeave={() => setHov(null)} data-cursor="GO">
                  <span className="in">{s.n}</span>
                  <span className="it">{s.t}</span>
                  <span className="id">{s.d}</span>
                  <span className="ia">→</span>
                </button>
              ))}
            </motion.div>
          </div>
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.7, duration: 0.9, ease: [0.2, 0.8, 0.1, 1] }}>
            <HeroLab />
          </motion.div>
        </div>
        <motion.div className="stats" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2, duration: 0.8 }}>
          <StatTile v={256} unit=" bit" label="AES key size" />
          <StatTile v={150000} unit="" label="PBKDF2 rounds per key" />
          <StatTile v={12} unit=" byte" label="random IV, new every message" />
          <StatTile v={0} unit=" servers" label="everything runs in this tab" />
        </motion.div>
      </div>
      <FollowPreview show={!!hov} label={cur ? cur.n + " " + cur.t : ""}>{Pv && <Pv />}</FollowPreview>
      <Marquee base={-2.2}><span className="mq">SHA-256 ● AES-GCM ● NONCE REUSE ● ECDSA P-256 ● PBKDF2 ● RANDOM IV ● </span></Marquee>
    </header>
  );
}

export default function App() {
  const [ready, setReady] = useState(false);
  const [theme, setTheme] = useState(() => {
    try {
      const s = localStorage.getItem("cl-theme");
      if (s) return s;
    } catch (e) {}
    return "light";
  });
  const [stats, setStats] = useState({ ops: 0, total: 0, last: "none", key: "not generated" });
  const [times, setTimes] = useState([]);
  const [log, setLog] = useState([]);
  const [pal, setPal] = useState(false);
  const [active, setActive] = useState("hash");
  const idRef = useRef(0);
  const { scrollYProgress } = useScroll();
  const prog = useSpring(scrollYProgress, { stiffness: 140, damping: 24 });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem("cl-theme", theme); } catch (e) {}
  }, [theme]);

  const track = useCallback((label, ms, kind, note) => {
    setStats((s) => ({ ...s, ops: s.ops + 1, total: s.total + ms, last: label }));
    setTimes((a) => [...a.slice(-39), ms]);
    setLog((l) => [{ id: ++idRef.current, label, ms, kind, note, t: new Date() }, ...l].slice(0, 24));
  }, []);
  const setKeyStatus = useCallback((key) => setStats((s) => ({ ...s, key })), []);
  const tele = useMemo(() => ({ track, setKeyStatus }), [track, setKeyStatus]);

  useEffect(() => {
    const k = (e) => {
      const tag = e.target && e.target.tagName;
      if (!e.metaKey && !e.ctrlKey && !e.altKey && tag !== "INPUT" && tag !== "TEXTAREA" && "12345".includes(e.key) && e.key.length === 1) {
        go(SECTIONS[Number(e.key) - 1].id);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPal((p) => !p);
      }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && setActive(e.target.id)), { rootMargin: "-40% 0px -50% 0px" });
    SECTIONS.forEach((s) => { const el = document.getElementById(s.id); if (el) io.observe(el); });
    return () => io.disconnect();
  }, [ready]);

  const commands = [
    ...SECTIONS.map((s) => ({ label: "Go to " + s.t, hint: s.n, run: () => go(s.id) })),
    { label: "Toggle light or dark theme", hint: "T", run: () => setTheme((t) => (t === "dark" ? "light" : "dark")) },
    { label: "Generate new signing keys", hint: "K", run: () => window.dispatchEvent(new Event("cl:genkeys")) },
    { label: "Lock the vault", hint: "L", run: () => window.dispatchEvent(new Event("cl:lock")) },
    { label: "Back to top", hint: "0", run: () => wipeTo(() => window.scrollTo({ top: 0, behavior: "instant" })) },
  ];

  return (
    <ToastProvider>
      <Tele.Provider value={tele}>
        <Cursor />
        <Wrinkle />
        <Splash />
        <LiquidWipe />
        <div className="blobs" aria-hidden="true"><i className="blob b1" /><i className="blob b2" /><i className="blob b3" /></div>
        <AnimatePresence>{!ready && <Preloader key="pre" onDone={() => setReady(true)} />}</AnimatePresence>
        <motion.div className="progress" style={{ scaleX: prog }} />
        <div className="topbar">
          <div className="logo" data-cursor="TOP" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>CRYPTOLAB<sup>®</sup></div>
          <nav className="topnav" aria-label="Sections">
            {SECTIONS.map((s) => (
              <button key={s.id} type="button" className={active === s.id ? "on" : ""} onClick={() => go(s.id)}>{s.t}</button>
            ))}
          </nav>
          <div className="topact">
            <button type="button" className="kbd" onClick={() => setPal(true)} data-cursor="OPEN">Commands <kbd>Ctrl K</kbd></button>
            <ThemeToggle theme={theme} setTheme={setTheme} />
          </div>
        </div>
        <Palette open={pal} onClose={() => setPal(false)} commands={commands} />
        <Hero />
        <div className="wrap main">
          <div className="col">
            <HashSection />
            <EncryptSection />
            <SignSection />
            <VaultSection />
            <Labs />
          </div>
          <Rail stats={stats} log={log} times={times} active={active} />
        </div>
        <footer className="foot">
          <div className="wrap">
            <Proximity text="CRYPTOLAB" className="bigword" />
            <p>All operations run locally through window.crypto.subtle. Keys, passwords and files never leave this page. Demo data is fake.</p>
          </div>
        </footer>
      </Tele.Provider>
    </ToastProvider>
  );
}
