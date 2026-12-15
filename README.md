# NINA shared site configuration

This repository is the single centrally maintained configuration source for NINA-driven Laravel sites. It owns the shared Composer/npm dependency definitions, Vite configuration, build scripts and static asset publishing workflow.

All sites should use the remote repository's default branch. Do not pin individual sites to separate `nina-config` branches or tags. Run `nina update` to fast-forward a site's managed checkout and apply central changes.

## Repository responsibilities

- `composer.json` — shared PHP requirements and Composer configuration.
- `package.json` — shared frontend dependencies and build scripts.
- `vite.config.js` — shared Laravel/Vite/Vue/Tailwind configuration.
- `compile`, `publish`, `init` — site setup and build entry points.
- `scripts/prepare-vite-entries.mjs` — generates stable NINA app/admin/panel entry points.
- `scripts/copy-static-assets.mjs` — publishes site and NINA static assets.
- `scripts/ensure-package-lock.mjs`, `scripts/normalize-package-lock.mjs` — maintain per-site npm lockfiles.
- `scripts/sync-manifests.php` — generates local Composer/npm manifests from the shared definitions while preserving site-specific extra dependencies and the site's selected NINA package constraint.

## Site manifest model

The root `composer.json` and `package.json` are generated local files, not symlinks. This is deliberate:

- Each site can select its own `mrjohnmain/nina` release or development branch through `nina.json`.
- Extra site-specific Composer and npm dependencies can be retained.
- Shared dependency changes still originate in this repository and are applied by `nina update`.
- Each site retains its own `composer.lock` and `package-lock.json`.

Do not edit a site's generated root manifests as the durable source of configuration. Add shared dependency changes here; use `nina.json` for the site's NINA package constraint. A site's additional dependency requirements are retained in its local generated manifest when it is synchronised.

## Frontend bundles

Every build prepares three stable entry points:

- `resources/js/nina-app.js` — NINA frontend JS/styles and optional site app assets.
- `resources/js/nina-admin.js` — NINA admin JS/styles and optional site admin assets.
- `resources/js/nina-panel.js` — NINA's Vue admin pages.

Use the app entry in layouts:

```blade
@vite('resources/js/nina-app.js')
```

The admin entry is optional for site layouts:

```blade
@vite('resources/js/nina-admin.js')
```

The generated entries import their associated CSS/Sass, so a separate CSS `@vite` call is not required.

### Local asset conventions

- Supported JavaScript/TypeScript files under `resources/js/` and `resources/assets/` are automatically included.
- `resources/js/app.js` and `resources/js/admin.js` are optional conventional entries.
- Files under an `admin/` directory or named `admin.*` go into the admin bundle; other files go into the app bundle.
- Non-partial CSS/Sass files under `resources/sass`, `resources/css` and `resources/assets` are included. Sass partials (filenames beginning with `_`) are imported by entry stylesheets rather than emitted as independent entries.
- Other static files under `resources/assets/` are copied to `public/assets/`. Site images/fonts/files and NINA images/fonts are copied to their documented public locations by the publishing script.

Run `./compile` or `npm run build`. Generated entry files are refreshed before Vite starts. Restart the Vite process after adding a brand-new asset while `npm run dev` is running.

## CSS and Tailwind

The shared frontend supports Tailwind CSS v4. The npm manifest includes `tailwindcss` and `@tailwindcss/vite`, and the shared Vite configuration loads the Tailwind Vite plugin. A site stylesheet can use:

```css
@import 'tailwindcss';
```

The Vite plugin handles Tailwind processing; do not add a separate PostCSS Tailwind plugin unless a future central configuration change explicitly requires it.

## Dependencies and lockfiles

This repository is the source of truth for shared Composer and npm dependency definitions. When adding or changing a frontend dependency in the NINA package's `package.json`, update the matching dependency here in the same change.

Each site keeps its own lockfiles. `compile` synchronises the npm lockfile when the shared dependency manifest changes, normalises obsolete NINA workspace entries, runs `npm ci`, builds the bundles and publishes static assets. Commit the resulting site `package-lock.json`.

Composer dependency changes are applied by `nina update`, which compares the old and new generated site manifest and updates affected direct packages plus their dependency graph. Each site's NINA package constraint is read from `nina.json` and is not overwritten by a shared config update.

## Managed checkout and setup

The installer clones this repository as a normal Git checkout at `nina-config/`, not as a Git submodule. The site's `vite.config.js`, `compile` and `publish` entry points are symlinks into the checkout. The checkout is ignored by the site's Git repository and has its own Git history.

Run:

```bash
nina init
```

The init script generates the local manifests, creates managed links, installs Composer/npm dependencies and builds assets. It never runs database migrations. Run `php artisan migrate` explicitly when the database is ready.

## NINA package version selection

The shared configuration version is not independently selected per site: all sites follow the remote default branch. The NINA Laravel package itself is selected per site in `nina.json`, for example:

```json
{
    "schema": 1,
    "package": {
        "constraint": "dev-main"
    },
    "config": {
        "policy": "remote-default-branch"
    }
}
```

Use `nina package set '^1.2'` or `nina package set 'dev-develop'` to change the site's package constraint. Commit `nina.json` and the resulting `composer.lock` together.

## Database migrations

Database migrations are deliberately not run by Composer install/update hooks or by the shared init/build scripts. Run them explicitly after configuring the site's database.
