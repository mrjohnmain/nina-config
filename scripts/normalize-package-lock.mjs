import fs from 'node:fs';

const lockPath = 'package-lock.json';
if (!fs.existsSync(lockPath)) {
    process.exit(0);
}

const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
let changed = false;

// Older nina-config versions declared the Composer package as an npm
// workspace. Composer now supplies NINA through a path symlink, so remove the
// stale workspace record left behind by npm when the workspaces setting goes.
for (const packagePath of Object.keys(lock.packages ?? {})) {
    if (packagePath === 'vendor/mrjohnmain/nina' || packagePath.startsWith('vendor/mrjohnmain/nina/')) {
        delete lock.packages[packagePath];
        changed = true;
    }
}

if (lock.packages?.['']?.workspaces) {
    delete lock.packages[''].workspaces;
    changed = true;
}

if (changed) {
    fs.writeFileSync(lockPath, `${JSON.stringify(lock, null, 2)}\n`, 'utf8');
    console.info('[NINA npm] Removed obsolete NINA npm-workspace lock entries.');
}
