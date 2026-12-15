import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const manifestPath = 'package.json';
const lockPath = 'package-lock.json';
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

function stable(value) {
    if (Array.isArray(value)) return value.map(stable);
    if (value && typeof value === 'object') {
        return Object.fromEntries(
            Object.keys(value).sort().map((key) => [key, stable(value[key])]),
        );
    }
    return value;
}

function same(left, right) {
    return JSON.stringify(stable(left ?? {})) === JSON.stringify(stable(right ?? {}));
}

let lock = null;
if (fs.existsSync(lockPath)) {
    try {
        lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
    } catch {
        lock = null;
    }
}

const lockRoot = lock?.packages?.[''];
const fields = [
    'name',
    'dependencies',
    'devDependencies',
    'optionalDependencies',
    'peerDependencies',
    'engines',
    'workspaces',
];

const matches = Boolean(lockRoot) && fields.every((field) => (
    same(manifest[field], lockRoot[field])
));

if (matches) {
    console.info('[NINA npm] package-lock.json matches package.json.');
    process.exit(0);
}

console.info('[NINA npm] Updating package-lock.json to match the shared package.json.');
const result = spawnSync('npm', [
    'install',
    '--package-lock-only',
    '--ignore-scripts',
    '--no-audit',
    '--no-fund',
], { stdio: 'inherit' });

if (result.error) {
    console.error(`[NINA npm] Unable to run npm: ${result.error.message}`);
    process.exit(1);
}

process.exit(result.status ?? 1);
