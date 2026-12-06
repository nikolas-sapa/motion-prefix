import assert from 'node:assert/strict';
import test from 'node:test';
import { benchmark, predict } from './forecast.mjs';

const samples = Array.from({ length: 240 }, (_, frameIndex) => ({
  frameIndex, t: frameIndex / 30, x: 200 + 40 * Math.cos(2 * Math.PI * frameIndex / 36), y: 100,
}));

test('gap in the source trace is rejected, not silently interpolated', () => {
  assert.throws(() => benchmark(samples.filter((p) => p.frameIndex !== 110)), /contiguous/);
});

test('constant motion remains constant and the spring abstains', () => {
  const prefix = samples.slice(0, 90).map((p) => ({ ...p, x: 42 }));
  const r = predict(prefix, [3, 91 / 30]);
  assert.deepEqual(r.forecasts, {
    persistence: [42, 42], velocity: [42, 42], autoregressive: [42, 42], spring: null,
  });
  assert.equal(r.springRejection, 'stationary');
});

test('scoring uses only future labels, not future labels when fitting', () => {
  const original = benchmark(samples).find((r) => r.prefixFrames === 90 && r.forecastFrames === 8);
  const changed = samples.map((p) => p.frameIndex < 90 ? p : { ...p, x: p.x + 1000 });
  const altered = benchmark(changed).find((r) => r.prefixFrames === 90 && r.forecastFrames === 8);
  const predictions = predict(samples.slice(0, 90), samples.slice(90, 98).map((p) => p.t));
  for (const [name, errors] of Object.entries(predictions.forecasts)) {
    assert.ok(errors);
    assert.ok(original.rmsePixels[name] < 150);
    assert.ok(altered.rmsePixels[name] > 850);
  }
});
