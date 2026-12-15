# NINA site configuration

This repository contains the shared Composer, npm, Vite and publishing workflow used by NINA-driven sites.
The site `init` script symlinks these files into the site root.

## Asset bundles

Every build prepares three stable entry points:

- `resources/js/nina-app.js` — NINA frontend JS and styles, optional site `resources/js/app.js`, and local assets not classified as admin.
- `resources/js/nina-admin.js` — NINA admin JS and styles, optional site `resources/js/admin.js`, and local assets classified as admin.
- `resources/js/nina-panel.js` — NINA's Vue admin pages. Sites cannot add to it, and NINA's own layout loads it.

The generated JavaScript entry points import the associated CSS/Sass files. Laravel's `@vite` directive therefore emits both the JS script and compiled CSS link. There is no need for separate CSS `@vite` calls.

Use these in layouts:

```blade
@vite('resources/js/nina-app.js')
```

and for the admin pages a site adds:

```blade
@vite('resources/js/nina-admin.js')
```

Site-specific entry files are optional. NINA's own app/admin entry files are always included when NINA is installed.

### Local asset conventions

- Supported JavaScript/TypeScript files under `resources/js/` and anywhere under `resources/assets/` are automatically included. `resources/js/app.js` and `resources/js/admin.js` are optional conventional entries. Files under an `admin/` directory, or named `admin.*`, go into the admin bundle; other files go into the app bundle.
- Non-partial CSS/Sass files under `resources/sass`, `resources/css` and anywhere under `resources/assets/` are automatically included. Files named `admin.*` or inside an `admin/` directory go into the admin bundle; other files go into the app bundle.
- Sass partials (filenames beginning with `_`) are not standalone entries, but can be imported by other Sass files. Use this naming convention for Sass modules that are already imported by an entry stylesheet.
- Other static files under `resources/assets/` are copied to `public/assets/`, retaining their relative paths. Server-side code, environment/configuration files, hidden directories and dependency directories are deliberately not published. Static files under NINA's `resources/assets/` are copied to `public/vendor/mrjohnmain/nina/assets/`.
- Site `resources/images`, `resources/fonts` and `resources/files` continue to be copied to their matching public directories. NINA images and fonts are copied under `public/vendor/mrjohnmain/nina/`.

Run `./compile` or `npm run build`; the entry files are generated automatically before Vite starts. When adding a brand-new asset while `npm run dev` is already running, restart the Vite process so the generated entry list is refreshed.

## Dependencies and lockfiles

The shared `package.json` is the authoritative npm dependency manifest for both NINA and the site. It includes the frontend dependencies declared by NINA's package manifest, so npm does not depend on a workspace symlink (npm ignores external symlinked workspace directories).

Each site retains its own `package-lock.json`. The compile script compares the shared manifest with the site's lockfile and refreshes the lock only when the dependency definitions have changed. It also removes the obsolete NINA npm-workspace lock entry left by older configurations before running `npm ci`. Commit the updated site lockfile after the build so subsequent deployments remain reproducible.

When adding or changing a frontend dependency in NINA's `package.json`, update the matching dependency in this shared `package.json` as part of the same change.

## Managed configuration checkout

New sites keep this repository as a normal Git checkout at `nina-config/`, not as a
Git submodule. The site's root Composer/npm/Vite/build files are symlinks into this
checkout. The checkout is ignored by the site's Git repository; its own Git history
is used for central configuration updates.

Run `./nina-config/init` for initial setup or to safely re-apply the managed links.
The script does not delete existing lockfiles or `node_modules`. On a first install
(with no Composer lockfile), it resolves the shared Composer manifest; subsequent
runs use `composer install` against the site's lockfile. Frontend dependencies and
assets are handled by `./compile`.

Database migrations are deliberately not run by Composer install/update hooks. Run
`php artisan migrate` explicitly when the site's database is ready.

## Local NINA package development

The `nina` CLI can create an ignored `composer.nina-dev.json` manifest and
`composer.nina-dev.lock` lockfile to use a local path checkout of the NINA package.
These files are deliberately separate from the normal site Composer manifest and
lockfile, so local development does not change the centrally managed production
configuration. Use `nina dev enable /absolute/path/to/nina` and `nina dev disable`.

