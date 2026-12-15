import { defineConfig } from 'vite';
import laravel from 'laravel-vite-plugin';
import vue from '@vitejs/plugin-vue';
import fs from 'node:fs';
import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';

const root = process.cwd();
const ninaPackage = path.resolve(root, 'vendor/mrjohnmain/nina');
const ninaSource = fs.existsSync(ninaPackage) ? fs.realpathSync(ninaPackage) : ninaPackage;
const ninaSass = path.join(ninaPackage, 'resources/assets/sass');

export default defineConfig({
    // Static files are copied explicitly by scripts/copy-static-assets.mjs.
    publicDir: false,

    plugins: [
        laravel({
            input: [
                'resources/js/nina-app.js',
                'resources/js/nina-admin.js',
                'resources/js/nina-panel.js',
            ],
            refresh: [
                'resources/views/**',
                'resources/js/**',
                'resources/sass/**',
                'resources/css/**',
                'resources/assets/**',
                'vendor/mrjohnmain/nina/resources/views/**',
                'vendor/mrjohnmain/nina/resources/assets/**',
            ],
        }),
        // For NINA's admin area
        vue(),
        tailwindcss(),
    ],

    resolve: {
        dedupe: ['jquery', 'vue'],
        // NINA's imports resolve from the site's node_modules, even when NINA is symlinked in.
        preserveSymlinks: true,
    },

    server: {
        fs: {
            allow: [root, ninaSource, path.resolve(root, 'node_modules')],
        },
        watch: {
            followSymlinks: true,
        },
    },

    css: {
        preprocessorOptions: {
            scss: {
                loadPaths: [
                    path.resolve(root, 'node_modules'),
                    path.resolve(root, 'resources/sass'),
                    path.resolve(root, 'resources/assets/sass'),
                    ninaSass,
                ],
                quietDeps: true,
            },
        },
        postcss: {
            plugins: [],
        },
    },

    build: {
        copyPublicDir: false,
        target: 'esnext',
        sourcemap: false,
        manifest: 'manifest.json',
        assetsInlineLimit: 0,
        rollupOptions: {
            external: [/^\/fonts\//],
        },
    },
});
