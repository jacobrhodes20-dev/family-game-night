// Inlines the game's Google fonts so offline Playwright tests render the real look.
// Needs: npm i @fontsource/alfa-slab-one @fontsource/barlow @fontsource/permanent-marker @fontsource/dm-serif-display  (in dev/tests)
const fs=require('fs'),path=require('path');
const dirOf=p=>path.dirname(require.resolve('@fontsource/'+p+'/package.json'));
const f=(fam,dir,w)=>`@font-face{font-family:"${fam}";font-weight:${w};src:url(data:font/woff2;base64,${fs.readFileSync(path.join(dirOf(dir),'files',dir+'-latin-'+w+'-normal.woff2')).toString('base64')}) format("woff2")}`;
module.exports=[f('Alfa Slab One','alfa-slab-one',400),f('Barlow','barlow',400),f('Barlow','barlow',600),f('Barlow','barlow',700),f('Permanent Marker','permanent-marker',400),f('DM Serif Display','dm-serif-display',400)].join('\n');
