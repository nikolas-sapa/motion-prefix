<p align="center">
  <img src="assets/hero.svg" width="100%" alt="Animated plot of a recorded oscillator trajectory with a frozen prefix and competing forecasts">
</p>

# Motion Prefix

A forecasting experiment built around one discipline: a model may see timestamps from the future, but never positions from the future.

Motion Prefix freezes increasing prefixes of a recorded physical oscillator, hides the tail, and asks four very different predictors to forecast the same unseen frames. The result is not a leaderboard. It is a small, executable reminder that a model which interpolates a full clip beautifully can still have no evidence about what happens next.

<p align="center">
  <img src="assets/results.svg" width="100%" alt="Matrix of thirty-frame forecast errors across four prefix lengths and four predictors">
</p>

## Result on the frozen capture

One physical oscillator clip, 240 source-indexed frames. Errors are RMSE in image pixels for a 30-frame, approximately one-second forecast.

| prefix | persistence | recent velocity | recursive lagged ridge | MotionForge spring |
|---:|---:|---:|---:|---:|
| 90 frames | 196.43 | 191.06 | **8.93** | declined to fit |
| 120 frames | 153.14 | 231.30 | 5.82 | **2.68** |
| 150 frames | 99.34 | 262.65 | **1.46** | 2.21 |
| 180 frames | 50.81 | 232.60 | **3.44** | 5.54 |

The interesting part is the shape, not the winner. At 90 frames the physical fitter correctly abstains. At 120 frames it has enough evidence and wins. With longer prefixes, the simple learned baseline catches up and passes it. That is exactly the kind of boundary a demo-sized forecasting harness should expose.

## Run it

Requires Node.js 22.9 or newer. There are no npm dependencies.

```sh
npm test
npm run study
```

The study reads the included capture and prints every prefix/horizon/model result as JSON:

```sh
node study.mjs data/oscillator-seeded.capture.json
```

The capture input must start at frame zero, contain contiguous frame indexes, and use timestamps close to 30 fps. Gaps fail closed instead of being silently interpolated.

## Evidence bundle

`data/oscillator-seeded.capture.json` contains source-indexed bounding-box-center measurements produced by Meta SAM 3.1 through [MotionForge](https://github.com/nikolas-sapa/motionforge). Provider response and file identifiers are omitted from this public copy; the source filename and SHA-256 remain for provenance.

The original oscillator footage is by [Pieter Kuiper](https://commons.wikimedia.org/wiki/File:Oscillatory_motion_acceleration.ogv), used with attribution. This repository contains measurements, not the video.

`vendor/motion-fit.mjs` is a frozen copy of MotionForge's MIT-licensed fitter at commit `a36f250fbfa217ef3da1976eac1d28c507f08672`. Vendoring it makes this experiment independent of the parent project's working tree.

## Predictors

- **persistence:** the next position is the last observed position;
- **recent velocity:** extrapolate the slope of the last seven observations;
- **recursive lagged ridge:** fit two lag coefficients inside each prefix, then feed predictions back recursively;
- **MotionForge spring:** fit a damped oscillation with the unchanged MotionForge acceptance rules, including the right to reject the prefix.

All predictors share the same frozen prefix. For a given prefix, one recursive forecast serves the 8-, 15-, and 30-frame horizons, so longer horizons cannot refit using positions that would only exist inside a shorter horizon.

## Boundaries

These are four correlated cuts in one clip, not independent replications. SAM processed the full clip before the measurements were frozen, so the experiment tests prefix-only forecasting of recorded coordinates, not end-to-end online tracking. Image-plane box centers are not 3D joint positions, physical mass, stiffness, or a robotics controller.

## Repository

```text
study.mjs                         command-line entry point
forecast.mjs                      predictors and frozen-prefix scoring
capture.mjs                       strict capture parsing
data/                             public measurement artifact
vendor/motion-fit.mjs             frozen MotionForge fitter
*.test.mjs                        parser, gap, abstention, and leakage tests
assets/                           README graphics
```

## License

MIT. See [LICENSE](LICENSE).
