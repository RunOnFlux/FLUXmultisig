// Transaction size helpers that need to parse transactions (utils.ts stays
// free of bitgo). Two measures matter: raw bytes, which is what we display,
// and the size that nodes compare to their relay limit. For bitcoin the latter
// is virtual size, because segwit witness data is discounted by 4.

import { bitgo, getNetwork, type Chain } from './network';
import { listRedeemScriptsFor } from './redeemScriptStore';
import { hexByteSize, TX_SIZE_WARN_BYTES, type TxSize } from '../utils';

// Bitcoin Core's standardness limit: 400,000 weight units.
export const BTC_WARN_VBYTES = 100_000;

export function sizeLimit(chain: Chain): { value: number; label: string } {
  return chain === 'bitcoin'
    ? { value: BTC_WARN_VBYTES, label: '100 kvB' }
    : { value: TX_SIZE_WARN_BYTES, label: `${TX_SIZE_WARN_BYTES / 1024} KB` };
}

export function measureTx(hex: string, chain: Chain, isTestnet: boolean): TxSize {
  const bytes = hexByteSize(hex);
  if (chain !== 'bitcoin') return { bytes, relay: bytes };
  try {
    const tx = bitgo.Transaction.fromHex(hex, getNetwork(chain, isTestnet));
    return { bytes, relay: tx.virtualSize() };
  } catch (_e) {
    return { bytes, relay: bytes };
  }
}

export interface MultisigShape { m: number; n: number; scriptLength: number }

// Compressed keys: OP_m, n * (push + 33 bytes), OP_n, OP_CHECKMULTISIG.
export const DEFAULT_MULTISIG: MultisigShape = { m: 2, n: 3, scriptLength: 3 + 3 * 34 };

// Find the m-of-n behind an address from the user's saved scripts, if any.
export function savedMultisigFor(
  address: string,
  chain: Chain,
  isTestnet: boolean,
): MultisigShape | null {
  const network = getNetwork(chain, isTestnet);
  for (const saved of listRedeemScriptsFor(chain, isTestnet)) {
    try {
      const script = Buffer.from(saved.script, 'hex');
      const output = chain === 'bitcoin'
        ? bitgo.script.witnessScriptHash.output.encode(bitgo.crypto.sha256(script))
        : bitgo.script.scriptHash.output.encode(bitgo.crypto.hash160(script));
      if (bitgo.address.fromOutputScript(output, network) === address.trim()) {
        const { m, pubKeys } = bitgo.script.multisig.output.decode(script);
        return { m, n: pubKeys.length, scriptLength: script.length };
      }
    } catch (_e) {
      // Not a usable multisig script; keep looking.
    }
  }
  return null;
}

const varIntSize = (n: number): number => {
  if (n < 0xfd) return 1;
  return n <= 0xffff ? 3 : 5;
};

const pushOpcodeSize = (n: number): number => {
  if (n < 0x4c) return 1;
  return n <= 0xff ? 2 : 3;
};

// Push/length byte + DER signature + sighash byte. Low-S signatures are at
// most 72 bytes, so this is an upper bound that is usually a byte or so high.
const SIGNATURE_SIZE = 1 + 72;

// Size once fully signed. `hex` must be unsigned.
export function estimateSignedSize(
  hex: string,
  chain: Chain,
  isTestnet: boolean,
  { m, scriptLength }: MultisigShape,
): TxSize {
  const base = hexByteSize(hex);
  const inputs = bitgo.Transaction.fromHex(hex, getNetwork(chain, isTestnet)).ins.length;
  if (chain === 'bitcoin') {
    // Segwit marker + flag, then per input: item count, empty dummy, sigs, script.
    const witness = 2 + inputs
      * (1 + 1 + m * SIGNATURE_SIZE + varIntSize(scriptLength) + scriptLength);
    return { bytes: base + witness, relay: Math.ceil(base + witness / 4) };
  }
  // scriptSig: OP_0, sigs, redeem script. Its length prefix replaces the
  // single zero byte of the unsigned input.
  const scriptSig = 1 + m * SIGNATURE_SIZE + pushOpcodeSize(scriptLength) + scriptLength;
  const bytes = base + inputs * (varIntSize(scriptSig) - 1 + scriptSig);
  return { bytes, relay: bytes };
}
