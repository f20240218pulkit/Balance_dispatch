import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const output = new URL('../offline/balance-dispatch.js', import.meta.url);
const result = await build({
  entryPoints: [fileURLToPath(new URL('../src/app.js', import.meta.url))],
  absWorkingDir: fileURLToPath(new URL('../', import.meta.url)),
  bundle: true,
  format: 'iife',
  globalName: 'BalanceDispatch',
  target: 'es2022',
  banner: { js: '/* Generated from src/app.js. Run npm run build:offline after changing the game modules. */' },
  write: false,
});
const { text } = result.outputFiles[0];
if (process.argv.includes('--check')) {
  const checkedIn = await readFile(output, 'utf8').catch(error => {
    if (error.code !== 'ENOENT') throw error;
    return '';
  });
  if (checkedIn.replace(/\r\n/g, '\n') !== text) {
    console.error('The offline bundle needs rebuilding. Run npm run build:offline.');
    process.exitCode = 1;
  }
} else {
  await mkdir(new URL('.', output), { recursive: true });
  await writeFile(output, text);
}
