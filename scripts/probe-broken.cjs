const fs = require('fs');
const bad = JSON.parse(fs.readFileSync('/tmp/bad-vue.json', 'utf8'));
const BASE = 'http://localhost:5198/';
async function main() {
  for (const b of bad) {
    const f = b.f.replace(/\\/g, '/');
    try {
      const res = await fetch(BASE + f);
      const txt = await res.text();
      if (res.status !== 200) {
        const m = txt.match(/Error[^<]{0,160}/);
        console.log(`FAIL\t${f}\t${(m ? m[0] : txt.slice(0, 140)).replace(/\n/g, ' ').slice(0, 170)}`);
      } else {
        console.log(`OK  \t${f}`);
      }
    } catch (e) {
      console.log(`NETERR\t${f}\t${String(e.message).slice(0, 60)}`);
    }
  }
}
main();
