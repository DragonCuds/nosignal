import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { test } from 'node:test';

// Loads the built config in a child process so each run sees its own environment.
const configUrl = new URL('../apps/server/dist/config.js', import.meta.url).href;
const loadConfig = (env) => spawnSync(process.execPath, [
  '--input-type=module',
  '-e',
  `const c = await import(${JSON.stringify(configUrl)}); console.log(JSON.stringify({ ffmpeg: c.config.ffmpegPath, ffprobe: c.config.ffprobePath }));`
], {
  encoding: 'utf8',
  env: { ...process.env, NODE_ENV: 'test', SESSION_SECRET: 'x'.repeat(40), TRUSTED_ORIGINS: 'http://localhost:3050', WEBAUTHN_RP_ID: 'localhost', FFMPEG_PATH: '', FFPROBE_PATH: '', ...env }
});

test('an explicit FFMPEG_PATH that does not exist fails at startup with a clear message', () => {
  const result = loadConfig({ FFMPEG_PATH: path.join('definitely', 'missing', 'ffmpeg') });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /FFMPEG_PATH points to a missing file/);
});

test('an explicit FFPROBE_PATH that does not exist fails at startup with a clear message', () => {
  const result = loadConfig({ FFMPEG_PATH: 'ffmpeg', FFPROBE_PATH: path.join('definitely', 'missing', 'ffprobe') });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /FFPROBE_PATH points to a missing file/);
});

test('a bare binary name is accepted and resolved from PATH', () => {
  const result = loadConfig({ FFMPEG_PATH: 'ffmpeg', FFPROBE_PATH: 'ffprobe' });
  assert.equal(result.status, 0, result.stderr);
  const parsed = JSON.parse(result.stdout.trim().split('\n').at(-1));
  assert.equal(parsed.ffmpeg, 'ffmpeg');
  assert.equal(parsed.ffprobe, 'ffprobe');
});
