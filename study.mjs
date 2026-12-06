import { loadTrack } from './capture.mjs';
import { benchmark } from './forecast.mjs';

if (process.argv.length !== 3) {
  console.error('usage: node study.mjs /path/to/motionforge.capture.json');
  process.exitCode = 2;
} else {
  try {
    console.log(JSON.stringify(benchmark(loadTrack(process.argv[2])), null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
