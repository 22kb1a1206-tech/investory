const base = process.env.LOAD_BASE_URL || "http://127.0.0.1:3000";
const path = process.env.LOAD_PATH || "/api/health";
const levels = (process.env.LOAD_LEVELS || "100,250,500").split(",").map((value) => Number(value));

async function wave(users) {
  const started = performance.now();
  const results = await Promise.all(Array.from({ length: users }, () => fetch(`${base}${path}`).then((response) => response.status).catch(() => 0)));
  const elapsed = performance.now() - started;
  const failures = results.filter((status) => status < 200 || status >= 400).length;
  return {
    users,
    elapsedMs: Math.round(elapsed),
    requestsPerSecond: Number((users / (elapsed / 1000)).toFixed(2)),
    failures,
    errorRate: Number((failures / users).toFixed(4)),
  };
}

const report = [];
for (const users of levels) report.push(await wave(users));
console.log(JSON.stringify({ base, path, report, note: "This is an in-process concurrency burst, not a distributed load test." }, null, 2));
