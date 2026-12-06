import { fitMotion, predictMotion } from './vendor/motion-fit.mjs';

const LAG = 4;

export const ORIGINS = [90, 120, 150, 180];
export const HORIZONS = [8, 15, 30];

function mean(values) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function slope(rows) {
  const t0 = mean(rows.map((p) => p.t));
  const x0 = mean(rows.map((p) => p.x));
  return rows.reduce((sum, p) => sum + (p.t - t0) * (p.x - x0), 0)
    / rows.reduce((sum, p) => sum + (p.t - t0) ** 2, 0);
}

function autoregression(history) {
  const x = history.slice(LAG, -LAG);
  const y = history.slice(0, -2 * LAG);
  const target = history.slice(2 * LAG);
  const mx = mean(x), my = mean(y), mz = mean(target);
  let xx = 0, xy = 0, yy = 0, xz = 0, yz = 0;
  for (let i = 0; i < x.length; i++) {
    const a = x[i] - mx, b = y[i] - my, c = target[i] - mz;
    xx += a * a;
    xy += a * b;
    yy += b * b;
    xz += a * c;
    yz += b * c;
  }
  const ridge = 0.0001 * (xx + yy) / 2 + 1e-10;
  xx += ridge;
  yy += ridge;
  const det = xx * yy - xy * xy;
  const wx = (yy * xz - xy * yz) / det;
  const wy = (xx * yz - xy * xz) / det;
  return (latest, previous) => mz + wx * (latest - mx) + wy * (previous - my);
}

export function predict(prefix, times) {
  const last = prefix.at(-1);
  const velocity = slope(prefix.slice(-7));
  const physics = fitMotion(prefix, { axis: 'x' });
  const history = prefix.map((p) => p.x);
  const learned = autoregression(history);
  const forecasts = {
    persistence: [], velocity: [], autoregressive: [],
    spring: physics.status === 'fitted' ? [] : null,
  };
  for (const time of times) {
    forecasts.persistence.push(last.x);
    forecasts.velocity.push(last.x + velocity * (time - last.t));
    const next = learned(history.at(-LAG), history.at(-2 * LAG));
    history.push(next);
    forecasts.autoregressive.push(next);
    if (forecasts.spring) forecasts.spring.push(predictMotion(physics.parameters, time));
  }
  return { forecasts, springRejection: physics.reason ?? null };
}

export function benchmark(samples) {
  if (samples.length < ORIGINS.at(-1) + HORIZONS.at(-1) || samples.some(
    (row, i) => row.frameIndex !== i || (i > 0 && Math.abs(row.t - samples[i - 1].t - 1 / 30) > 0.0005),
  )) throw new RangeError('need at least 210 contiguous, near-30fps samples starting at frame zero');

  const rows = [];
  for (const origin of ORIGINS) {
    const prefix = samples.slice(0, origin);
    const future = samples.slice(origin, origin + HORIZONS.at(-1));
    const { forecasts, springRejection } = predict(prefix, future.map((r) => r.t));
    for (const horizon of HORIZONS) {
      const rmsePixels = {};
      for (const [name, values] of Object.entries(forecasts)) {
        rmsePixels[name] = values ? Math.sqrt(mean(values.slice(0, horizon).map(
          (value, index) => (value - future[index].x) ** 2,
        ))) : null;
      }
      rows.push({ prefixFrames: origin, forecastFrames: horizon, rmsePixels, springRejection });
    }
  }
  return rows;
}
