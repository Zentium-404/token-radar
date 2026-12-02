import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSnapshot, buildRadar, boardIssue, dataScript } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));

function main() {
  const args = process.argv.slice(2);
  let inputPath = '/input';
  let outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--input' && args[i + 1]) {
      inputPath = args[++i];
    } else if (args[i] === '--output' && args[i + 1]) {
      outputDir = args[++i];
    }
  }

  let snapshotJson = '';
  try {
    if (readdirSync(inputPath, { withFileTypes: true }).length > 0) {
      const files = readdirSync(inputPath).filter(f => f.endsWith('.json'));
      if (files.length > 0) {
        snapshotJson = readFileSync(join(inputPath, files[0]), 'utf8');
      }
    } else {
      snapshotJson = readFileSync(inputPath, 'utf8');
    }
  } catch {
    try {
      snapshotJson = readFileSync(inputPath, 'utf8');
    } catch (e) {
      process.stderr.write(`Failed to read input: ${e}\n`);
      process.exit(1);
    }
  }

  const snapshot = parseSnapshot(snapshotJson);
  const radar = buildRadar(snapshot);
  const issue = boardIssue(snapshot, radar.rows);
  if (issue) {
    process.stderr.write(`${issue}\n`);
    process.exit(1);
  }

  mkdirSync(outputDir, { recursive: true });

  writeFileSync(join(outputDir, 'board.json'), JSON.stringify({ rows: radar.rows }) + '\n');
  writeFileSync(join(outputDir, 'data.js'), dataScript(radar));

  const copyRecursive = (src: string, dest: string) => {
    mkdirSync(dest, { recursive: true });
    const entries = readdirSync(src, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      const srcPath = join(src, entry.name);
      const destPath = join(dest, entry.name);
      if (entry.isDirectory()) {
        copyRecursive(srcPath, destPath);
      } else if (entry.isFile()) {
        writeFileSync(destPath, readFileSync(srcPath));
      }
    }
  };

  copyRecursive(join(__dirname, 'dashboard'), join(outputDir, 'dashboard'));
  copyRecursive(join(__dirname, 'screenshots'), join(outputDir, 'screenshots'));
  
  const shots = readdirSync(join(outputDir, 'screenshots')).filter(f => !f.startsWith('.'));
  if (shots.length < 3) {
    process.stderr.write(`Fewer than 3 screenshots found\n`);
    process.exit(1);
  }
  for (const s of shots) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,128}$/.test(s)) {
      process.stderr.write(`Invalid screenshot name: ${s}\n`);
      process.exit(1);
    }
  }

  const dossier = buildDossier(outputDir, {
    text_max_bytes: 65536,
    screenshots: { max: 4, max_bytes: 524288 },
    dashboard: { max_files: 400, max_bytes: 4194304 }
  });
  writeFileSync(join(outputDir, 'dossier.json'), Buffer.from(dossier).toString());

  process.stdout.write(`Protocols: ${snapshot.protocols.length}, Watchlist: ${snapshot.watchlist.length}, Board: ${radar.rows.length}, Early: ${radar.rows.length}, Live: ${radar.live.length}, Written: ${outputDir}\n`);
}

main();
