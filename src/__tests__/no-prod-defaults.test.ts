// @vitest-environment node
import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

/**
 * The image must not carry production addresses. It used to default every
 * CLOISTR_* runtime value and the VITE_* build values to *.cloistr.xyz, so a
 * deployment that forgot one (staging) silently talked to production. Now the
 * deployment (cloistr-config) must set them; unset, /config.js is served empty
 * and the page fails closed.
 */
const read = (name: string) => readFileSync(new URL(`../../${name}`, import.meta.url), 'utf8');
const dockerfile = read('Dockerfile');
const template = read('nginx.conf.template');

describe('no production defaults in the image', () => {
  it('names no cloistr.xyz host in the Dockerfile', () => {
    expect(dockerfile).not.toMatch(/cloistr\.xyz/);
  });

  it('gives no build arg a default value', () => {
    expect(dockerfile).not.toMatch(/^\s*ARG\s+VITE_[A-Z_]+=/m);
  });

  it('declares every ${CLOISTR_*} the template uses, empty', () => {
    const used = [...new Set([...template.matchAll(/\$\{(CLOISTR_[A-Z_]+)\}/g)].map((m) => m[1]))];
    expect(used.length).toBeGreaterThan(0);
    // Declared, because nginx's entrypoint substitutes only variables that
    // exist: an unset one would be served as the literal "${CLOISTR_...}".
    for (const name of used) expect(dockerfile).toMatch(new RegExp(`${name}=""`));
  });
});
