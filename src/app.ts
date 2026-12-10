// Canary app. Everything runs in the browser: reads go to the Elysium RPC,
// writes go through the visitor's wallet. The vault key never leaves this page.
import { createPublicClient, createWalletClient, custom, http, parseAbi, formatUnits, parseUnits, bytesToHex, hexToBytes, type Hex, type Address } from "viem";
import { keygen, sign, sigToHex, withdrawDigest } from "./wots";

declare global { interface Window { BRAND: any; ethereum?: any } }
const B = window.BRAND;
const CHAIN = { id: B.chainId, name: "Elysium", nativeCurrency: { name: "HYPE", symbol: "HYPE", decimals: 18 }, rpcUrls: { default: { http: [B.rpc] } } } as const;
const ZERO = "0x0000000000000000000000000000000000000000" as Address;
const pub = createPublicClient({ chain: CHAIN as any, transport: http(B.rpc, { batch: true }) });

const bunkerAbi = parseAbi([
  "function canaryDead() view returns (bool)", "function armedCount() view returns (uint256)", "function baseline() view returns (uint256)",
  "function arm(bytes32 vaultId, address[] tokens)", "function disarm()", "function bunkerNow(bytes32 vaultId, address[] tokens)",
  "function escapeOf(address user) view returns (bytes32 vaultId, address[] tokens, uint64 armedAt)",
]);
const vaultAbi = parseAbi([
  "function balance(bytes32 vaultId, address token) view returns (uint256)", "function spent(bytes32 vaultId) view returns (bool)",
  "function deposit(bytes32 vaultId) payable", "function depositToken(bytes32 vaultId, address token, uint256 amount)",
  "function withdraw(bytes32 vaultId, address token, address recipient, uint256 amount, bytes32 nextVaultId, bytes24[34] sig)",
]);
const ercAbi = parseAbi([
  "function balanceOf(address) view returns (uint256)", "function allowance(address,address) view returns (uint256)",
  "function approve(address,uint256) returns (bool)", "function symbol() view returns (string)", "function decimals() view returns (uint8)",
]);

const $ = (id: string) => document.getElementById(id) as HTMLElement | null;
const set = (id: string, t: string) => { const e = $(id); if (e) e.textContent = t; };
const show = (id: string, on: boolean) => { const e = $(id); if (e) (e as any).hidden = !on; };
const short = (a: string) => a.slice(0, 6) + "…" + a.slice(-4);
const fmt = (v: bigint, d = 18, p = 4) => { const n = Number(formatUnits(v, d)); return n === 0 ? "0" : n < 0.0001 ? "<0.0001" : n.toLocaleString("en-US", { maximumFractionDigits: p }); };

// ---------------------------------------------------------------- canary (every page)
async function canary() {
  try {
    const [bal, dead, armed, nonce, block] = await Promise.all([
      pub.getBalance({ address: B.canary }), pub.readContract({ address: B.bunker, abi: bunkerAbi, functionName: "canaryDead" }),
      pub.readContract({ address: B.bunker, abi: bunkerAbi, functionName: "armedCount" }), pub.getTransactionCount({ address: B.canary }), pub.getBlockNumber(),
    ]);
    document.documentElement.dataset.canary = dead ? "dead" : "alive";
    for (const e of document.querySelectorAll("[data-canary-state]")) e.textContent = dead ? "The canary has moved" : "The canary is alive";
    for (const e of document.querySelectorAll("[data-canary-sub]")) e.textContent = dead ? "Classical keys are broken. Armed wallets can be evacuated now." : (nonce === 0 ? "Its key was destroyed. It has never sent a transaction." : `${nonce} transactions sent.`);
    for (const e of document.querySelectorAll("[data-canary-bal]")) e.innerHTML = `<img class="hy" src="/img/hype.svg" alt="HYPE">${fmt(bal as bigint, 18, 3)}`;
    for (const e of document.querySelectorAll<HTMLElement>("[data-armed]")) { const n = Number(armed); e.hidden = n === 0; const b = e.querySelector("b"); if (b) b.textContent = String(n); }
    for (const e of document.querySelectorAll("[data-canary-block]")) e.textContent = Number(block).toLocaleString("en-US");
    for (const e of document.querySelectorAll("[data-canary-tx]")) e.textContent = String(nonce);
    last = Date.now();
    dispatchEvent(new CustomEvent("canary", { detail: { bal: Number(formatUnits(bal as bigint, 18)), block: Number(block), dead } }));
  } catch { /* RPC hiccup: keep the last reading */ }
}
let last = 0;
setInterval(() => { for (const e of document.querySelectorAll("[data-canary-ago]")) e.textContent = last ? `checked ${Math.max(1, Math.round((Date.now() - last) / 1000))}s ago` : "reading Elysium…"; }, 1000);
canary(); setInterval(canary, document.querySelector('[data-monitor]') ? 6000 : 15000);

