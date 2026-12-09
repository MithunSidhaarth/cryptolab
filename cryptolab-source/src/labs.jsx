import React, { useEffect, useRef, useState } from "react";
import { enc, hex, rnd } from "./crypto.js";
import { Btn, Spot, Reveal, SplitTitle, burstEl } from "./ui.jsx";

const printable = (u8) => Array.from(u8, (b) => (b >= 32 && b < 127 ? String.fromCharCode(b) : "·")).join("");
const h2 = (b) => b.toString(16).padStart(2, "0");
const SHOW = 12;

/* AES-GCM encrypts with a counter mode keystream: ciphertext = plaintext XOR keystream.
   The keystream depends only on (key, nonce). Same key plus same nonce means the same keystream. */
export function NonceSection({ track }) {
  const [p1, setP1] = useState("Transfer 5000 to acct 4417");
  const [p2, setP2] = useState("The vault PIN is 8841, ok");
  const [reuse, setReuse] = useState(true);
  const key = useRef(null);
  const [d, setD] = useState(null);

  useEffect(() => {
    let live = true;
    (async () => {
      if (!key.current) key.current = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt"]);
      const t0 = performance.now();
      const fixed = new Uint8Array(12);
      const iv1 = reuse ? fixed : rnd(12);
      const iv2 = reuse ? fixed : rnd(12);
      const a = enc.encode(p1);
      const b = enc.encode(p2);
      const c1 = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv1 }, key.current, a));
      const c2 = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv2 }, key.current, b));
      const n = Math.min(a.length, b.length);
      const body1 = c1.slice(0, a.length); // drop the 16 byte tag
      const body2 = c2.slice(0, b.length);
      const cx = new Uint8Array(n);
      const px = new Uint8Array(n);
      const rec = new Uint8Array(n);
      for (let i = 0; i < n; i++) {
        cx[i] = body1[i] ^ body2[i];
        px[i] = a[i] ^ b[i];
        rec[i] = cx[i] ^ a[i];
      }
      if (live) {
        setD({ a, b, body1, body2, cx, px, rec, n, iv1, iv2 });
        track("AES-GCM x2", performance.now() - t0, reuse ? "bad" : "good", reuse ? "same nonce" : "fresh nonce");
      }
    })();
    return () => { live = false; };
  }, [p1, p2, reuse]);

  const row = (label, bytes, cls = "") => (
    <tr className={cls}>
      <th scope="row">{label}</th>
      {Array.from({ length: SHOW }, (_, i) => <td key={i}>{i < (d ? d.n : 0) ? h2(bytes[i]) : ""}</td>)}
    </tr>
  );
  const cancels = d && d.cx.every((v, i) => v === d.px[i]);
  const got = d ? printable(d.rec) : "";
  const leaked = d && got === printable(d.b.slice(0, d.n));

  return (
    <section id="nonce" className="sec">
      <div className="sechead">
        <Reveal className="secnum">05</Reveal>
        <div>
          <SplitTitle text="One nonce, _once._" className="h2" />
          <Reveal delay={0.15}>
            <p className="sub">AES-GCM needs a fresh nonce for every message. Reuse one and the encryption cancels itself out. Flip the switch and watch a secret leak.</p>
            <div className="tags"><span>2.1 AEAD: AES-256-GCM</span><span>2.2 nonce reuse is fatal</span><span>2.10 CSPRNG</span></div>
          </Reveal>
        </div>
      </div>

      <div className="grid2">
        <Spot className="card">
          <div className="avhead">
            <div>
              <h3>Step 1. Encrypt two messages</h3>
              <p className="cap">Same AES-256 key for both. Only the nonce changes.</p>
            </div>
            <Btn variant={reuse ? "warn" : "ghost"} onClick={(e) => { setReuse((r) => !r); burstEl(e.currentTarget, 18, reuse ? ["#19C3A6", "#6FA8FF"] : ["#FF5B1F"]); }} cursor="FLIP">{reuse ? "Nonce: SAME" : "Nonce: random"}</Btn>
          </div>
          <label htmlFor="n-1">Message 1 (the attacker already knows this one)</label>
          <input id="n-1" type="text" value={p1} onChange={(e) => setP1(e.target.value)} />
          <label htmlFor="n-2">Message 2 (the secret)</label>
          <input id="n-2" type="text" value={p2} onChange={(e) => setP2(e.target.value)} />
          {d && (
            <div className="hexlines">
              <div><b>nonce 1</b><code>{hex(d.iv1)}</code></div>
              <div><b>nonce 2</b><code>{hex(d.iv2)}</code></div>
            </div>
          )}
        </Spot>

        <Spot className="card">
          <h3>Step 2. What the attacker gets</h3>
          <p className="cap">Only the two ciphertexts and message 1. No key.</p>
          <div className={"recover " + (leaked ? "bad" : "ok")} aria-live="polite">{got || "..."}</div>
          {d && (leaked
            ? <span className="vd bad">Message 2 recovered without the key</span>
            : <span className="vd">Only noise. Nothing leaked</span>)}
          <p className="cap mt">The first {d ? d.n : 0} characters are shown, which is the length of the shorter message.</p>
        </Spot>
      </div>

      <Spot className="card">
        <h3>Step 3. Why it works, byte by byte</h3>
        <div className="steps">
          <p><b>A.</b> AES-GCM turns key and nonce into a stream of random looking bytes, the keystream K. Encrypting is just <code>ciphertext = message XOR K</code>.</p>
          <p><b>B.</b> K depends only on the key and the nonce. Same nonce, same K for both messages.</p>
          <p><b>C.</b> XOR the two ciphertexts and K cancels: <code>c1 XOR c2 = m1 XOR m2</code>. The key is gone from the equation.</p>
          <p><b>D.</b> The attacker knows m1, so <code>m2 = (c1 XOR c2) XOR m1</code>.</p>
        </div>
        <div className="tablewrap">
          <table className="bytes">
            <caption>First {Math.min(SHOW, d ? d.n : SHOW)} bytes in hex</caption>
            <tbody>
              {d && row("m1 (known)", d.a)}
              {d && row("m2 (secret)", d.b)}
              {d && row("c1", d.body1)}
              {d && row("c2", d.body2)}
              {d && row("c1 XOR c2", d.cx, "hl")}
              {d && row("m1 XOR m2", d.px, "hl")}
              {d && row("recovered m2", d.rec, "rec")}
            </tbody>
          </table>
        </div>
        {d && (
          <p className="cap">
            {cancels
              ? "The two highlighted rows are identical. That is step C happening on real data, so the attacker can compute m1 XOR m2 from the ciphertexts alone."
              : "The two highlighted rows differ. Different nonces gave different keystreams, so the XOR no longer cancels and tells the attacker nothing."}
          </p>
        )}
      </Spot>

      <Spot className="card talk">
        <h3>Say it in one minute</h3>
        <ul>
          <li>AES-GCM is a stream cipher inside: it makes a keystream from the key and a nonce, then XORs it with the message.</li>
          <li>The nonce is not secret but it must be unique for every message under one key.</li>
          <li>If it repeats, XORing two ciphertexts removes the keystream and leaves message XOR message. With one known message you read the other.</li>
          <li>It also breaks authentication: repeated nonces let an attacker recover the GCM hash key and forge messages. That part is explained here, not demoed.</li>
          <li>The fix is one line: <code>crypto.getRandomValues(new Uint8Array(12))</code> for every encryption, which is exactly what sections 02 and 04 do. Random 96 bit nonces are safe up to about 2<sup>32</sup> messages per key, then rotate the key.</li>
        </ul>
      </Spot>
    </section>
  );
}
