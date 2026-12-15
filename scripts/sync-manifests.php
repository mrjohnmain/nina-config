<?php

declare(strict_types=1);

$root = dirname(__DIR__, 2);
$config = $root . '/nina-config';
$replaceExisting = in_array('--replace-existing', $argv, true);

/** Create a relative symlink to a centrally managed file. */
function ensureManagedLink(string $root, string $source, string $name, bool $replaceExisting): void
{
    $target = $root . '/' . $name;
    $link = $source . '/' . $name;

    if (!is_file($link)) {
        throw new RuntimeException("Central configuration file is missing: {$link}");
    }

    if (is_link($target)) {
        $current = readlink($target);
        if ($current === 'nina-config/' . $name && realpath($target) === realpath($link)) {
            return;
        }
        if (!unlink($target)) {
            throw new RuntimeException("Could not replace managed symlink: {$target}");
        }
    } elseif (file_exists($target)) {
        if (!$replaceExisting) {
            throw new RuntimeException("Refusing to replace existing site file {$target}; back it up and rerun with --replace-existing.");
        }
        if (!unlink($target)) {
            throw new RuntimeException("Could not replace existing site file: {$target}");
        }
    }

    if (!symlink('nina-config/' . $name, $target)) {
        throw new RuntimeException("Could not create managed symlink: {$target}");
    }
}

try {
    foreach (['composer.json', 'package.json', 'vite.config.js'] as $name) {
        ensureManagedLink($root, $config, $name, $replaceExisting);
    }

    echo "[NINA] composer.json, package.json and vite.config.js now link to nina-config.
";
    echo "[NINA] composer.lock and package-lock.json remain site-local.
";
} catch (Throwable $exception) {
    fwrite(STDERR, '[NINA] ' . $exception->getMessage() . "\n");
    exit(1);
}
