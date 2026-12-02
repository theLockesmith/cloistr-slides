import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { resolveServiceAddresses } from './serviceAddresses'
import { RuntimeConfigError } from '@cloistr/collab-common/config'

/**
 * Why this test exists.
 *
 * This app decided its relay in App.tsx, its file host from a literal in
 * SlideEditor.tsx, and its signer not at all (the shared auth provider fell
 * back to a hardcoded production default). A staging deployment of this image
 * would have uploaded to the production file host and signed in against the
 * production signer.
 *
 * resolveServiceAddresses is the single place that decision now happens. The
 * assertions below are the app's half of the done criteria: production
 * unchanged, and a staging environment reaching no production host.
 */
const GLOBAL = '__CLOISTR_CONFIG__'


function setRuntimeConfig(value: unknown): void {
  ;(globalThis as any).window = { [GLOBAL]: value }
}

/**
 * "Production" means a cloistr.xyz host that is NOT under the staging
 * subdomain. Parse the host rather than matching a substring: staging hosts
 * legitimately end with cloistr.xyz.
 */
function isProductionHost(value: string): boolean {
  const host = new URL(value).hostname
  return host.endsWith('cloistr.xyz') && !host.endsWith('.staging.cloistr.xyz')
}

beforeEach(() => {
  delete (globalThis as any).window
})

afterEach(() => {
  delete (globalThis as any).window
})

describe('with no runtime configuration', () => {
  // Fail closed (@cloistr/collab-common 0.9): no /config.js means no address
  // at all, never a silent fallback to production.
  it('refuses to resolve any address instead of using production', () => {
    expect(() => resolveServiceAddresses()).toThrow(RuntimeConfigError)
  })

  it('names every value that is missing', () => {
    let error: unknown
    try {
      resolveServiceAddresses()
    } catch (e) {
      error = e
    }
    expect((error as RuntimeConfigError).keys).toEqual([
      'relayUrl',
      'blossomUrl',
      'discoveryUrl',
      'signerUrl',
      'environment',
    ])
  })
})

describe('with a staging runtime configuration', () => {
  const staging = {
    relayUrl: 'wss://relay.staging.cloistr.xyz',
    blossomUrl: 'https://files.staging.cloistr.xyz',
    signerUrl: 'https://signer.staging.cloistr.xyz',
    discoveryUrl: 'https://discover.staging.cloistr.xyz',
    environment: 'staging',
  }

  it('follows the relay it was given', () => {
    setRuntimeConfig(staging)
    expect(resolveServiceAddresses().relayUrl).toBe(staging.relayUrl)
  })

  it('follows the file host it was given', () => {
    setRuntimeConfig(staging)
    expect(resolveServiceAddresses().blossomUrl).toBe(staging.blossomUrl)
  })

  it('follows the signer it was given', () => {
    setRuntimeConfig(staging)
    expect(resolveServiceAddresses().signerUrl).toBe(staging.signerUrl)
  })

  it('follows the discovery host it was given', () => {
    setRuntimeConfig(staging)
    expect(resolveServiceAddresses().discoveryUrl).toBe(staging.discoveryUrl)
  })

  it('reaches NO production host at all', () => {
    setRuntimeConfig(staging)
    const resolved = resolveServiceAddresses()
    for (const value of [
      resolved.relayUrl,
      resolved.blossomUrl,
      resolved.signerUrl,
      resolved.discoveryUrl,
    ]) {
      expect(isProductionHost(value), `${value} resolves to a production host`).toBe(false)
    }
  })

  it('reports staging as the environment', () => {
    setRuntimeConfig(staging)
    expect(resolveServiceAddresses().environment).toBe('staging')
  })
})

describe('partial configuration', () => {
  it('refuses a partial configuration, naming what is missing, instead of filling the rest from production', () => {
    setRuntimeConfig({ relayUrl: 'wss://relay.staging.cloistr.xyz' })
    expect(() => resolveServiceAddresses()).toThrow(
      /blossomUrl, discoveryUrl, signerUrl, environment/,
    )
  })

  it('treats an empty value as missing, because unset variables substitute to empty strings', () => {
    setRuntimeConfig({
      relayUrl: '',
      blossomUrl: 'https://files.staging.cloistr.xyz',
      discoveryUrl: 'https://discover.staging.cloistr.xyz',
      signerUrl: '',
      environment: 'staging',
    })
    expect(() => resolveServiceAddresses()).toThrow(/relayUrl, signerUrl/)
  })
})
