import { mkdtemp, mkdir, copyFile, rm, rename, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
const directory = path.dirname(fileURLToPath(import.meta.url));
const staging = await mkdtemp(path.join(tmpdir(), 'sst-mac-'));
const output = path.resolve(directory, '../releases/desktop');
const version = JSON.parse(await readFile(path.join(directory, 'package.json'), 'utf8')).version;
const name = `SST-Administration-${version}-macOS-arm64.zip`;
try {
  await new Promise((resolve, reject) => {
    const child = spawn(path.join(directory, 'node_modules/.bin/electron-builder'), ['--mac','zip','--arm64',`--config.directories.output=${staging}`], { cwd: directory, stdio: 'inherit', env: process.env });
    child.on('error', reject); child.on('exit', code => code === 0 ? resolve() : reject(new Error(`Mac build exited ${code}`)));
  });
  await mkdir(output, { recursive: true });
  await copyFile(path.join(staging, name), path.join(output, `${name}.tmp`));
  await rename(path.join(output, `${name}.tmp`), path.join(output, name));
  console.log(`Distribución Mac: ${path.join(output, name)}. Extraer en Applications, fuera de carpetas sincronizadas.`);
} finally { await rm(staging, { recursive: true, force: true }); }