// ---------------------------------------------------------------- quantum exposure check (home)
// An account's public key is on chain as soon as it has signed one transaction: that is what a quantum computer needs.
const balAbi = parseAbi(["function balanceOf(address) view returns (uint256)"]);
const HYI = '<img class="hy" src="/img/hype.svg" alt="HYPE">';
$("chk")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const a = (($("chkAddr") as HTMLInputElement).value || "").trim(), out = $("chkOut")!;
  if (!/^0x[0-9a-fA-F]{40}$/.test(a)) { out.innerHTML = '<p class="res-wait">That is not a wallet address.</p>'; return; }
  out.innerHTML = '<p class="res-wait">Reading Elysium…</p>';
  try {
    const A = a as Address;
    const [nonce, code, bal, usdc, esc] = await Promise.all([
      pub.getTransactionCount({ address: A }), pub.getCode({ address: A }), pub.getBalance({ address: A }),
      pub.readContract({ address: B.usdc, abi: balAbi, functionName: "balanceOf", args: [A] }) as Promise<bigint>,
      pub.readContract({ address: B.bunker, abi: bunkerAbi, functionName: "escapeOf", args: [A] }) as Promise<[Hex, Address[], bigint]>,
    ]);
    if (code && code !== "0x") { out.innerHTML = '<div class="res"><h3>This is a contract, not a wallet.</h3><p>Contracts have no private key to derive. Check the wallet that controls it.</p></div>'; return; }
    const armed = esc[2] > 0n, exposed = nonce > 0;
    const risk = [bal > 0n ? HYI + fmt(bal, 18, 3) : "", usdc > 0n ? fmt(usdc, 6, 2) + " USDC" : ""].filter(Boolean).join(" · ");
    const head = !exposed ? "Not exposed yet." : armed ? "Exposed, and armed." : "Exposed.";
    const why = !exposed ? "This wallet has never sent a transaction on Elysium, so its public key is not on chain. Its first transaction will publish it."
      : `This wallet has signed ${nonce.toLocaleString("en-US")} transaction${nonce === 1 ? "" : "s"} on Elysium. Each one published its public key, and that is all a quantum computer needs to derive the private key.`;
    const share = "https://x.com/intent/post?text=" + encodeURIComponent(exposed ? "My wallet's public key is already on chain. A quantum computer needs nothing else.\n\nCheck yours:\n" + location.host : "My wallet's public key is not on chain yet. Most are.\n\nCheck yours:\n" + location.host);
    out.innerHTML = `<div class="res" data-state="${!exposed ? "safe" : armed ? "armed" : "exposed"}"><h3>${head}</h3><p>${why}</p>
      <dl class="num"><div><dt>Public key</dt><dd>${exposed ? "On chain" : "Not on chain"}</dd></div><div><dt>Transactions signed</dt><dd>${exposed ? nonce.toLocaleString("en-US") : "None"}</dd></div>${risk ? `<div><dt>Held on Elysium</dt><dd>${risk}</dd></div>` : ""}<div><dt>Escape armed</dt><dd>${armed ? "Yes, " + esc[1].length + " token" + (esc[1].length === 1 ? "" : "s") : "No"}</dd></div></dl>
      <div class="row">${armed ? "" : '<a class="btn" href="/app">Arm this wallet →</a>'}<a class="btn ghost" href="${share}" target="_blank" rel="noopener">Share on X</a></div></div>`;
  } catch { out.innerHTML = '<p class="res-wait">Elysium did not answer. Try again.</p>'; }
});

