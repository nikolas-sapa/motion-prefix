// Generic capture input: load a track from a frozen capture artifact.
// Returns samples as {frameIndex, t, x, y} in input order — no sorting,
// no interpolation; gaps are the evaluator's concern.
import { readFileSync } from "node:fs";

function fail(msg) {
  throw new Error(`capture: ${msg}`);
}

function isFiniteNumber(v) {
  return typeof v === "number" && Number.isFinite(v);
}

export function parseTrack(capture, objectId = "1") {
  if (capture === null || typeof capture !== "object" || Array.isArray(capture)) {
    fail("capture is not an object");
  }
  if (capture.schemaVersion !== 1) fail("unsupported schemaVersion");

  const video = capture.video;
  if (video === null || typeof video !== "object" || Array.isArray(video)) {
    fail("video is not an object");
  }
  const { frameCount, timestamps } = video;
  if (!Number.isInteger(frameCount) || frameCount < 0) fail("video.frameCount invalid");
  if (!Array.isArray(timestamps) || timestamps.length !== frameCount) {
    fail("video.timestamps length must equal frameCount");
  }
  for (let i = 0; i < timestamps.length; i++) {
    if (!isFiniteNumber(timestamps[i])) fail(`video.timestamps[${i}] not finite`);
    if (i > 0 && timestamps[i] <= timestamps[i - 1]) {
      fail(`video.timestamps[${i}] not increasing`);
    }
  }

  if (!Array.isArray(capture.tracks)) fail("tracks is not an array");
  const matches = capture.tracks.filter((t) => {
    if (t === null || typeof t !== "object" || Array.isArray(t)) return false;
    return t.objectId === objectId;
  });
  if (matches.length === 0) fail(`no track for objectId ${JSON.stringify(objectId)}`);
  if (matches.length > 1) fail(`ambiguous objectId ${JSON.stringify(objectId)}`);

  const track = matches[0];
  if (!Array.isArray(track.samples)) fail("track.samples is not an array");

  const out = [];
  for (const s of track.samples) {
    if (s === null || typeof s !== "object" || Array.isArray(s)) fail("sample not an object");
    const { frameIndex, t, x, y } = s;
    if (!Number.isInteger(frameIndex)) fail("sample.frameIndex not an integer");
    if (frameIndex < 0 || frameIndex >= frameCount) {
      fail(`sample.frameIndex ${frameIndex} out of range`);
    }
    const previous = out.at(-1)?.frameIndex ?? -1;
    if (frameIndex <= previous) fail(`out-of-order or duplicate sample.frameIndex ${frameIndex}`);
    if (!isFiniteNumber(t) || !isFiniteNumber(x) || !isFiniteNumber(y)) {
      fail(`sample at frameIndex ${frameIndex} has nonfinite t/x/y`);
    }
    if (t !== timestamps[frameIndex]) {
      fail(`sample.t ${t} !== video.timestamps[${frameIndex}] ${timestamps[frameIndex]}`);
    }
    out.push({ frameIndex, t, x, y });
  }
  return out;
}

export function loadTrack(path, objectId = "1") {
  return parseTrack(JSON.parse(readFileSync(path, "utf8")), objectId);
}
