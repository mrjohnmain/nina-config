<?php

declare(strict_types=1);

$root = dirname(__DIR__, 2);
$config = $root . '/nina-config';
$statePath = $root . '/nina.json';

// All managed sites use the central NINA package branch. Legacy per-site
// selections in nina.json are deliberately ignored and normalised below.
$constraint = 'dev-main';

function readManifest(string $path): array
{
    if (!is_file($path)) {
        return [];
    }

    $data = json_decode((string) file_get_contents($path), true);
    if (!is_array($data)) {
        throw new RuntimeException("Invalid JSON: {$path}");
    }

    return $data;
}

function mergeRequirements(array $base, array $local): array
{
    foreach (['require', 'require-dev'] as $section) {
        $base[$section] ??= [];
        foreach (($local[$section] ?? []) as $name => $version) {
            // Central requirements win. Preserve only genuinely site-specific
            // packages; never let an old generated manifest override config.
            if (!array_key_exists($name, $base[$section])) {
                $base[$section][$name] = $version;
            }
        }
        ksort($base[$section]);
    }

    if (isset($local['repositories']) && is_array($local['repositories'])) {
        $base['repositories'] ??= [];
        $known = array_map(static fn ($repository) => json_encode($repository), $base['repositories']);
        foreach ($local['repositories'] as $repository) {
            if (!in_array(json_encode($repository), $known, true)) {
                $base['repositories'][] = $repository;
            }
        }
    }

    return $base;
}

function writeJson(string $path, array $data): void
{
    $json = json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
    if ($json === false || file_put_contents($path, $json . "\n") === false) {
        throw new RuntimeException("Could not write {$path}");
    }
}

try {
    $composerSource = readManifest($config . '/composer.json');
    $composerLocal = readManifest($root . '/composer.json');
    $composer = mergeRequirements($composerSource, $composerLocal);
    $composer['require']['mrjohnmain/nina'] = $constraint;

    $composerPath = $root . '/composer.json';
    if (is_link($composerPath) && !unlink($composerPath)) {
        throw new RuntimeException('Could not replace the composer.json symlink');
    }
    writeJson($composerPath, $composer);

    $packageSource = readManifest($config . '/package.json');
    $packageLocal = readManifest($root . '/package.json');
    foreach (['dependencies', 'devDependencies'] as $section) {
        $packageSource[$section] ??= [];
        foreach (($packageLocal[$section] ?? []) as $name => $version) {
            if (!array_key_exists($name, $packageSource[$section])) {
                $packageSource[$section][$name] = $version;
            }
        }
        ksort($packageSource[$section]);
    }

    $packagePath = $root . '/package.json';
    if (is_link($packagePath) && !unlink($packagePath)) {
        throw new RuntimeException('Could not replace the package.json symlink');
    }
    writeJson($packagePath, $packageSource);

    $state = readManifest($statePath);
    $state['schema'] = 1;
    $state['package'] = array_merge($state['package'] ?? [], ['constraint' => $constraint]);
    $state['config'] = array_merge($state['config'] ?? [], ['policy' => 'remote-default-branch']);
    writeJson($statePath, $state);

    echo "[NINA] Site Composer/npm manifests synchronised with central configuration (NINA: dev-main).\n";
} catch (Throwable $exception) {
    fwrite(STDERR, '[NINA] ' . $exception->getMessage() . "\n");
    exit(1);
}
