// The one rule for credentials in an address (record-check/src/credentials.ts), used by the
// `partner-kit check` command to refuse an indexer address and by the kit's terminal scrubbing
// to hide what such an address carries. All values are test data.
// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { addressSecrets, carriesCredential } from '../src/credentials';
import { urlSecrets } from '../../src/terminal';

const KEY = 'testKeyValue0123456789';

describe('credentials in an address', () => {
  it('anything before "@", with or without a password or a scheme', () => {
    for (const a of [
      `https://${KEY}@indexer.example/api/v4/graphql`,
      `wss://${KEY}:@indexer.example/ws`,
      `https://user:${KEY}@indexer.example/g`,
      `${KEY}@indexer.example/g`,
      `//${KEY}@indexer.example/g`,
      // Forms the URL parser reads the same way (it takes any run of "/" or "\\" after the
      // scheme, and drops tabs and line breaks).
      `https:${KEY}@indexer.example/g`,
      `https:/${KEY}@indexer.example/g`,
      `https:///${KEY}@indexer.example/g`,
      `https:/\\${KEY}@indexer.example/g`,
      `https:\\\\${KEY}@indexer.example/g`,
      `wss:\\/${KEY}@indexer.example/ws`,
      `https://${KEY}\t@indexer.example/g`,
      `https://${KEY}\n@indexer.example/g`,
      `  https://${KEY}@indexer.example/g  `,
    ]) {
      expect(carriesCredential(a), a).toBe(true);
      expect(addressSecrets(a), a).toContain(KEY);
      expect(urlSecrets([a]), a).toContain(KEY);
    }
    // Nothing but "@" before the host: refused all the same, nothing to hide.
    expect(carriesCredential('https://@indexer.example/g')).toBe(true);
    expect(addressSecrets('https://@indexer.example/g')).toEqual([]);
    // A user name is hidden too: it can be the key itself, or name the account.
    expect(addressSecrets('https://alice:pw-0123456789@h.example/')).toEqual(['alice', 'pw-0123456789']);
    // An encoded key is found as written and decoded.
    expect(addressSecrets('https://a%2Bb%40c@h.example/')).toEqual(['a%2Bb%40c', 'a+b@c']);
  });

  it('parameter names with "-", "_" or neither, any case, and an "x-" in front', () => {
    for (const name of [
      'project_id',
      'project-id',
      'projectid',
      'PROJECT_ID',
      'Project-Id',
      'api_key',
      'api-key',
      'apikey',
      'x-api-key',
      'X-API-KEY',
      'x_api_key',
      'key',
      'token',
      'access_token',
      'access-token',
      'auth',
      'secret',
      'x-token',
      'api_token',
      'access_key',
      'auth-token',
      'client_secret',
      'password',
      'passwd',
      'pwd',
      'sig',
      'signature',
    ]) {
      for (const a of [
        `https://indexer.example/g?${name}=${KEY}`,
        `https://indexer.example/g?network=mainnet&${name}=${KEY}`,
        `https://indexer.example/g#${name}=${KEY}`,
        `indexer.example/g?${name}=${KEY}`,
        `${name}=${KEY}`,
      ]) {
        expect(carriesCredential(a), a).toBe(true);
        expect(addressSecrets(a), a).toEqual([KEY]);
      }
    }
    expect(addressSecrets(`https://h.example/?project%5Fid=${KEY}`)).toEqual([KEY]);
  });

  it('an ordinary address carries none', () => {
    for (const a of [
      'https://indexer.example/api/v4/graphql',
      'http://127.0.0.1:8088/api/v4/graphql',
      'https://indexer.example/g?network=mainnet&monkey=1&keys=2&tokenizer=3',
      'https://indexer.example/path@segment',
      'https://indexer.example/g?q=a@b',
      'http://localhost:8088/api/v4/graphql',
      'http://[::1]:8088/api/v4/graphql',
      'https://indexer.example/g?network=preprod&monkey=&keyring=&tokens=&signal=1&passage=2',
      'https://indexer.example/@scope/g',
      'not an address',
      '',
    ]) {
      expect(carriesCredential(a), a).toBe(false);
      expect(addressSecrets(a), a).toEqual([]);
    }
    // An empty value carries nothing to hide, and is not refused.
    expect(carriesCredential('https://indexer.example/g?project_id=')).toBe(false);
  });

  it('every user and password the URL parser itself reads is found', () => {
    for (const a of [
      `https:/${KEY}@indexer.example/g`,
      `https:\\${KEY}@indexer.example/g`,
      `https://${KEY}\t@indexer.example/g`,
      `https://user:${KEY}@indexer.example/g`,
    ]) {
      const u = new URL(a.replace(/[\t\n\r]/g, ''));
      for (const v of [u.username, u.password].filter((x) => x !== '')) {
        expect(addressSecrets(a), a).toContain(v);
        expect(urlSecrets([a]), a).toContain(v);
      }
      expect(addressSecrets(a), a).toContain(KEY);
    }
  });
});
