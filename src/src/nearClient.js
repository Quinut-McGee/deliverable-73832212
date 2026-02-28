import { connect, keyStores, providers, KeyPair } from 'near-api-js';

const keyStore = new keyStores.InMemoryKeyStore();

const nearConfig = {
  networkId: 'mainnet',
  nodeUrl: process.env.NEAR_RPC,
  keyStore,
  chainId: 'mainnet',
  accountId: 'near',
};

const near = await connect(nearConfig);

export default near;
