import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const skipDirs = new Set(['.git', '.wrangler', 'node_modules']);
const textExts = new Set(['.html', '.js', '.mjs', '.cjs', '.css', '.json', '.jsonc', '.txt', '.md', '.webmanifest', '.svg', '.yml', '.yaml', '.ts', '.env']);
// 禁用词放在本地文件 tools/privacy-words.local.txt（每行一个，# 开头为注释），已加入 .gitignore，不上传。
const wordsFile = path.join(import.meta.dirname, 'privacy-words.local.txt');
const forbidden = fs.existsSync(wordsFile)
  ? fs.readFileSync(wordsFile, 'utf8').split(/\r?\n/).map(w => w.trim()).filter(w => w && !w.startsWith('#'))
  : [];
if (forbidden.length === 0) {
  console.warn('提示：没找到 tools/privacy-words.local.txt，跳过禁用词检查，只查本机路径和邮箱。');
}
const userPathRe = /\/Users\/[A-Za-z0-9._-]+/;
const emailRe = /\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g;
const ignoredEmailRe = /(?:@example\.(?:com|org|net)$|noreply)/i;

const hits = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!skipDirs.has(entry.name)) walk(full);
      continue;
    }
    if (full === import.meta.filename || full === wordsFile || !textExts.has(path.extname(entry.name))) continue;
    const lines = fs.readFileSync(full, 'utf8').split(/\r?\n/);
    lines.forEach((line, idx) => {
      const rel = path.relative(root, full);
      for (const word of forbidden) {
        if (line.toLowerCase().includes(word.toLowerCase())) {
          hits.push(`${rel}:${idx + 1} 命中敏感词 "${word}"`);
        }
      }
      if (userPathRe.test(line)) {
        hits.push(`${rel}:${idx + 1} 命中本机路径`);
      }
      for (const m of line.matchAll(emailRe)) {
        if (!ignoredEmailRe.test(m[0])) {
          hits.push(`${rel}:${idx + 1} 命中邮箱 "${m[0]}"`);
        }
      }
    });
  }
}

walk(root);

if (hits.length > 0) {
  console.error(hits.join('\n'));
  process.exit(1);
}
console.log('隐私词检查通过：未发现私人域名或敏感信息。');
