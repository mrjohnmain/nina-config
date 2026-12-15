import { cp, mkdir, stat } from 'node:fs/promises';
import { basename, extname, relative, resolve, sep } from 'node:path';

const compilableExtensions = new Set([
    '.js', '.mjs', '.cjs', '.jsx', '.ts', '.mts', '.cts', '.tsx', '.vue',
    '.css', '.scss', '.sass',
]);
const privateOrServerExtensions = new Set([
    '.php', '.phtml', '.phar', '.sh', '.bash', '.py', '.rb', '.pl',
    '.sql', '.ini', '.conf', '.log', '.lock', '.pem', '.key', '.p12', '.pfx', '.crt', '.cer',
    '.db', '.sqlite', '.sqlite3', '.bak', '.backup', '.orig', '.swp',
]);
const excludedDirectories = new Set(['.git', '.svn', 'node_modules']);

const copyDirectory = async (sourceRelative, destinationRelative, filter = () => true) => {
    const source = resolve(sourceRelative);
    const destination = resolve(destinationRelative);

    try {
        await stat(source);
    } catch {
        return;
    }

    await mkdir(destination, { recursive: true });
    await cp(source, destination, {
        recursive: true,
        force: true,
        filter: (sourcePath) => (
            !sourcePath.endsWith('.DS_Store')
            && !sourcePath.includes('/~$')
            && filter(sourcePath)
        ),
    });
};

const copyNonCompiledAssets = (sourceRoot) => (sourcePath) => {
    if (sourcePath === resolve(sourceRoot)) return true;

    const relativePath = relative(resolve(sourceRoot), sourcePath);
    const segments = relativePath.split(sep);
    const filename = basename(sourcePath);
    const extension = extname(sourcePath).toLowerCase();

    if (segments.some((segment) => excludedDirectories.has(segment) || segment.startsWith('.'))) {
        return false;
    }
    if (filename.startsWith('~$') || filename === '.env') return false;
    if (compilableExtensions.has(extension) || privateOrServerExtensions.has(extension)) return false;

    return true;
};

// Site-owned public files retain their existing root-relative URLs.
for (const directory of ['images', 'fonts', 'files']) {
    await copyDirectory(`resources/${directory}`, `public/${directory}`);
}

// Copy everything else in the local assets tree, preserving its relative paths.
// JS/CSS/Sass source files are bundled by Vite instead of being copied raw.
await copyDirectory(
    'resources/assets',
    'public/assets',
    copyNonCompiledAssets('resources/assets'),
);

const ninaPublic = 'public/vendor/mrjohnmain/nina';

// Legacy published js/css files are deliberately left in place during the
// migration so sites with older Blade layouts continue to work.

await copyDirectory(
    'vendor/mrjohnmain/nina/resources/images',
    `${ninaPublic}/images`,
);
await copyDirectory(
    'vendor/mrjohnmain/nina/resources/fonts',
    `${ninaPublic}/fonts`,
);
await copyDirectory(
    'vendor/mrjohnmain/nina/resources/assets',
    `${ninaPublic}/assets`,
    copyNonCompiledAssets('vendor/mrjohnmain/nina/resources/assets'),
);
await copyDirectory(
    'node_modules/@fortawesome/fontawesome-free/webfonts',
    `${ninaPublic}/webfonts`,
);

for (const directory of ['skins', 'plugins', 'icons', 'themes', 'models']) {
    await copyDirectory(
        `node_modules/tinymce/${directory}`,
        `${ninaPublic}/tinymce/${directory}`,
    );
}

console.info('Copied local and NINA static assets, Font Awesome webfonts and TinyMCE resources.');
