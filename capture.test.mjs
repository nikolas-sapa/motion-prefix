import assert from "node:assert/strict";
import test from "node:test";

import { parseTrack } from "./capture.mjs";

const TS = [0, 0.033333, 0.066667, 0.1];

function fixture() {
  return {
    schemaVersion: 1,
    provenance: { kind: "test", model: "m" },
    video: { width: 4, height: 4, frameCount: 4, timestamps: TS },
    tracks: [
      {
        objectId: "1",
        samples: [
          { frameIndex: 0, t: TS[0], x: 1, y: 2, box: {} },
          { frameIndex: 1, t: TS[1], x: 3, y: 4, box: {} },
          { frameIndex: 3, t: TS[3], x: 5, y: 6, box: {} },
        ],
      },
    ],
  };
}

test("happy path returns samples in input order", () => {
  const out = parseTrack(fixture(), "1");
  assert.deepEqual(out, [
    { frameIndex: 0, t: TS[0], x: 1, y: 2 },
    { frameIndex: 1, t: TS[1], x: 3, y: 4 },
    { frameIndex: 3, t: TS[3], x: 5, y: 6 },
  ]);
});

test("wrong schemaVersion rejected", () => {
  const c = fixture();
  c.schemaVersion = 2;
  assert.throws(() => parseTrack(c, "1"), /schemaVersion/);
});

test("unknown objectId rejected", () => {
  assert.throws(() => parseTrack(fixture(), "9"), /no track/);
});

test("ambiguous objectId rejected", () => {
  const c = fixture();
  c.tracks.push({ objectId: "1", samples: [] });
  assert.throws(() => parseTrack(c, "1"), /ambiguous/);
});

test("duplicate frameIndex rejected", () => {
  const c = fixture();
  c.tracks[0].samples.push({ frameIndex: 0, t: TS[0], x: 9, y: 9, box: {} });
  assert.throws(() => parseTrack(c, "1"), /duplicate/);
});

test("sample t must equal canonical video.timestamps[frameIndex]", () => {
  const c = fixture();
  c.tracks[0].samples[1].t = 0.033334;
  assert.throws(() => parseTrack(c, "1"), /!== video\.timestamps/);
});

test("non-monotonic video timestamps rejected", () => {
  const c = fixture();
  c.video.timestamps = [0, 0.5, 0.4, 0.6];
  assert.throws(() => parseTrack(c, "1"), /not increasing/);
});

test("timestamps length must equal frameCount", () => {
  const c = fixture();
  c.video.frameCount = 99;
  assert.throws(() => parseTrack(c, "1"), /length must equal frameCount/);
});

test("noninteger/out-of-range frameIndex rejected", () => {
  const c = fixture();
  c.tracks[0].samples[0].frameIndex = 0.5;
  assert.throws(() => parseTrack(c, "1"), /not an integer/);
  const d = fixture();
  d.tracks[0].samples[0].frameIndex = 4;
  assert.throws(() => parseTrack(d, "1"), /out of range/);
});

test("nonfinite x/y rejected", () => {
  const c = fixture();
  c.tracks[0].samples[0].x = NaN;
  assert.throws(() => parseTrack(c, "1"), /nonfinite/);
});
