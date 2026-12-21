// node e2e/a11y-summary.js  -> groups e2e/test-results/a11y-report.json by rule
const r = require('./test-results/a11y-report.json');
console.log('runs', r.length, 'errors', r.filter(x => x.error).length);
const agg = {};
for (const x of r) for (const v of x.violations || []) {
  const k = v.id + ' [' + v.impact + ']';
  (agg[k] = agg[k] || { pages: new Set(), nodes: 0, help: v.help, ex: [] });
  agg[k].pages.add(x.route); agg[k].nodes += v.nodes;
  for (const s of v.sample) if (agg[k].ex.length < +(process.env.EX || 4)) agg[k].ex.push(x.route + ' | ' + s.target + ' | ' + s.summary.replace(/\s+/g, ' ').slice(0, 150));
}
for (const [k, v] of Object.entries(agg).sort((a, b) => b[1].pages.size - a[1].pages.size)) { console.log(k, 'pages', v.pages.size, 'nodes', v.nodes, '|', v.help); v.ex.forEach(e => console.log('   ', e)); }
