import { describe, expect, it } from 'vitest';
import { bitgo, getNetwork, type Chain } from '../composables/network';
import {
  BTC_WARN_VBYTES, estimateSignedSize, measureTx, sizeLimit,
} from '../composables/txSize';
import { txSizeStats } from '../utils';

// Build and really sign an m-of-n spend, the same way BuildTx/SignTx do.
function signedPair(chain: Chain, m: number, n: number, inputs: number) {
  const network = getNetwork(chain, false);
  const keys = Array.from({ length: n }, (_, i) => (
    bitgo.ECPair.makeRandom({ network, rng: () => Buffer.alloc(32, i + 1) })));
  const script = bitgo.script.multisig.output.encode(
    m,
    keys.map((k) => k.getPublicKeyBuffer()),
  );
  const output = chain === 'bitcoin'
    ? bitgo.script.witnessScriptHash.output.encode(bitgo.crypto.sha256(script))
    : bitgo.script.scriptHash.output.encode(bitgo.crypto.hash160(script));
  const txb = new bitgo.TransactionBuilder(network, 1000);
  if (chain === 'flux') {
    txb.setVersion(4);
    txb.setVersionGroupId(0x892F2085);
  }
  for (let i = 0; i < inputs; i += 1) txb.addInput('ab'.repeat(32), i);
  txb.addOutput(output, 5000);
  const unsigned = txb.buildIncomplete().toHex();
  const signer = bitgo.TransactionBuilder.fromTransaction(
    bitgo.Transaction.fromHex(unsigned, network),
    network,
  );
  for (let i = 0; i < inputs; i += 1) {
    keys.slice(0, m).forEach((key) => signer.sign(
      i,
      key,
      chain === 'flux' ? script : '',
      bitgo.Transaction.SIGHASH_ALL,
      10000,
      chain === 'bitcoin' ? script : '',
    ));
  }
  return { unsigned, signed: signer.build().toHex(), shape: { m, n, scriptLength: script.length } };
}

describe('estimateSignedSize', () => {
  const cases: [Chain, number, number, number][] = [
    ['flux', 2, 3, 5], ['flux', 1, 1, 2], ['flux', 3, 5, 3], ['flux', 5, 9, 2],
    ['bitcoin', 2, 3, 5], ['bitcoin', 1, 1, 2], ['bitcoin', 3, 5, 3], ['bitcoin', 5, 9, 2],
  ];
  it.each(cases)('%s %i-of-%i with %i inputs bounds the real size', (chain, m, n, inputs) => {
    const { unsigned, signed, shape } = signedPair(chain, m, n, inputs);
    const real = measureTx(signed, chain, false);
    const estimate = estimateSignedSize(unsigned, chain, false, shape);
    // Signatures vary by a couple of bytes; never under, never more than 3 over each.
    const slack = 3 * m * inputs;
    expect(estimate.bytes).toBeGreaterThanOrEqual(real.bytes);
    expect(estimate.bytes - real.bytes).toBeLessThanOrEqual(slack);
    expect(estimate.relay).toBeGreaterThanOrEqual(real.relay);
    expect(estimate.relay - real.relay).toBeLessThanOrEqual(slack);
  });
});

describe('size limits', () => {
  it('discounts witness data on bitcoin only', () => {
    const btc = measureTx(signedPair('bitcoin', 2, 3, 2).signed, 'bitcoin', false);
    expect(btc.relay).toBeLessThan(btc.bytes);
    const flux = measureTx(signedPair('flux', 2, 3, 2).signed, 'flux', false);
    expect(flux.relay).toBe(flux.bytes);
  });

  it('counts oversized transactions by relay size', () => {
    const txs = [{ bytes: 250_000, relay: BTC_WARN_VBYTES }, { bytes: 250_000, relay: BTC_WARN_VBYTES + 1 }];
    expect(txSizeStats(txs, sizeLimit('bitcoin').value).oversized).toBe(1);
    expect(txSizeStats(txs, sizeLimit('flux').value).oversized).toBe(0);
  });
});
