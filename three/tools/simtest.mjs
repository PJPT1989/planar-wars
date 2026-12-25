// Plays matches between computer players without drawing: node tools/simtest.mjs [map] [players] [level] [seed]
// Every match should end with a winner well inside 40 game minutes.
import { build } from 'esbuild';
const root = new URL('..', import.meta.url).pathname;
await build({ stdin: { contents: "export * from './src/sim.js'; export { AI } from './src/ai.js'; export { Data } from './src/data.js';", resolveDir: root }, bundle: true, format: 'esm', outfile: root + 'build/sim.mjs', logLevel: 'error' });
const { Sim, AI, Data, STEP } = await import(root + 'build/sim.mjs');
const [map, n = 4, level = 1, seed = 1234] = process.argv.slice(2).map(Number);
let bad = 0;
for (const m of map >= 0 ? [map] : [0, 1, 2, 3]) {
  const sim = new Sim(m, seed + m, Array.from({ length: n }, (_, i) => ({ name: `AI ${i + 1}`, race: Data.RACE_ORDER[(i + m) % 4], team: i, ai: level })));
  const ais = sim.players.map((_, i) => new AI(sim, i, level)), t0 = performance.now();
  let worst = 0;
  while (!sim.over && sim.time < 2400) { const s = performance.now(); for (const a of ais) a.update(STEP); sim.step(); worst = Math.max(worst, performance.now() - s); }
  const w = sim.players.find((p) => p.alive);
  console.log(`${sim.over ? 'ok  ' : 'FAIL'} ${Data.MAPS[m].name}: ${sim.over ? w?.race : 'nobody'} wins after ${(sim.time / 60).toFixed(1)} min (${((performance.now() - t0) / 1000).toFixed(1)} s, worst step ${worst.toFixed(1)} ms)`);
  for (const p of sim.players) console.log(`     ${p.race.padEnd(9)} age ${p.tier}`, JSON.stringify(p.stats));
  if (!sim.over) bad++;
}
process.exit(bad ? 1 : 0);
