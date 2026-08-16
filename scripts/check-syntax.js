// Syntax-check every lib source file with `node --check` (cross-platform).
import { execFileSync } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** Recursively collect `.js` files under `dir`. */
function collect(dir) {
  const files = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) files.push(...collect(full));
    else if (entry.endsWith('.js')) files.push(full);
  }
  return files;
}

const files = collect('lib');
let failed = 0;
for (const file of files) {
  try {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
    console.log(`ok   ${file}`);
  } catch (error) {
    failed += 1;
    console.error(`fail ${file}`);
    console.error(error.stderr?.toString() ?? error.message);
  }
}
console.log(`\n${files.length - failed}/${files.length} files passed.`);
if (failed > 0) process.exit(1);
