// One rule for what in a host name could be a key, written twice (the sponsor is deployed on its
// own, without scripts/): the two must always agree.
// SPDX-License-Identifier: Apache-2.0
import { expect, it } from 'vitest';
import { hostSecrets as shared } from '../../scripts/v2/midnight-endpoints.mjs';
import { hostSecrets } from './config.js';

it('the sponsor and the command-line tools hide the same parts of a host name', () => {
  const hosts = [
    'midnightgraphql1qqsecret0123.midnight-mainnet.midnight-graphql-m1.dmtr.host',
    'AbCdEf12.provider.example',
    'abc.provider.co.uk',
    'a1b2c3d4e5f6-us-east-1.rpc.provider.example',
    'justlettersjustlettersjust.provider.example',
    'midnight-mainnet.blockfrost.io',
    'indexer.example.org',
    'veilcore-indexer-relay-production.up.railway.app',
    'localhost',
    '127.0.0.1',
    '[::1]',
    'provider.example.',
    'v4.m1.node-1.provider.example',
  ];
  for (const h of hosts) expect(new Set(shared(h)), h).toEqual(new Set(hostSecrets(h)));
  expect(hostSecrets(hosts[0])).toContain('midnightgraphql1qqsecret0123');
  expect(hostSecrets('midnight-mainnet.midnight-graphql-m1.dmtr.host')).toEqual([]);
});
