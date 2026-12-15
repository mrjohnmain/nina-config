<?php

declare(strict_types=1);

$root = dirname(__DIR__, 2);
$config = $root . '/nina-config';
$statePath = $root . '/nina.json';
$state = is_file($statePath) ? json_decode((string) file_get_contents($statePath), true) : [];
if (!is_array($state)) {
    fwrite(STDERR, "[NINA] Invalid nina.json\n");
    exit(1);
}
$constraint = $state['package']['constraint'] ?? 'dev-main';

function readManifest(string $path): array
{
    if (!is_file($path)) return [];
    $data = json_decode((string) file_get_contents($path), true);
    if (!is_array($data)) throw new RuntimeException("Invalid JSON: {$path}");
    return $data;
}

function mergeRequirements(array $base, array $local): array
{
    foreach (['require', 'require-dev'] as $section) {
        $base[$section] ??= [];
        foreach (($local[$section] ?? []) as $name => $version) {
            if (!array_key_exists($name, $base[$section])) $base[$section][$name] = $version;
        }
        ksort($base[$section]);
    }
    if (isset($local['repositories']) && is_array($local['repositories'])) {
        $base['repositories'] ??= [];
        $known = array_map(static fn ($r) => json_encode($r), $base['repositories']);
        foreach ($local['repositories'] as $repository) {
            if (!in_array(json_encode($repository), $known, true)) $base['repositories'][] = $repository;
        }
    }
    return $base;
}

try {
    $composerSource = readManifest($config . '/composer.json');
    $composerLocal = readManifest($root . '/composer.json');
    $composer = mergeRequirements($composerSource, $composerLocal);
    $composer['require']['mrjohnmain/nina'] = $constraint;
    if (is_link($root . '/composer.json')) unlink($root . '/composer.json');
    if (file_put_contents($root . '/composer.json', json_encode($composer, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) . "\n") === false) {
        throw new RuntimeException('Could not write site composer.json');
    }

    $packageSource = readManifest($config . '/package.json');
    $packageLocal = readManifest($root . '/package.json');
    foreach (['dependencies', 'devDependencies'] as $section) {
        $packageSource[$section] ??= [];
        foreach (($packageLocal[$section] ?? []) as $name => $version) {
            if (!array_key_exists($name, $packageSource[$section])) $packageSource[$section][$name] = $version;
        }
        ksort($packageSource[$section]);
    }
    if (is_link($root . '/package.json')) unlink($root . '/package.json');
    if (file_put_contents($root . '/package.json', json_encode($packageSource, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) . "\n") === false) {
        throw new RuntimeException('Could not write site package.json');
    }

    if (!is_file($statePath)) {
        $state = [
            'schema' => 1,
            'package' => ['constraint' => 'dev-main'],
            'config' => ['policy' => 'remote-default-branch'],
        ];
        file_put_contents($statePath, json_encode($state, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) . "\n");
    }
    echo "[NINA] Site Composer/npm manifests synchronised with central configuration.\n";
} catch (Throwable $e) {
    fwrite(STDERR, '[NINA] ' . $e->getMessage() . "\n");
    exit(1);
}