// ---------------------------------------------------------------- keyring
type Rec = { index: number; vaultId: Hex; spent?: boolean };
type Ring = { seed: Hex; next: number; vaults: Rec[] };
const KEY = "bunker:keyring:v1";
const load = (): Ring | null => { try { const s = localStorage.getItem(KEY); return s ? JSON.parse(s) : null; } catch { return null; } };
const save = (k: Ring) => localStorage.setItem(KEY, JSON.stringify(k));
const mint = (k: Ring): Rec => { const index = k.next; const { pkHash } = keygen(hexToBytes(k.seed), index); const r = { index, vaultId: pkHash }; k.vaults.push(r); k.next = index + 1; save(k); return r; };
const active = (k: Ring) => [...k.vaults].reverse().find((v) => !v.spent) || null;

// ---------------------------------------------------------------- app page
if ($("app")) (async () => {
  let acct: Address | null = null; let ring = load();
  const msg = (t: string, bad = false) => { const e = $("msg"); if (e) { e.textContent = t; e.dataset.bad = bad ? "1" : ""; } };
  const wallet = () => createWalletClient({ chain: CHAIN as any, transport: custom(window.ethereum) });
  const tokens = (): Address[] => { const raw = (($("tokens") as HTMLTextAreaElement)?.value || "").split(/[\s,]+/).filter((x) => /^0x[0-9a-fA-F]{40}$/.test(x)); return [...new Set(raw)] as Address[]; };

  async function tx(label: string, f: () => Promise<Hex>) {
    try { msg(label + ": confirm in your wallet…"); const h = await f(); msg(label + ": waiting for Elysium…"); await pub.waitForTransactionReceipt({ hash: h }); msg(label + " done."); const a = $("lasttx") as HTMLAnchorElement | null; if (a) { a.href = `${B.explorer}/tx/${h}`; a.textContent = "View transaction ↗"; a.hidden = false; } await refresh(); canary(); }
    catch (e: any) { msg((e?.shortMessage || e?.message || "Transaction failed").slice(0, 160), true); }
  }

  async function connect() {
    if (!window.ethereum) return msg("No wallet found. Open this page in a wallet browser (MetaMask, Rabby).", true);
    try {
      const [a] = await window.ethereum.request({ method: "eth_requestAccounts" }); acct = a;
      const hex = "0x" + B.chainId.toString(16);
      try { await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: hex }] }); }
      catch { await window.ethereum.request({ method: "wallet_addEthereumChain", params: [{ chainId: hex, chainName: "Elysium", nativeCurrency: CHAIN.nativeCurrency, rpcUrls: [B.rpc], blockExplorerUrls: [B.explorer] }] }); }
      msg(""); await refresh();
    } catch (e: any) { msg((e?.message || "Connection refused").slice(0, 140), true); }
  }

  // Guided setup: which step the visitor is on, read from real state (key in this browser, wallet, armed on chain).
  const GUIDE = ["Start here: create your vault key. One click, and the backup file downloads.", "Key ready. Connect the wallet you want to protect.", "Last step: pick the tokens to protect and press Arm.", "You are protected. If the canary moves, your armed tokens escape to your vault."];
  function stage(armed: boolean) {
    const v = ring ? active(ring) : null, n = !v ? 0 : !acct ? 1 : !armed ? 2 : 3;
    document.querySelectorAll<HTMLElement>("[data-step]").forEach((e, i) => { e.dataset.state = i < n || n === 3 ? "done" : i === n ? "now" : "todo"; });
    set("guide", GUIDE[n]); document.documentElement.dataset.stage = String(n);
  }
  // Watchlist: any Elysium wallet, kept in this browser, with its armed state read from the contract.
  const WL = "canary:watch:v1";
  const wl = (): string[] => { try { return JSON.parse(localStorage.getItem(WL) || "[]"); } catch { return []; } };
  async function watch() {
    const el = $("watch"); if (!el) return;
    const mine = acct ? acct.toLowerCase() : "", list = [...new Set([...(acct ? [acct as string] : []), ...wl()].map((x) => x.toLowerCase()))];
    if (!list.length) { el.innerHTML = '<li class="empty">Add any Elysium wallet to see if it is armed.</li>'; return; }
    const rows = await Promise.all(list.map(async (a) => { try { const [, toks, at] = await pub.readContract({ address: B.bunker, abi: bunkerAbi, functionName: "escapeOf", args: [a as Address] }) as [Hex, Address[], bigint]; return { a, armed: at > 0n, n: toks.length }; } catch { return { a, armed: false, n: 0 }; } }));
    el.innerHTML = rows.map((r) => `<li><a href="${B.explorer}/address/${r.a}" target="_blank" rel="noopener">${short(r.a)}${r.a === mine ? " · you" : ""}</a><b class="${r.armed ? "ok" : ""}">${r.armed ? `Armed · ${r.n}` : "Not armed"}</b>${r.a === mine ? "" : `<button type="button" data-rm="${r.a}" aria-label="Remove">×</button>`}</li>`).join("");
  }
  $("watchAdd")?.addEventListener("submit", (e) => { e.preventDefault(); const i = $("watchAddr") as HTMLInputElement, a = (i.value || "").trim().toLowerCase();
    if (!/^0x[0-9a-f]{40}$/.test(a)) { msg("That is not a wallet address.", true); return; } localStorage.setItem(WL, JSON.stringify([...new Set([...wl(), a])].slice(-12))); i.value = ""; msg(""); watch(); });
  $("watch")?.addEventListener("click", (e) => { const a = (e.target as HTMLElement).dataset?.rm; if (!a) return; localStorage.setItem(WL, JSON.stringify(wl().filter((x) => x !== a))); watch(); });

  async function refresh() {
    watch();
    ring = load(); const v = ring ? active(ring) : null;
    show("step-key", !v); show("step-vault", !!v); stage(false);
    set("connect", acct ? short(acct) : "Connect wallet");
    if (!v) return;
    set("vaultId", short(v.vaultId)); ($("vaultId") as HTMLElement).title = v.vaultId;
    const toks = [B.usdc as Address, ...tokens().filter((t) => t.toLowerCase() !== B.usdc.toLowerCase())];
    const hype = await pub.readContract({ address: B.vault, abi: vaultAbi, functionName: "balance", args: [v.vaultId, ZERO] }) as bigint;
    const rows: string[] = hype > 0n ? [`<li><span>HYPE</span><b>${fmt(hype)}</b></li>`] : [];
    for (const t of toks) { try { const [bal, sym, dec] = await Promise.all([pub.readContract({ address: B.vault, abi: vaultAbi, functionName: "balance", args: [v.vaultId, t] }) as Promise<bigint>, pub.readContract({ address: t, abi: ercAbi, functionName: "symbol" }) as Promise<string>, pub.readContract({ address: t, abi: ercAbi, functionName: "decimals" }) as Promise<number>]); if (bal > 0n) rows.push(`<li><span>${sym}</span><b>${fmt(bal, dec)}</b></li>`); } catch { /* not an ERC-20 */ } }
    const el = $("vaultRows"); if (el) el.innerHTML = rows.length ? rows.join("") : "<li><span>Empty until your first deposit or escape</span></li>";
    if (acct) {
      const [vid, , at] = await pub.readContract({ address: B.bunker, abi: bunkerAbi, functionName: "escapeOf", args: [acct] }) as [Hex, Address[], bigint];
      const armed = at > 0n; set("armState", armed ? `Armed since ${new Date(Number(at) * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric" })} → vault ${short(vid)}` : "Not armed yet");
      show("disarm", armed); stage(armed);
    }
  }

  $("connect")?.addEventListener("click", connect); $("stepConnect")?.addEventListener("click", connect);
  $("newKey")?.addEventListener("click", () => {
    const b = new Uint8Array(32); crypto.getRandomValues(b);
    ring = ring || { seed: bytesToHex(b), next: 0, vaults: [] }; mint(ring);
    backup(); refresh(); msg("Vault key created in this browser. The backup file just downloaded: keep it offline.");
  });
  const backup = () => { if (!ring) return; const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify({ v: 1, app: "quantum-bunker", chain: B.chainId, ...ring }, null, 2)], { type: "application/json" })); a.download = "quantum-bunker-backup.json"; a.click(); };
  $("backup")?.addEventListener("click", backup);
  $("restore")?.addEventListener("change", async (e) => { try { const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return; const j = JSON.parse(await f.text()); if (!/^0x[0-9a-f]{64}$/i.test(j.seed)) throw 0; save({ seed: j.seed, next: j.next ?? 0, vaults: j.vaults ?? [] }); msg("Backup restored."); refresh(); } catch { msg("That file is not a Canary backup.", true); } });

  $("deposit")?.addEventListener("click", async () => {
    if (!acct) return connect(); const v = ring && active(ring); if (!v) return;
    const amt = (($("amt") as HTMLInputElement).value || "").trim(); if (!(Number(amt) > 0)) return msg("Enter an amount of HYPE.", true);
    await tx("Deposit", () => wallet().writeContract({ account: acct!, chain: CHAIN as any, address: B.vault, abi: vaultAbi, functionName: "deposit", args: [v.vaultId], value: parseUnits(amt, 18) }));
  });

  async function approveAll(list: Address[]) {
    for (const t of list) {
      const al = await pub.readContract({ address: t, abi: ercAbi, functionName: "allowance", args: [acct!, B.bunker] }) as bigint;
      if (al > 2n ** 200n) continue;
      const sym = await pub.readContract({ address: t, abi: ercAbi, functionName: "symbol" }).catch(() => "token");
      await tx(`Approve ${sym}`, () => wallet().writeContract({ account: acct!, chain: CHAIN as any, address: t, abi: ercAbi, functionName: "approve", args: [B.bunker, 2n ** 256n - 1n] }));
    }
  }
  $("arm")?.addEventListener("click", async () => {
    if (!acct) return connect(); const v = ring && active(ring); if (!v) return;
    const list = tokens(); if (!list.length) return msg("Add at least one token address to protect.", true);
    await approveAll(list);
    await tx("Arm", () => wallet().writeContract({ account: acct!, chain: CHAIN as any, address: B.bunker, abi: bunkerAbi, functionName: "arm", args: [v.vaultId, list] }));
  });
  $("disarm")?.addEventListener("click", () => acct && tx("Disarm", () => wallet().writeContract({ account: acct!, chain: CHAIN as any, address: B.bunker, abi: bunkerAbi, functionName: "disarm" })));
  $("now")?.addEventListener("click", async () => {
    if (!acct) return connect(); const v = ring && active(ring); if (!v) return;
    const list = tokens(); if (!list.length) return msg("Add at least one token address to evacuate.", true);
    await approveAll(list);
    await tx("Bunker now", () => wallet().writeContract({ account: acct!, chain: CHAIN as any, address: B.bunker, abi: bunkerAbi, functionName: "bunkerNow", args: [v.vaultId, list] }));
  });

  // Withdraw: the vault key signs once, then the rest rolls into a fresh vault.
  $("withdraw")?.addEventListener("click", async () => {
    if (!acct) return connect(); if (!ring) return; const v = active(ring); if (!v) return;
    const tokIn = (($("wtoken") as HTMLInputElement).value || "").trim(); const token = (/^0x[0-9a-fA-F]{40}$/.test(tokIn) ? tokIn : ZERO) as Address;
    const amtS = (($("wamt") as HTMLInputElement).value || "").trim(); if (!(Number(amtS) > 0)) return msg("Enter an amount to withdraw.", true);
    const dec = token === ZERO ? 18 : await pub.readContract({ address: token, abi: ercAbi, functionName: "decimals" }) as number;
    const amount = parseUnits(amtS, dec);
    const bal = await pub.readContract({ address: B.vault, abi: vaultAbi, functionName: "balance", args: [v.vaultId, token] }) as bigint;
    if (amount > bal) return msg("The vault holds less than that.", true);
    const k = ring; const nextIndex = k.next; const next = keygen(hexToBytes(k.seed), nextIndex).pkHash;
    const digest = withdrawDigest({ chainId: BigInt(B.chainId), vault: B.vault, vaultId: v.vaultId, token, recipient: acct, amount, nextVaultId: next });
    const sig = sigToHex(sign(keygen(hexToBytes(k.seed), v.index).secrets, digest));
    // Record the successor before sending: a one-time key must never sign twice.
    k.vaults.push({ index: nextIndex, vaultId: next }); k.next = nextIndex + 1; v.spent = true; save(k); backup();
    await tx("Withdraw", () => wallet().writeContract({ account: acct!, chain: CHAIN as any, address: B.vault, abi: vaultAbi, functionName: "withdraw", args: [v.vaultId, token, acct!, amount, next, sig as any] }));
    const stillOpen = !(await pub.readContract({ address: B.vault, abi: vaultAbi, functionName: "spent", args: [v.vaultId] }));
    // Not sent or reverted: the old vault still holds the funds, so it stays the active one.
    if (stillOpen) { v.spent = false; k.vaults = k.vaults.filter((x) => x.index !== nextIndex); save(k); refresh(); }
  });
  $("tokens")?.addEventListener("change", refresh);
  window.ethereum?.on?.("accountsChanged", (a: string[]) => { acct = (a[0] as Address) || null; refresh(); });
  refresh();
})();
