#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

const IGNORED_DIRS = new Set([
  'node_modules',
  'dist',
  'build',
  '.git',
  '.expo',
  'android',
  'ios',
  '__pycache__',
  '.venv',
  'venv',
  'data',
]);

const IGNORED_FILES = new Set(['bun.lock', 'package-lock.json', 'yarn.lock']);
const BINARY_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.ico', '.pdf', '.db', '.db-wal', '.db-shm', '.woff', '.woff2']);

const CATEGORIES = {
  reactNativeSource: { label: '1. React Native Application Source (mobile/src + App.tsx)', lines: 0, files: 0 },
  djangoBackendSource: { label: '2a. Django + MySQL Backend Source (backend/**/*.py)', lines: 0, files: 0 },
  expressWebBackend: { label: '2b. Express + SQLite Web Backend (server/, server.ts)', lines: 0, files: 0 },
  legacyWebFrontend: { label: '2c. Existing React Web Frontend (src/, index.html)', lines: 0, files: 0 },
  tests: { label: '3. Automated Tests (tests/, mobile/__tests__/, backend/**/test*)', lines: 0, files: 0 },
  documentation: { label: '4. Documentation (README.md, docs/)', lines: 0, files: 0 },
  configuration: { label: '5. Configuration & Dependencies (.json, .txt, .mjs, .env.example, etc.)', lines: 0, files: 0 },
};

function classify(relPath) {
  const norm = relPath.replace(/\\/g, '/');
  const base = path.basename(norm);

  if (
    norm.startsWith('tests/') ||
    norm.startsWith('mobile/__tests__/') ||
    norm.includes('.test.') ||
    norm.includes('.spec.') ||
    (norm.startsWith('backend/') && (base === 'tests.py' || norm.includes('/tests/')))
  ) {
    return 'tests';
  }
  if (norm === 'README.md' || norm.startsWith('docs/')) {
    return 'documentation';
  }
  if (
    norm.startsWith('mobile/src/') ||
    norm === 'mobile/App.tsx' ||
    norm === 'mobile/index.ts'
  ) {
    return 'reactNativeSource';
  }
  if (norm.startsWith('backend/') && norm.endsWith('.py')) {
    return 'djangoBackendSource';
  }
  if (norm === 'server.ts' || norm.startsWith('server/')) {
    return 'expressWebBackend';
  }
  if (norm.startsWith('src/') || norm === 'index.html') {
    return 'legacyWebFrontend';
  }
  return 'configuration';
}

function countFileLines(absPath) {
  const content = fs.readFileSync(absPath, 'utf8');
  if (!content.length) return 0;
  return content.split('\n').length;
}

function walk(dirRel = '') {
  const absDir = path.join(ROOT, dirRel);
  const entries = fs.readdirSync(absDir, { withFileTypes: true });
  for (const entry of entries) {
    const rel = dirRel ? path.join(dirRel, entry.name) : entry.name;
    if (entry.isDirectory()) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      walk(rel);
      continue;
    }
    if (!entry.isFile()) continue;
    if (IGNORED_FILES.has(entry.name)) continue;
    const ext = path.extname(entry.name).toLowerCase();
    if (BINARY_EXTS.has(ext)) continue;

    const key = classify(rel);
    const lines = countFileLines(path.join(ROOT, rel));
    CATEGORIES[key].files += 1;
    CATEGORIES[key].lines += lines;
  }
}

walk();

console.log('=== SmartLife Source Line Audit (Excluding node_modules, dist, data, lockfiles, binaries) ===\n');
let grandTotalFiles = 0;
let grandTotalLines = 0;

for (const item of Object.values(CATEGORIES)) {
  grandTotalFiles += item.files;
  grandTotalLines += item.lines;
  console.log(`${item.label.padEnd(68)} | ${String(item.files).padStart(4)} files | ${String(item.lines).padStart(7)} lines`);
}

console.log('-'.repeat(92));
console.log(`${'TOTAL MEASURED LINES'.padEnd(68)} | ${String(grandTotalFiles).padStart(4)} files | ${String(grandTotalLines).padStart(7)} lines`);
