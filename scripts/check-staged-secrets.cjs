const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const files = execFileSync('git', ['diff','--cached','--name-only','--diff-filter=ACMR','-z'], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean);
const privatePasswords = [];
const pilot = path.join(root, '.local/cuentas-piloto.json');
if (fs.existsSync(pilot)) for (const account of JSON.parse(fs.readFileSync(pilot, 'utf8'))) if (account.password) privatePasswords.push(Buffer.from(account.password));
const violations = [];
for (const file of files) {
  if (/(^|\/)(\.local|\.wrangler|node_modules)(\/|$)|(^|\/)\.dev\.vars|\.(keystore|jks|p12)$|service-account[^/]*\.json$/i.test(file) || /(^|\/)\.env(?:\.|$)/.test(file) && !file.endsWith('.example')) { violations.push(file); continue; }
  const bytes = execFileSync('git', ['show', `:${file}`], { cwd: root, maxBuffer: 25 * 1024 * 1024 });
  const text = bytes.toString('utf8');
  if (/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/.test(text) || /\bgh[pousr]_[A-Za-z0-9]{30,}\b/.test(text) || privatePasswords.some(password => bytes.includes(password))) violations.push(file);
}
if (violations.length) {
  console.error('Commit blocked: review private material in these files (secret values omitted):\n'+[...new Set(violations)].join('\n'));
  process.exitCode = 1;
} else console.log(`Staged source checked: ${files.length} files; no detected private credentials.`);
