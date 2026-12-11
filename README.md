# CryptoLab

A cryptography dashboard that runs in the browser. Hashing, AES-GCM, ECDSA signatures, an encrypted records table and a nonce reuse demo, all on the WebCrypto API. Everything happens in the tab, nothing is sent anywhere.

The built site is `index.html` at the root. It is self contained, so you can open the file directly or drop it on any static host.

## Build

    cd cryptolab-source
    npm install
    node build.mjs

That regenerates `index.html` inside `cryptolab-source`.

## Stack

React 18, esbuild for the bundle, framer-motion for the motion. The fonts are inlined into the build so the page makes no external requests.
