import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const generatedDirectory = path.resolve(root, 'resources/js');
const ninaAssets = path.resolve(root, 'vendor/mrjohnmain/nina/resources/assets');

const exists = (file) => fs.existsSync(file) && fs.statSync(file).isFile();
const supportedJavaScript = /\.(?:js|mjs|cjs|ts|mts|cts|jsx|tsx)$/i;
const supportedStyles = /\.(?:css|scss|sass)$/i;
const excludedDirectories = new Set(['.git', '.svn', 'node_modules']);

function walk(directory) {
    if (!fs.existsSync(directory)) return [];

    return fs.readdirSync(directory, { withFileTypes: true })
        .sort((a, b) => a.name.localeCompare(b.name))
        .flatMap((entry) => {
            const absolute = path.join(directory, entry.name);
            if (entry.isDirectory()) {
                if (entry.name.startsWith('.') || excludedDirectories.has(entry.name)) return [];
                return walk(absolute);
            }
            if (entry.isFile()) return [absolute];
            return [];
        });
}

function isAdminAsset(file, baseDirectory) {
    const relative = path.relative(baseDirectory, file).split(path.sep);
    const basename = path.basename(file, path.extname(file)).toLowerCase();
    return relative.some((part) => part.toLowerCase() === 'admin') || basename === 'admin';
}

function importStatement(file) {
    let relative = path.relative(generatedDirectory, file).split(path.sep).join('/');
    if (!relative.startsWith('.')) relative = `./${relative}`;
    return `import ${JSON.stringify(relative)};`;
}

function uniqueExisting(files) {
    return [...new Set(files.map((file) => path.resolve(file)))].filter(exists);
}

function collectSiteJavaScript(bundle) {
    const explicitEntry = path.resolve(root, `resources/js/${bundle}.js`);
    const localDirectories = [
        path.resolve(root, 'resources/js'),
        path.resolve(root, 'resources/assets'),
    ];
    const localFiles = localDirectories.flatMap((directory) => (
        walk(directory)
            .filter((file) => supportedJavaScript.test(file))
            .filter((file) => !/\.d\.(?:ts|mts|cts)$/i.test(file))
            .filter((file) => !/\.old\.[^.]+$/i.test(file))
            .filter((file) => !['nina-app.js', 'nina-admin.js', 'nina-panel.js'].includes(path.basename(file)))
            .filter((file) => file !== explicitEntry)
            .filter((file) => isAdminAsset(file, directory) === (bundle === 'admin'))
    ));

    return uniqueExisting([explicitEntry, ...localFiles]);
}

// A stylesheet imported by another relies on what that one defines, so cannot be its own entry.
function importedStyles(files) {
    const imported = new Set();

    for (const file of files) {
        const source = fs.readFileSync(file, 'utf8').replace(/^\s*\/\/.*$/gm, '');

        for (const [, list] of source.matchAll(/@(?:import|use|forward)\s+([^;\n]+)/g)) {
            for (const [, target] of list.matchAll(/['"]([^'"]+)['"]/g)) {
                const { dir, name, ext } = path.parse(path.resolve(path.dirname(file), target));

                for (const extension of ext ? [ext] : ['.scss', '.sass', '.css']) {
                    imported.add(path.join(dir, `${name}${extension}`));
                }
            }
        }
    }

    return imported;
}

function collectSiteStyles(bundle) {
    const directories = [
        path.resolve(root, 'resources/sass'),
        path.resolve(root, 'resources/css'),
        path.resolve(root, 'resources/assets'),
    ];
    const imported = importedStyles(directories.flatMap(walk).filter((file) => supportedStyles.test(file)));

    const files = directories.flatMap((directory) => (
        walk(directory).filter((file) => {
            if (!supportedStyles.test(file)) return false;
            if (path.basename(file).startsWith('_') || imported.has(file)) return false;
            return isAdminAsset(file, directory) === (bundle === 'admin')
                || path.basename(file, path.extname(file)).toLowerCase() === bundle;
        })
    ));

    return uniqueExisting(files);
}

function collectNinaStyles(bundle) {
    const sassDirectory = path.join(ninaAssets, 'sass');
    const files = fs.existsSync(sassDirectory)
        ? fs.readdirSync(sassDirectory, { withFileTypes: true })
            .filter((entry) => entry.isFile())
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((entry) => path.join(sassDirectory, entry.name))
            .filter((file) => supportedStyles.test(file))
            .filter((file) => !path.basename(file).startsWith('_'))
            .filter((file) => isAdminAsset(file, sassDirectory) === (bundle === 'admin'))
        : [];

    return uniqueExisting(files);
}

if (!exists(path.join(ninaAssets, 'js', 'app.js')) || !exists(path.join(ninaAssets, 'js', 'admin.js'))) {
    throw new Error(
        'NINA frontend assets were not found at vendor/mrjohnmain/nina/resources/assets. '
        + 'Install NINA with Composer before building.',
    );
}

fs.mkdirSync(generatedDirectory, { recursive: true });

for (const bundle of ['app', 'admin']) {
    const ninaJavaScript = path.join(ninaAssets, 'js', `${bundle}.js`);
    const siteJavaScript = collectSiteJavaScript(bundle);
    const ninaStyles = collectNinaStyles(bundle);
    const siteStyles = collectSiteStyles(bundle);

    // NINA establishes shared libraries and behaviour first; site code and styles
    // follow so a site can extend or override the platform defaults.
    const imports = [
        ninaJavaScript,
        ...siteJavaScript,
        ...ninaStyles,
        ...siteStyles,
    ];

    const contents = [
        `// Generated by nina-config/scripts/prepare-vite-entries.mjs. Do not edit.`,
        ...uniqueExisting(imports).map(importStatement),
        '',
    ].join('\n');

    fs.writeFileSync(path.join(generatedDirectory, `nina-${bundle}.js`), contents, 'utf8');
    console.info(`[NINA Vite] Prepared ${bundle} bundle (${siteJavaScript.length} site JS, ${siteStyles.length} site styles).`);
}

// NINA's Vue admin pages, which sites cannot add to, so that they are the same everywhere.
// Older versions of NINA have none, but Vite still needs the entry.
const panel = path.join(ninaAssets, 'js', 'panel', 'panel.js');

fs.writeFileSync(path.join(generatedDirectory, 'nina-panel.js'), [
    '// Generated by nina-config/scripts/prepare-vite-entries.mjs. Do not edit.',
    ...uniqueExisting([panel]).map(importStatement),
    '',
].join('\n'), 'utf8');
