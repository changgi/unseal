import fs from 'node:fs';
import { analyze, SIGNALS } from './assets/unseal.js';
for (const f of ['sample-busy-ko','sample-clean-ko','sample-busy-en','sample-clean-en']) {
  const r = analyze(fs.readFileSync(`data/${f}.csv`,'utf8'));
  if (!r.ok) { console.log(f, 'ERR', r.error, r.header); continue; }
  console.log('==', f, 'score', r.score, r.grade, 'band', r.band, 'stats', JSON.stringify(r.stats));
  console.log('  signals', SIGNALS.map(s=>s.key+':'+r.signals[s.key].score.toFixed(1)).join(' '));
  for (const fd of r.findings) console.log('  -', fd.key, fd.code, fd.severity, 'n='+fd.count, 'rows', fd.rows.join(','));
  console.log('  counts', JSON.stringify(r.counts), 'reasons', JSON.stringify(r.reasonDist));
}
