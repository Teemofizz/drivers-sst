// Runs development commands in a real visible Terminal window on this Mac.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const quote = value => `'${String(value).replaceAll("'", "'\\''")}'`;
async function main() {
  const [label, argument, filename] = process.argv.slice(2);
  const command = argument === '--file' ? fs.readFileSync(path.resolve(root, filename), 'utf8') : argument;
  if (!label || !command) throw new Error('Usage: node scripts/visible-terminal.cjs LABEL SHELL_COMMAND');
  const directory = path.join(root, '.local/terminal'); fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  const id = `${Date.now()}-${label.replace(/[^a-z0-9-]/gi, '-').slice(0, 35)}`;
  const log = path.join(directory, `${id}.log`), status = path.join(directory, `${id}.status`), file = path.join(directory, `${id}.command`);
  const script = `#!/bin/zsh\ncd ${quote(root)}\nprintf '\\033]0;SST · ${label.replace(/[^a-zA-Z0-9 -]/g,'')}\\007'\nexec > >(tee ${quote(log)}) 2>&1\nprintf '%s\\n' ${quote(`SST · ${label}`)}\nset -x\n(\nset -e\n${command}\n)\nresult=$?\nset +x\nprintf '%s' "$result" > ${quote(status)}\nprintf '\\nProceso finalizado. Código: %s\\n' "$result"\n`;
  fs.writeFileSync(file, script, { mode: 0o700 });
  const opened = spawnSync('open', ['-a','Terminal',file]); if (opened.status) throw new Error('Could not open Terminal.');
  const deadline = Date.now() + 45 * 60 * 1000;
  while (!fs.existsSync(status)) {
    if (Date.now() > deadline) throw new Error('Terminal task did not finish within 45 minutes.');
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  await new Promise(resolve => setTimeout(resolve, 250));
  process.stdout.write(fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : 'No output.');
  process.exitCode = Number(fs.readFileSync(status, 'utf8')) || 0;
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
