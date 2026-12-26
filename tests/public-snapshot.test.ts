import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

test("public snapshots use Next's 60-second cache without retiming data or caching direct collection reads", () => {
  // Isolate framework globals and mocked provider I/O from the other tests.
  // The production wrapper and Next's actual unstable_cache implementation run.
  const output = execFileSync(
    process.execPath,
    ["--conditions=react-server", "--import", "tsx", "--input-type=module"],
    {
      cwd: process.cwd(),
      encoding: "utf8",
      input: `
        import assert from 'node:assert/strict';
        import { AsyncLocalStorage } from 'node:async_hooks';
        import { mock } from 'node:test';
        globalThis.AsyncLocalStorage = AsyncLocalStorage;
        const initialTime = Date.parse('2026-12-25T12:00:00Z');
        mock.timers.enable({ apis: ['Date'], now: initialTime });

        let providerCalls = 0;
        globalThis.fetch = async () => {
          providerCalls++;
          throw new Error('Isolated provider-offline fixture');
        };
        const entries = new Map();
        const keys = new Set();
        const intervals = [];
        globalThis.__incrementalCache = {
          generateSimpleCacheKey: async key => key,
          get: async (key, options) => {
            keys.add(key);
            intervals.push(options.revalidate);
            assert.equal(options.revalidate, 60);
            const entry = entries.get(key);
            return entry ? {
              value: entry.value,
              isStale: Date.now() - entry.storedAt >= options.revalidate * 1000,
            } : null;
          },
          set: async (key, value) => {
            assert.equal(value.kind, 'FETCH');
            assert.equal(value.revalidate, 60);
            entries.set(key, { value, storedAt: Date.now() });
          },
        };

        const { getPublicWeather } = await import('./src/lib/weather/public-snapshot.ts');
        const { getWeather } = await import('./src/lib/weather/service.ts');
        const first = await getPublicWeather();
        assert.equal(first.generatedAt, new Date(initialTime).toISOString());
        assert(providerCalls > 0);
        const firstCalls = providerCalls;

        mock.timers.tick(59999);
        const cached = await getPublicWeather();
        assert.deepEqual(cached, first);
        assert.equal(providerCalls, firstCalls);

        mock.timers.tick(2);
        const refreshed = await getPublicWeather();
        assert.equal(refreshed.generatedAt, new Date(initialTime + 60001).toISOString());
        assert(providerCalls > firstCalls);

        mock.timers.tick(1000);
        const direct = await getWeather();
        assert.equal(direct.generatedAt, new Date(initialTime + 61001).toISOString());
        const directCalls = providerCalls;
        assert.deepEqual(await getPublicWeather(), refreshed);
        assert.equal(providerCalls, directCalls);

        const originalStamp = '2000-01-01T12:00:00.000Z';
        const original = structuredClone(refreshed);
        original.generatedAt = originalStamp;
        original.observed = {
          at: originalStamp, raw: 'Isolated fixture',
          conditions: { visibility:null, ceiling:null, wind:null, weather:[],
            temperature:null, dewpoint:null, rvr:[], cavok:false },
        };
        for (const source of Object.values(original.sources)) {
          source.fetchedAt = originalStamp;
          source.state = 'stale';
        }
        const entry = entries.values().next().value;
        entry.value.data.body = JSON.stringify(original);
        entry.storedAt = Date.now();
        assert.deepEqual(await getPublicWeather(), original);
        assert.equal(providerCalls, directCalls);
        assert.equal(keys.size, 1);
        assert(intervals.every(value => value === 60));

        console.log(JSON.stringify({
          first: first.generatedAt,
          cached: cached.generatedAt,
          revalidated: refreshed.generatedAt,
          direct: direct.generatedAt,
          timestampsPreserved: true,
          revalidateSeconds: 60,
        }));
        mock.timers.reset();
      `,
    },
  );
  const proof = JSON.parse(output.trim());
  assert.equal(proof.first, proof.cached);
  assert.notEqual(proof.cached, proof.revalidated);
  assert.notEqual(proof.direct, proof.revalidated);
  assert.equal(proof.timestampsPreserved, true);
  assert.equal(proof.revalidateSeconds, 60);
});

test("aviation-only scheduled collection never calls Open-Meteo", () => {
  const output = execFileSync(
    process.execPath,
    ["--conditions=react-server", "--import", "tsx", "--input-type=module"],
    {
      cwd: process.cwd(),
      encoding: "utf8",
      input: `
        import assert from 'node:assert/strict';
        delete process.env.UPSTASH_REDIS_REST_URL;
        delete process.env.UPSTASH_REDIS_REST_TOKEN;
        delete process.env.CHECKWX_API_KEY;
        delete process.env.NEXT_PUBLIC_CHECKWX_API_KEY;
        const urls = [];
        globalThis.fetch = async (input) => { urls.push(String(input)); throw Error('offline'); };
        const { getWeather } = await import('./src/lib/weather/service.ts');
        const snapshot = await getWeather({ aviationOnly: true });
        assert.equal(snapshot.sources.model.state, 'disabled');
        assert.equal(snapshot.sources.ensemble.state, 'disabled');
        assert.equal(urls.length, 2);
        assert(urls.every(url => url.startsWith('https://aviationweather.gov/')));
        console.log('ok');
      `,
    },
  );
  assert.equal(output.trim(), "ok");
});
