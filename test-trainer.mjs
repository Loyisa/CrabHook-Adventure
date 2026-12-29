// Unified test runner for CrabHook Adventure.
// Run full suite:      npm test
// Run filtered suites: npm test -- ops   (or: node --experimental-vm-modules test-trainer.mjs 05c coop)

const SUITES = [
  { id: '01-artifacts', load: () => import('./tests/01-artifacts.mjs') },
  { id: '02-bundles', load: () => import('./tests/02-bundles.mjs') },
  { id: '03-hooks', load: () => import('./tests/03-hooks.mjs') },
  { id: '04-isolation', load: () => import('./tests/04-isolation.mjs') },
  { id: '05a-auto-core', load: () => import('./tests/05a-auto-core.mjs') },
  { id: '05b-auto-ch2-dark', load: () => import('./tests/05b-auto-ch2-dark.mjs') },
  { id: '05c-auto-ch3-ops-realtime', load: () => import('./tests/05c-auto-ch3-ops-realtime.mjs') },
  { id: '05d-ordering-trace', load: () => import('./tests/05d-ordering-trace.mjs') },
  { id: '05e-combo-planner', load: () => import('./tests/05e-combo-planner.mjs') },
  { id: '05f-auto-ch4', load: () => import('./tests/05f-auto-ch4.mjs') },
  { id: '06-advisor', load: () => import('./tests/06-advisor.mjs') },
  { id: '07-coop', load: () => import('./tests/07-coop.mjs') },
  { id: '08-overlay', load: () => import('./tests/08-overlay.mjs') },
  { id: '09-i18n', load: () => import('./tests/09-i18n.mjs') },
];

const filters = process.argv.slice(2).map(s => s.toLowerCase()).filter(Boolean);
const selected = filters.length
  ? SUITES.filter(s => filters.some(f => s.id.toLowerCase().includes(f)))
  : SUITES;

if (!selected.length) {
  console.error(`No test suites matched filters: ${filters.join(', ')}`);
  console.error(`Available: ${SUITES.map(s => s.id).join(', ')}`);
  process.exit(1);
}

for (const suite of selected) {
  const mod = await suite.load();
  await mod.run();
}

console.log('\nALL TESTS PASSED.');
