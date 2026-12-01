const base = process.env.LOAD_BASE_URL ?? "http://localhost:3000";
const total = Number(process.env.LOAD_REQUESTS ?? 200);
const concurrency = Number(process.env.LOAD_CONCURRENCY ?? 20);
const paths = ["/api/health", "/"];

async function one(path) {
  const started = performance.now();
  const response = await fetch(base + path, { redirect: "manual" });
  await response.arrayBuffer();
  return { ok: response.status < 500, status: response.status, ms: performance.now() - started };
}

for (const path of paths) {
  for (let i = 0; i < 5; i += 1) await one(path);
  const samples = [];
  let errors = 0;
  let index = 0;
  const started = performance.now();
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      while (index < total) {
        index += 1;
        try {
          const result = await one(path);
          samples.push(result.ms);
          if (!result.ok) errors += 1;
        } catch {
          errors += 1;
        }
      }
    }),
  );
  const elapsed = (performance.now() - started) / 1000;
  samples.sort((a, b) => a - b);
  const pct = (p) => samples[Math.min(samples.length - 1, Math.floor(samples.length * p))] ?? 0;
  console.log(JSON.stringify({
    path,
    requests: total,
    concurrency,
    errors,
    seconds: Number(elapsed.toFixed(2)),
    rps: Number((total / elapsed).toFixed(1)),
    p50_ms: Number(pct(0.5).toFixed(1)),
    p95_ms: Number(pct(0.95).toFixed(1)),
    p99_ms: Number(pct(0.99).toFixed(1)),
  }));
}
