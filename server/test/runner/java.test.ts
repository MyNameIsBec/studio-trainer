import { chmodSync, mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, expect, test } from 'vitest';
import { resolveJavaBin } from '../../src/runner/sandbox.ts';

const base = mkdtempSync(join(tmpdir(), 'so-java-'));
afterAll(() => rmSync(base, { recursive: true, force: true }));

function exe(path: string): void {
  writeFileSync(path, '#!/bin/sh\n');
  chmodSync(path, 0o755);
}
const dir = (...p: string[]): string => { const d = join(base, ...p); mkdirSync(d, { recursive: true }); return d; };

// shims/: java e javac sono symlink a un "mise" che sta altrove (come i shim di mise)
const miseDir = dir('mise-bin'); exe(join(miseDir, 'mise'));
const shims = dir('shims');
symlinkSync(join(miseDir, 'mise'), join(shims, 'java'));
symlinkSync(join(miseDir, 'mise'), join(shims, 'javac'));
// jre/: solo java (come /usr/bin con il JRE 8 di sistema)
const jre = dir('jre'); exe(join(jre, 'java'));
// jdk/bin: java e javac; link/: solo un symlink a jdk/bin/java (come installs/java/latest)
const jdk = dir('jdk', 'bin'); exe(join(jdk, 'java')); exe(join(jdk, 'javac'));
const link = dir('link'); symlinkSync(join(jdk, 'java'), join(link, 'java'));
// noexec/: java e javac non eseguibili
const noexec = dir('noexec'); writeFileSync(join(noexec, 'java'), ''); writeFileSync(join(noexec, 'javac'), '');

test('resolveJavaBin: realpath di java e javac accanto, saltando shim e JRE', () => {
  expect(resolveJavaBin([shims, jre, noexec, link].join(':'))).toBe(realpathSync(jdk));
  expect(resolveJavaBin([jdk, jre].join(':'))).toBe(realpathSync(jdk));
});

test('resolveJavaBin: nessun JDK → null', () => {
  expect(resolveJavaBin([shims, jre, noexec, join(base, 'inesistente')].join(':'))).toBeNull();
  expect(resolveJavaBin('')).toBeNull();
});
