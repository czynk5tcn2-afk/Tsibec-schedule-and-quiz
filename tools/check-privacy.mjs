import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const scanDirs = ['site', 'tools'];
const textExts = new Set(['.html', '.js', '.mjs', '.cjs', '.css', '.json', '.txt', '.md', '.webmanifest']);
const forbidden = ['REDACTED', 'REDACTED', 'REDACTED', 'REDACTED', 'REDACTED', 'REDACTED'];

const hits = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
      continue;
    }
    if (full === import.meta.filename || !textExts.has(path.extname(entry.name))) continue;
    const lines = fs.readFileSync(full, 'utf8').split(/\r?\n/);
    lines.forEach((line, idx) => {
      for (const word of forbidden) {
        if (line.toLowerCase().includes(word.toLowerCase())) {
          hits.push(`${path.relative(root, full)}:${idx + 1} 命中敏感词 "${word}"`);
        }
      }
    });
  }
}

for (const d of scanDirs) {
  const full = path.join(root, d);
  if (fs.existsSync(full)) walk(full);
}

if (hits.length > 0) {
  console.error(hits.join('\n'));
  process.exit(1);
}
console.log('隐私词检查通过：未发现私人域名或敏感信息。');
