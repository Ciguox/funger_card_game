// Simulador de balance (docs/tecnico/herramientas.md#simulador-de-balance): npm run balance -- --runs 2000 --set tuning.altar.cardDelay=5
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { createServer } from "vite";

const DIFFICULTIES = ["easy", "medium", "hard"];

function readOptions() {
  const { values } = parseArgs({
    options: {
      runs: { type: "string", default: "2000" },
      seed: { type: "string", default: "1" },
      difficulty: { type: "string", multiple: true, default: DIFFICULTIES },
      set: { type: "string", multiple: true, default: [] },
      json: { type: "string" },
    },
  });
  const [runs, seed] = [values.runs, values.seed].map(Number);
  if (!Number.isInteger(runs) || runs < 1) throw new Error(`--runs debe ser un entero positivo: ${values.runs}`);
  if (!Number.isInteger(seed) || seed < 0) throw new Error(`--seed debe ser un entero: ${values.seed}`);
  const unknown = values.difficulty.find((difficulty) => !DIFFICULTIES.includes(difficulty));
  if (unknown) throw new Error(`--difficulty admite ${DIFFICULTIES.join(", ")}: ${unknown}`);
  return { ...values, runs, seed };
}

/** Vite solo traduce los módulos TypeScript del motor; no abre ningún puerto ni vigila archivos. */
async function withEngine(use) {
  const vite = await createServer({
    root: fileURLToPath(new URL("..", import.meta.url)),
    configFile: false,
    appType: "custom",
    logLevel: "error",
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  });
  try {
    const { applyOverrides } = await vite.ssrLoadModule("/src/game/balance/overrides.ts");
    return await use({ applyOverrides, ...await vite.ssrLoadModule("/src/game/balance/report.ts") });
  } finally {
    await vite.close();
  }
}

/** Cada dificultad se juega en su propio hilo. */
function playInWorker(job) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: job, argv: [] });
    worker.once("message", resolve);
    worker.once("error", reject);
  });
}

async function main() {
  const options = readOptions();
  await withEngine(async ({ applyOverrides, formatReport }) => {
    const changes = applyOverrides(options.set);
    const started = performance.now();
    const results = await Promise.all(options.difficulty.map((difficulty) => playInWorker({ difficulty, runs: options.runs, seed: options.seed, set: options.set })));
    if (changes.length > 0) console.log(`Cambios:\n  ${changes.join("\n  ")}\n`);
    console.log(`${options.runs} partidas por dificultad, en ${((performance.now() - started) / 1000).toFixed(1)} s. ${formatReport(results)}`);
    if (options.json) writeFileSync(options.json, JSON.stringify({ changes, results }));
  });
}

async function work({ difficulty, runs, seed, set }) {
  await withEngine(({ applyOverrides, playRuns }) => {
    applyOverrides(set);
    parentPort.postMessage({ difficulty, runs: playRuns(difficulty, runs, seed) });
  });
}

if (isMainThread) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
} else {
  await work(workerData);
}
