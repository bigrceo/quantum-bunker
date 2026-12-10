import os
p = os.path.expanduser('~/bunker-ely/public/brand.js')
s = open(p).read()
i = s.index('window.BRAND={'); j = s.index('(()=>{const b=window.BRAND')
head = '''window.BRAND={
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
'''
s = s[:i] + head + s[j:]
s = s.replace("const L=[['/','Home'],['/trade','Trade'],['/vault','House vault'],['/docs','Docs']]", "const L=[['/','Home'],['/app','App'],['/docs','Docs'],['/integrate','Integrate']]")
s = s.replace('<a class="btn sm" href="/trade">Open the desk</a>', '<a class="btn sm" href="/app">Open app</a>')
a = s.index('<nav class="sf-links" aria-label="Footer">'); b_ = s.index('</nav>', a)
s = s[:a] + '<nav class="sf-links" aria-label="Footer"><a href="/app">App</a><a href="/docs">Docs</a><a href="/integrate">Integrate</a><a href="/changelog">Changelog</a><a href="/docs#proof">On-chain proof</a><a href="/docs#risks">Risks</a>' + s[b_:]
a = s.index('<p class="sf-small">'); b_ = s.index('</p>`', a)
s = s[:a] + '<p class="sf-small">The canary and the vaults are read live from Elysium (chain 99901) in your browser. Nothing simulated. · QBunker <span class="sf-ca">${b.bunker}</span> · QVault <span class="sf-ca">${b.vault}</span>${b.ca?` · $${b.ticker} <span class="sf-ca">${b.ca}</span>`:\'\'}' + s[b_:]
open(p, 'w').write(s)
print('brand ok')
