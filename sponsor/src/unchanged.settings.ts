// Settings as they were in use on 31 December 2026, with made-up ids and seeds (unchanged.test.ts).
// SPDX-License-Identifier: Apache-2.0

export const SETTINGS: Record<'preprodSponsor' | 'mainnetSponsor' | 'relay', Record<string, string>> = {
  preprodSponsor: {
    SPONSOR_SEED: '11'.repeat(32),
    SPONSOR_FORBIDDEN_ADDRESSES: 'mn_addr_preprod1deployer',
    VEILCORE_CONTRACT_ADDRESS: '9c7b69275e53acc38fcbebff93c53febe46a3898580c11fd2c4b923fc5efb7a3',
    PROOF_SERVER_URL: 'http://proof-server.railway.internal:6300',
    BLOCKFROST_PROJECT_ID: 'preprodTestProjectId123',
    STATE_DIR: '/data',
  },
  mainnetSponsor: {
    SPONSOR_NETWORK: 'mainnet',
    SPONSOR_SEED: '22'.repeat(32),
    SPONSOR_FORBIDDEN_ADDRESSES: 'mn_addr1deployer,mn_dust1deployer',
    VEILCORE_CONTRACT_ADDRESS: 'a04de0a2684f3713276325649540c7278ffd07cba8b014e7489844f319a02347',
    VEILCORE_CLAIMS_ADDRESS: 'ef763eb4ad1846b716dbfa90c00560a9a943ffb4d1fc638b0707df5adefd070d',
    PROOF_SERVER_URL: 'http://proof-server-ledger9.railway.internal:6300',
    BLOCKFROST_PROJECT_ID: 'mainnetTestProjectId123',
    STATE_DIR: '/data',
    REGISTRY_URL: 'https://registry.example',
    REGISTRY_OPERATOR_TOKEN: 'test-operator-token-0123456789abcdef',
    SPONSOR_STATUS_TOKEN: 'f'.repeat(64),
    DAILY_BUDGET_DUST: '50',
    MAX_FEE_DUST: '5',
    LIMIT_PER_NETWORK_DAY: '60',
    TRUST_PROXY_HOPS: '1',
  },
  relay: {
    RELAY_NETWORK: 'mainnet',
    BLOCKFROST_PROJECT_ID: 'mainnetTestProjectId123',
    ALLOWED_ORIGINS: 'https://veilcore.org,https://www.veilcore.org',
    TRUST_PROXY_HOPS: '1',
  },
};
