/* Single brand config. Change name, ticker, colour, links, contract and CA here only. */
window.BRAND={
  name:'Canary',
  ticker:'CANARY',
  tagline:'A canary wallet watches classical keys on Elysium. The day it moves, armed wallets escape to a vault only a quantum-safe signature can open.',
  accent:'#FF2E88',
  x:'',
  github:'https://github.com/bigrceo/quantum-bunker',
  ca:'',
  vault:'0x8dA9Aba2029d2650b84d9523d6332AE0129A7Cc0',
  bunker:'0x1e66A6B2d4c6EA759895316f53bE68202C5e055E',
  canary:'0x4811a2cBbf6EF7bC42A9B7BCd6Ee7dd4887f0715',
  usdc:'0xb47c4C8F73F009CC0C0d3f92B388d13E293F0B65',
  rpc:'https://rpc.elysium.kinetiq.xyz',
  explorer:'https://elysium.kinetiq.xyz',
  chainId:99901
};
/* Mark: a canary, the bird that warns first. */
window.BRAND.logo='<svg class="logo" viewBox="0 0 64 64" aria-hidden="true"><path fill="currentColor" d="M44 14c-6.200 0-11.300 4.300-12.700 10.100C22.500 25.800 12 33 6 46c7-2.600 12.500-3 17-2.400L20 54h5l3.400-9.300c1.500.5 3 .8 4.600.8l-1 8.500h5l1.200-9.600C46.800 41.800 53 34.600 53 26v-1.500l7-3.500-7.600-2.200C50.900 15.900 47.700 14 44 14zm2 7.500a2 2 0 110 4 2 2 0 010-4z"/></svg>';
(()=>{const b=window.BRAND,d=document;
const XI='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M18.9 1.2h3.7l-8 9.2L24 22.8h-7.4l-5.8-7.6-6.6 7.6H.5l8.6-9.8L0 1.2h7.6l5.2 6.9zm-1.3 19.5h2L6.5 3.2H4.3z"/></svg>';
const GI='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2.2c-3.3.7-4-1.4-4-1.4-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1.1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.8-1.6-2.7-.3-5.5-1.3-5.5-5.9 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.7 1.7.2 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .3"/></svg>';
const social=()=>(b.x?`<a href="${b.x}" target="_blank" rel="noopener" aria-label="${b.name} on X">${XI}</a>`:'')+(b.github?`<a href="${b.github}" target="_blank" rel="noopener" aria-label="${b.name} on GitHub">${GI}</a>`:'');
d.documentElement.style.setProperty('--signal',b.accent);
const apply=()=>{d.title=d.title.replace(/BRAND/g,b.name);
for(const el of d.querySelectorAll('[data-brand]'))el.textContent=b[el.dataset.brand]||el.textContent;
for(const el of d.querySelectorAll('header[data-nav]')){const here=location.pathname.replace(/\/$/,'')||'/';const L=[['/','Home'],['/app','App'],['/docs','Docs'],['/integrate','Integrate']];el.className='top';el.id='top';el.innerHTML=`<div class="top-in"><a class="brand" href="/" aria-label="Home"></a><nav aria-label="Main">${L.map(([h,t])=>`<a href="${h}"${h===here?' aria-current="page"':''}>${t}</a>`).join('')}</nav>${b.ca?`<button class="navca" type="button" data-copy="${b.ca}" aria-label="Copy contract address">CA <b>${b.ca.slice(0,6)}…${b.ca.slice(-4)}</b> <i>Copy</i></button>`:''}<span data-social></span><a class="btn sm" href="/app">Open app</a><button class="burger" aria-label="Menu" aria-expanded="false"><i></i><i></i></button></div><div class="drawer">${L.map(([h,t])=>`<a href="${h}">${t}</a>`).join('')}</div>`;el.querySelector('.burger').onclick=e=>{const o=el.classList.toggle('open');e.currentTarget.setAttribute('aria-expanded',o)}}
for(const el of d.querySelectorAll('.brand'))if(!el.querySelector('.logo'))el.insertAdjacentHTML('afterbegin',b.logo);
for(const el of d.querySelectorAll('[data-social]'))el.innerHTML=social();
for(const el of d.querySelectorAll('footer[data-site]'))el.innerHTML=`<div class="sf-brand"><a href="/" class="brand sf-name">${b.logo}<b>${b.name}</b></a><p>${b.tagline}</p></div><nav class="sf-links" aria-label="Footer"><a href="/app">App</a><a href="/docs">Docs</a><a href="/integrate">Integrate</a><a href="/changelog">Changelog</a><a href="/docs#proof">On-chain proof</a><a href="/docs#risks">Risks</a></nav><div class="sf-social">${social()}</div><p class="sf-small">The canary and the vaults are read live from Elysium (chain 99901) in your browser. Nothing simulated. · QBunker <span class="sf-ca">${b.bunker}</span> · QVault <span class="sf-ca">${b.vault}</span>${b.ca?` · $${b.ticker} <span class="sf-ca">${b.ca}</span>`:''}</p>`;
const ca=d.getElementById('caValue');if(ca&&b.ca){ca.textContent=b.ca;ca.closest('[data-ca]').hidden=false}};
d.readyState==='loading'?d.addEventListener('DOMContentLoaded',apply):apply();})();

document.addEventListener('click',e=>{const t=e.target.closest('.navca');if(!t)return;navigator.clipboard&&navigator.clipboard.writeText(t.dataset.copy);const i=t.querySelector('i');i.textContent='Copied';setTimeout(()=>i.textContent='Copy',1400)});
