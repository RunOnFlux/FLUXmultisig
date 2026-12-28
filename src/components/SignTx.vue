<template>
  <section class="panel">
    <header class="panel__head">
      <span class="panel__num">06</span>
      <h2 class="panel__title">
        Sign transaction
      </h2>
      <button
        class="section-clear"
        type="button"
        title="Clear this section"
        @click="clear"
      >
        <span class="section-clear__glyph">↺</span>
        <span>Clear</span>
      </button>
    </header>
    <p class="panel__desc">
      Sign a transaction from a multisig address with your private key.
      <span class="muted">(Fee is 0 satoshis on Flux.)</span>
    </p>
    <div class="panel__body">
      <div class="field">
        <label class="field__label">My private key</label>
        <div class="input-wrap">
          <input
            v-model="signedTx.privatekey"
            :type="showPrivateKey ? 'text' : 'password'"
            class="input"
          >
          <button
            class="btn btn--ghost btn--micro"
            @click="$emit('toggle-show-private-key')"
          >
            {{ showPrivateKey ? 'Hide' : 'Show' }}
          </button>
        </div>
      </div>
      <div class="field">
        <div class="field__head">
          <label class="field__label">My multisig {{ chain === 'flux' ? 'redeem script' : 'witness script' }}</label>
          <div class="field__head-actions">
            <button
              v-if="matchedSaved"
              class="match-chip"
              type="button"
              :title="`Loaded from saved: ${matchedSaved.label} — click to open library`"
              @click="libraryOpen = !libraryOpen"
            >
              <span class="match-chip__dot" />
              <span class="match-chip__from">using</span>
              <span class="match-chip__name">{{ matchedSaved.label }}</span>
            </button>
            <button
              v-else-if="isValidRedeem"
              class="save-now-btn"
              type="button"
              title="Save this redeem script to your local library"
              @click="saveCurrentScript"
            >
              <span class="save-now-btn__glyph">+</span>
              <span>Save now</span>
            </button>
            <button
              class="ab-toggle"
              :class="{ 'ab-toggle--open': libraryOpen }"
              :aria-pressed="libraryOpen"
              :aria-label="libraryOpen ? 'Hide saved scripts' : 'Show saved scripts'"
              type="button"
              @click="libraryOpen = !libraryOpen"
            >
              <svg
                class="ab-toggle__icon"
                viewBox="0 0 16 16"
                width="13"
                height="13"
                fill="none"
                stroke="currentColor"
                stroke-width="1.2"
                stroke-linecap="square"
                stroke-linejoin="miter"
                aria-hidden="true"
              >
                <rect
                  x="3"
                  y="2"
                  width="10.5"
                  height="12"
                />
                <line
                  x1="3"
                  y1="5"
                  x2="5.2"
                  y2="5"
                />
                <line
                  x1="3"
                  y1="8"
                  x2="5.2"
                  y2="8"
                />
                <line
                  x1="3"
                  y1="11"
                  x2="5.2"
                  y2="11"
                />
                <line
                  x1="7"
                  y1="6"
                  x2="11.5"
                  y2="6"
                />
                <line
                  x1="7"
                  y1="9"
                  x2="11.5"
                  y2="9"
                />
              </svg>
              <span class="ab-toggle__label">Saved</span>
              <span
                v-if="savedScripts.length"
                class="ab-toggle__count"
              >{{ savedScripts.length }}</span>
            </button>
          </div>
        </div>
        <textarea
          v-model="signedTx.redeemScript"
          :aria-label="chain === 'flux' ? 'Redeem Script' : 'Witness Script'"
          class="textarea"
          rows="3"
        />
        <transition name="lib-fade">
          <div
            v-if="libraryOpen"
            class="lib"
          >
            <div class="lib__head">
              <span class="lib__title">
                <span class="lib__bar" />
                My saved scripts
              </span>
              <span class="lib__count">
                <strong>{{ savedScripts.length }}</strong>
                <span class="lib__count-unit">{{ savedScripts.length === 1 ? 'saved' : 'saved' }}</span>
              </span>
            </div>
            <div
              v-if="!savedScripts.length"
              class="lib__empty"
            >
              <span class="lib__empty-mark">·</span>
              No saved scripts yet. Save the redeem script above to recall it later.
            </div>
            <ul
              v-else
              class="lib__list"
            >
              <li
                v-for="r in savedScripts"
                :key="r.id"
                class="lib__row"
                :class="{ 'lib__row--active': matchedSaved && matchedSaved.id === r.id }"
                tabindex="0"
                role="button"
                :aria-pressed="matchedSaved && matchedSaved.id === r.id"
                @click="loadById(r.id)"
                @keydown.enter.prevent="loadById(r.id)"
                @keydown.space.prevent="loadById(r.id)"
              >
                <span class="lib__mark" />
                <span class="lib__label">{{ r.label }}</span>
                <span
                  v-if="r.address"
                  class="lib__addr"
                >{{ truncateAddress(r.address) }}</span>
                <span
                  v-else
                  class="lib__addr lib__addr--bare"
                >{{ shortScript(r.script) }}</span>
                <button
                  class="lib__del"
                  :aria-label="`Delete ${r.label}`"
                  @click.stop="deleteById(r.id)"
                >
                  ×
                </button>
              </li>
            </ul>
            <div class="lib__foot">
              <button
                class="lib__save"
                :disabled="!isValidRedeem"
                @click="saveCurrentScript"
              >
                <span class="lib__save-glyph">{{ matchedSaved ? '✎' : '+' }}</span>
                <span>{{ matchedSaved ? `Rename ${matchedSaved.label}` : 'Save current' }}</span>
              </button>
              <span
                v-if="!isValidRedeem && !savedScripts.length"
                class="lib__hint"
              >paste a valid redeem script above</span>
              <span
                v-else-if="!isValidRedeem"
                class="lib__hint"
              >current script invalid</span>
            </div>
          </div>
        </transition>
      </div>
      <div class="field">
        <div class="field__head">
          <label class="field__label">Transaction to sign</label>
          <button
            class="link-btn"
            type="button"
            :disabled="importing"
            @click="importToSignField"
          >
            <span class="link-btn__glyph">↥</span>
            <span>{{ importing ? 'Importing…' : 'Import from file' }}</span>
            <span class="link-btn__ext">.json / .json.gz</span>
          </button>
        </div>
        <textarea
          v-model="signedTx.rawtx"
          aria-label="Transaction to sign"
          class="textarea"
          rows="4"
        />
        <div
          v-if="hexError"
          class="field__error"
        >
          {{ hexError }}
        </div>
        <div
          v-if="importError"
          class="field__error"
        >
          Import failed: {{ importError }}
        </div>
      </div>
      <div
        v-if="signatureStatus.length"
        class="sig-status"
      >
        <div class="sig-status__head">
          Signatures present
        </div>
        <div
          v-for="(g, i) in signatureStatusGroups"
          :key="i"
          class="sig-status__row"
        >
          <span class="sig-status__label">{{ groupLabel(g) }}</span>
          <template v-if="g.status.valid">
            <span class="sig-status__count">
              <strong>{{ g.status.sigs }}</strong> / {{ g.status.threshold }} of {{ g.status.pubkeys }}
            </span>
            <span
              v-if="g.status.sigs >= g.status.threshold"
              class="sig-status__complete"
            >✓ complete</span>
            <span
              v-else
              class="sig-status__hint"
            >{{ g.status.threshold - g.status.sigs }} more needed</span>
          </template>
          <span
            v-else
            class="sig-status__err"
          >unparseable</span>
        </div>
      </div>
      <div class="actions">
        <button
          class="btn btn--primary"
          :disabled="loading"
          @click="sign"
        >
          {{ actionLabel }}<span
            v-if="loading"
            class="dots"
          />
        </button>
        <button
          v-if="signedTxList.length && signedComplete"
          class="btn btn--primary"
          type="button"
          title="Send the signed transaction to the Finalise step"
          @click="sendToFinalise"
        >
          Finalise →
        </button>
      </div>
      <ProgressBar
        v-if="loading && progress.total > 1"
        :current="progress.current"
        :total="progress.total"
      />
      <div
        v-if="signedTx.hex"
        class="alert alert--err"
      >
        {{ signedTx.hex }}
      </div>
      <div
        v-if="signNotice"
        class="alert alert--warn"
      >
        {{ signNotice }}
      </div>
      <div
        v-if="signedTxList.length === 1"
        class="kv"
      >
        <div class="kv__row">
          <span class="kv__label">Signed transaction</span>
          <code class="kv__val">{{ truncateHex(signedTxList[0]) }}</code>
          <button
            class="btn btn--ghost btn--micro"
            @click="copyToClipboard(signedTxList[0])"
          >
            Copy
          </button>
        </div>
        <div
          v-if="signedSignatureStatus.length && signedSignatureStatus[0].valid"
          class="kv__row"
        >
          <span class="kv__label">Signatures</span>
          <span class="sig-status__count">
            <strong>{{ signedSignatureStatus[0].sigs }}</strong> / {{ signedSignatureStatus[0].threshold }} of {{ signedSignatureStatus[0].pubkeys }}
          </span>
          <span
            v-if="signedSignatureStatus[0].sigs >= signedSignatureStatus[0].threshold"
            class="sig-status__complete"
          >✓ complete</span>
          <span
            v-else
            class="sig-status__hint"
          >{{ signedSignatureStatus[0].threshold - signedSignatureStatus[0].sigs }} more needed</span>
        </div>
        <div class="kv__row tx-size">
          <span class="kv__label">Size</span>
          <span
            class="tx-size__val"
            :class="{ 'tx-size__val--warn': signedSizeStats.oversized > 0 }"
          >{{ formatBytes(signedSizeStats.max) }}</span>
        </div>
        <div class="kv__row">
          <span class="kv__label">Export</span>
          <button
            class="btn btn--ghost btn--micro"
            @click="exportSignedJson"
          >
            JSON
          </button>
          <button
            class="btn btn--ghost btn--micro"
            @click="exportSignedGzip"
          >
            .json.gz
          </button>
        </div>
      </div>
      <div
        v-if="signedTxList.length > 1"
        class="multi"
      >
        <div class="tx-size tx-size--multi">
          <span>Avg size <strong>{{ formatBytes(signedSizeStats.avg) }}</strong></span>
          <span>Max <strong>{{ formatBytes(signedSizeStats.max) }}</strong></span>
          <span>Total <strong>{{ formatBytes(signedSizeStats.total) }}</strong></span>
          <span
            v-if="signedSizeStats.oversized"
            class="tx-size__warn"
          >⚠ {{ signedSizeStats.oversized }} over {{ sizeLimit.label }}</span>
        </div>
        <div class="export-row">
          <button
            class="btn btn--primary"
            @click="copyToClipboard(JSON.stringify(signedTxList))"
          >
            Copy all as JSON array
          </button>
          <button
            class="btn btn--ghost"
            @click="exportSignedJson"
          >
            Export JSON
          </button>
          <button
            class="btn btn--ghost"
            @click="exportSignedGzip"
          >
            Export .json.gz
          </button>
        </div>
        <details class="expand">
          <summary class="expand__summary">
            <span class="expand__chevron">›</span>
            {{ signedTxList.length }} signed transactions
            <span class="expand__hint">click to expand</span>
          </summary>
          <div class="expand__body">
            <div
              v-for="(hex, index) in signedTxList"
              :key="index"
              class="kv__row"
            >
              <span class="kv__label">Tx {{ index }}</span>
              <code class="kv__val">{{ truncateHex(hex) }}</code>
              <span
                class="tx-size__val"
                :class="{ 'tx-size__val--warn': txSizes[index].relay > sizeLimit.value }"
              >{{ formatBytes(txSizes[index].bytes) }}</span>
              <button
                class="btn btn--ghost btn--micro"
                @click="copyToClipboard(hex)"
              >
                Copy
              </button>
            </div>
          </div>
        </details>
      </div>
    </div>
  </section>
</template>

<script lang="ts">
import { defineComponent, type PropType } from 'vue';
import axios from 'axios';
import ProgressBar from './ProgressBar.vue';
import {
  bitgo,
  getNetwork,
  type Chain,
  utxoEndpoint,
  normalizeUtxo,
} from '../composables/network';
import { copyToClipboard } from '../composables/copyToast';
import { downloadBlob, gzipBlob, timestampSlug } from '../composables/download';
import { pickFile, readTextFromFile, normalizeTxImport } from '../composables/upload';
import {
  listRedeemScriptsFor,
  saveRedeemScript,
  removeRedeemScript,
  findByScript,
  type SavedRedeemScript,
} from '../composables/redeemScriptStore';
import {
  truncateHex,
  isValidHex,
  formatBytes,
  txSizeStats,
  type TxSize,
  type TxSizeStats,
} from '../utils';
import { measureTx, sizeLimit } from '../composables/txSize';

function reverseHex(hex: string): string {
  return Buffer.from(hex, 'hex').reverse().toString('hex');
}

interface SignState { rawtx: string; privatekey: string; redeemScript: string; hex: string }
type Phase = 'fetching' | 'signing' | '';
interface Progress { current: number; total: number; phase: Phase }
interface SigStatus { sigs: number; threshold: number; pubkeys: number; valid: boolean }
interface SigStatusGroup { start: number; end: number; status: SigStatus }
interface FetchResult { values: Map<string, number>; spendable: boolean[]; missing: string[] }
interface Data {
  signedTx: SignState;
  signedTxList: string[];
  signNotice: string;
  loading: boolean;
  progress: Progress;
  storeRev: number;
  importing: boolean;
  importError: string;
  libraryOpen: boolean;
}

export default defineComponent({
  name: 'SignTx',
  components: { ProgressBar },
  props: {
    chain: { type: String as PropType<Chain>, required: true },
    isTestnet: { type: Boolean, required: true },
    showPrivateKey: { type: Boolean, required: true },
  },
  emits: ['toggle-show-private-key', 'send-to-finalise'],
  data(): Data {
    return {
      signedTx: {
        rawtx: '', privatekey: '', redeemScript: '', hex: '',
      },
      signedTxList: [],
      signNotice: '',
      loading: false,
      progress: { current: 0, total: 0, phase: '' },
      storeRev: 0,
      importing: false,
      importError: '',
      libraryOpen: false,
    };
  },
  computed: {
    actionLabel(): string {
      if (!this.loading) return 'Sign';
      const verb = this.progress.phase === 'fetching' ? 'Fetching utxos' : 'Signing';
      if (this.progress.total > 1) return `${verb} ${this.progress.current}/${this.progress.total}`;
      return verb;
    },
    signatureStatus(): SigStatus[] {
      const raw = (this.signedTx.rawtx || '').trim();
      if (!raw) return [];
      let txs: string[] = [raw];
      if (raw.startsWith('[')) {
        try {
          const arr = JSON.parse(raw);
          if (!Array.isArray(arr)) return [];
          txs = arr;
        } catch (_e) {
          return [];
        }
      }
      return this.analyzeSigStatus(txs);
    },
    signedSignatureStatus(): SigStatus[] {
      if (!this.signedTxList.length) return [];
      return this.analyzeSigStatus(this.signedTxList);
    },
    signedComplete(): boolean {
      // True only when every signed tx has reached its signature threshold.
      const list = this.signedSignatureStatus;
      if (!list.length) return false;
      return list.every((s) => s.valid && s.sigs >= s.threshold);
    },
    savedScripts(): SavedRedeemScript[] {
      // read storeRev so this recomputes after save/delete
      const rev = this.storeRev;
      return rev >= 0 ? listRedeemScriptsFor(this.chain, this.isTestnet) : [];
    },
    matchedSaved(): SavedRedeemScript | undefined {
      const rev = this.storeRev;
      if (rev < 0) return undefined;
      const rs = (this.signedTx.redeemScript || '').trim();
      if (!rs) return undefined;
      return findByScript(rs, this.chain, this.isTestnet);
    },
    isValidRedeem(): boolean {
      const rs = (this.signedTx.redeemScript || '').trim();
      if (!rs) return false;
      try {
        const decoded = bitgo.script.multisig.output.decode(Buffer.from(rs, 'hex'));
        return !!decoded && Array.isArray(decoded.pubKeys);
      } catch (_e) {
        return false;
      }
    },
    signatureStatusGroups(): SigStatusGroup[] {
      const list = this.signatureStatus;
      if (!list.length) return [];
      const key = (s: SigStatus): string => `${s.valid}|${s.sigs}|${s.threshold}|${s.pubkeys}`;
      const groups: SigStatusGroup[] = [];
      let start = 0;
      for (let i = 1; i <= list.length; i += 1) {
        if (i === list.length || key(list[i]) !== key(list[start])) {
          groups.push({ start, end: i - 1, status: list[start] });
          start = i;
        }
      }
      return groups;
    },
    txSizes(): TxSize[] {
      return this.signedTxList.map((hex) => measureTx(hex, this.chain, this.isTestnet));
    },
    sizeLimit() {
      return sizeLimit(this.chain);
    },
    signedSizeStats(): TxSizeStats {
      return txSizeStats(this.txSizes, this.sizeLimit.value);
    },
    hexError(): string {
      const raw = (this.signedTx.rawtx || '').trim();
      if (!raw) return '';
      if (raw.startsWith('[')) {
        try {
          const arr = JSON.parse(raw);
          if (!Array.isArray(arr)) return 'Expected JSON array of hex strings';
          if (!arr.every((s) => isValidHex(s))) return 'Array contains invalid hex';
          return '';
        } catch (_e) {
          return 'Invalid JSON array';
        }
      }
      return isValidHex(raw) ? '' : 'Invalid hex';
    },
  },
  methods: {
    copyToClipboard,
    truncateHex,
    formatBytes,
    analyzeSigStatus(txs: string[]): SigStatus[] {
      const rs = (this.signedTx.redeemScript || '').trim();
      if (!rs) return [];
      let threshold = 0;
      let pubkeys = 0;
      try {
        const decoded = bitgo.script.multisig.output.decode(Buffer.from(rs, 'hex'));
        if (!decoded || !Array.isArray(decoded.pubKeys)) return [];
        threshold = decoded.m;
        pubkeys = decoded.pubKeys.length;
      } catch (_e) {
        return [];
      }
      const network = getNetwork(this.chain, this.isTestnet);
      const results: SigStatus[] = [];
      txs.forEach((txHex) => {
        try {
          const tx = bitgo.Transaction.fromHex(txHex, network);
          const inputSigCounts: number[] = [];
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          tx.ins.forEach((input: any) => {
            let count = 0;
            if (this.chain === 'bitcoin') {
              // Segwit: witness is `[<empty>, sig1, sig2, ..., witnessScript]`
              const witness = input.witness || [];
              const middle = witness.slice(1, -1);
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              count = middle.filter((b: any) => b && b.length > 0).length;
            } else {
              // P2SH multisig scriptSig: `OP_0 sig1 sig2 ... redeemScript`
              const decompiled = bitgo.script.decompile(input.script);
              if (decompiled && decompiled.length >= 2) {
                const middle = decompiled.slice(1, -1);
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                count = middle.filter((item: any) => Buffer.isBuffer(item) && item.length > 1).length;
              }
            }
            inputSigCounts.push(count);
          });
          // Worst-case across inputs — they all must reach threshold.
          const sigs = inputSigCounts.length ? Math.min(...inputSigCounts) : 0;
          results.push({
            sigs, threshold, pubkeys, valid: true,
          });
        } catch (_e) {
          results.push({
            sigs: 0, threshold, pubkeys, valid: false,
          });
        }
      });
      return results;
    },
    loadById(id: string): void {
      const found = this.savedScripts.find((r) => r.id === id);
      if (found) this.signedTx.redeemScript = found.script;
    },
    deleteById(id: string): void {
      const target = this.savedScripts.find((r) => r.id === id);
      if (!target) return;

      if (!window.confirm(`Delete saved script "${target.label}"?`)) return;
      removeRedeemScript(id);
      this.storeRev += 1;
    },
    truncateAddress(addr: string): string {
      if (!addr || addr.length <= 14) return addr;
      return `${addr.slice(0, 7)}…${addr.slice(-5)}`;
    },
    shortScript(script: string): string {
      if (!script) return '';
      return `${script.slice(0, 6)}…${script.slice(-4)}`;
    },
    async importToSignField(): Promise<void> {
      this.importError = '';
      this.importing = true;
      try {
        const file = await pickFile();
        if (!file) return;
        const text = await readTextFromFile(file);
        this.signedTx.rawtx = normalizeTxImport(text);
      } catch (e) {
        this.importError = e instanceof Error ? e.message : String(e);
      } finally {
        this.importing = false;
      }
    },
    saveCurrentScript() {
      const script = (this.signedTx.redeemScript || '').trim();
      if (!script) return;
      const existing = findByScript(script, this.chain, this.isTestnet);
      const suggested = existing ? existing.label : '';

      const label = window.prompt(
        'Label for this redeem script:\n\n'
        + 'Note: this is saved only in this browser\'s local storage. '
        + 'Always keep an external backup of your redeem script — '
        + 'clearing browser data will delete it from here.',
        suggested,
      );
      if (!label) return;
      saveRedeemScript({
        label: label.trim(),
        script,
        chain: this.chain,
        isTestnet: this.isTestnet,
      });
      this.storeRev += 1;
    },
    exportFilename(ext: string): string {
      const env = this.isTestnet ? 'testnet' : 'mainnet';
      return `signed-tx-${this.chain}-${env}-${timestampSlug()}.${ext}`;
    },
    exportSignedJson() {
      if (!this.signedTxList.length) return;
      const payload = JSON.stringify(this.signedTxList, null, 2);
      downloadBlob(
        new Blob([payload], { type: 'application/json' }),
        this.exportFilename('json'),
      );
    },
    async exportSignedGzip() {
      if (!this.signedTxList.length) return;
      const payload = JSON.stringify(this.signedTxList);
      const blob = await gzipBlob(payload);
      downloadBlob(blob, this.exportFilename('json.gz'));
    },
    sendToFinalise(): void {
      if (!this.signedTxList.length) return;
      // A single tx goes across as bare hex; multiples as a JSON array —
      // the Finalise step accepts either form.
      const payload = this.signedTxList.length === 1
        ? this.signedTxList[0]
        : JSON.stringify(this.signedTxList);
      this.$emit('send-to-finalise', payload);
    },
    clear(): void {
      this.signedTx = {
        rawtx: '', privatekey: '', redeemScript: '', hex: '',
      };
      this.signedTxList = [];
      this.signNotice = '';
      this.loading = false;
      this.progress = { current: 0, total: 0, phase: '' };
      this.importing = false;
      this.importError = '';
      this.libraryOpen = false;
    },
    groupLabel(g: SigStatusGroup): string {
      if (this.signatureStatus.length <= 1) return '';
      if (g.start === g.end) return `Tx ${g.start}`;
      return `Tx ${g.start} - Tx ${g.end}`;
    },
    deriveMultisigAddress(): string {
      const network = getNetwork(this.chain, this.isTestnet);
      const script = Buffer.from((this.signedTx.redeemScript || '').trim(), 'hex');
      const scriptPubKey = this.chain === 'flux'
        ? bitgo.script.scriptHash.output.encode(bitgo.crypto.hash160(script))
        : bitgo.script.witnessScriptHash.output.encode(bitgo.crypto.sha256(script));
      return bitgo.address.fromOutputScript(scriptPubKey, network);
    },
    async fetchInputValues(txs: string[]): Promise<FetchResult> {
      const network = getNetwork(this.chain, this.isTestnet);
      const address = this.deriveMultisigAddress();
      const url = utxoEndpoint(this.chain, this.isTestnet, address);
      const res = await axios.get(url);
      const values = new Map<string, number>();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      res.data.forEach((x: any) => {
        const u = normalizeUtxo(this.chain, x);
        values.set(u.txid + u.vout, u.satoshis);
      });

      // For each tx, mark spendable iff every one of its inputs is in /utxo.
      // Missing inputs mean the output is already spent (or the redeem script
      // doesn't match), so the broadcast would fail — skip the tx instead.
      const spendable: boolean[] = [];
      const missing: string[] = [];
      txs.forEach((txHex) => {
        const tx = bitgo.Transaction.fromHex(txHex, network);
        let ok = true;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        tx.ins.forEach((input: any) => {
          const txid = reverseHex(input.hash.toString('hex'));
          const key = txid + input.index;
          if (!values.has(key)) {
            ok = false;
            missing.push(`${txid}:${input.index}`);
          }
        });
        spendable.push(ok);
      });
      return { values, spendable, missing };
    },
    async signAllLocally(txs: string[], values: Map<string, number>): Promise<string[]> {
      const network = getNetwork(this.chain, this.isTestnet);
      const hashType = bitgo.Transaction.SIGHASH_ALL;
      let keyPair;
      try {
        keyPair = bitgo.ECPair.fromWIF(this.signedTx.privatekey, network);
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        if (/checksum/i.test(msg)) throw new Error('Invalid private key checksum', { cause: e });
        throw e;
      }
      const out: string[] = [];
      for (let t = 0; t < txs.length; t += 1) {
        this.progress.current = t + 1;

        if (t > 0) await new Promise<void>((r) => { setTimeout(r, 0); });
        console.log('Signing tx:', t + 1, '/', txs.length);
        const txb = bitgo.TransactionBuilder.fromTransaction(
          bitgo.Transaction.fromHex(txs[t], network),
          network,
        );
        for (let i = 0; i < txb.inputs.length; i += 1) {
          const hash = reverseHex(txb.tx.ins[i].hash.toString('hex'));
          const { index } = txb.tx.ins[i];
          const value = values.get(hash + index) || 0;
          txb.sign(
            i,
            keyPair,
            this.chain !== 'bitcoin' ? Buffer.from(this.signedTx.redeemScript, 'hex') : '',
            hashType,
            value,
            this.chain === 'bitcoin' ? Buffer.from(this.signedTx.redeemScript, 'hex') : '',
          );
        }
        out.push(txb.buildIncomplete().toHex());
      }
      return out;
    },
    async sign(): Promise<void> {
      this.loading = true;
      this.progress = { current: 0, total: 0, phase: '' };
      try {
        this.signedTx.hex = '';
        this.signNotice = '';
        this.signedTxList = [];
        const txhex = this.signedTx.rawtx.trim();
        let txs: string[] = [txhex];
        if (txhex.startsWith('[')) {
          txs = JSON.parse(txhex);
        }

        // Phase 1 — single /utxo call for the multisig address.
        this.progress.phase = 'fetching';
        this.progress.total = 0;
        const { values, spendable, missing } = await this.fetchInputValues(txs);

        const signableTxs = txs.filter((_, i) => spendable[i]);
        const skippedCount = txs.length - signableTxs.length;

        if (signableTxs.length === 0) {
          const sample = missing.slice(0, 3).join(', ');
          const more = missing.length > 3 ? ` (and ${missing.length - 3} more)` : '';
          throw new Error(
            `0 of ${txs.length} transaction(s) are signable. ${missing.length} input(s) not in current UTXOs: ${sample}${more}. `
            + 'Inputs may already be spent, or the redeem script does not match these inputs.',
          );
        }

        // Phase 2 — sign each spendable tx locally from the fetched values.
        this.progress.phase = 'signing';
        this.progress.current = 0;
        this.progress.total = signableTxs.length;
        this.signedTxList = await this.signAllLocally(signableTxs, values);

        if (skippedCount > 0) {
          const sample = missing.slice(0, 3).join(', ');
          const more = missing.length > 3 ? ` (and ${missing.length - 3} more)` : '';
          this.signNotice = `Signed ${signableTxs.length} of ${txs.length} transaction(s). `
            + `Skipped ${skippedCount} whose inputs are not currently spendable `
            + `(${missing.length} missing input${missing.length === 1 ? '' : 's'}: ${sample}${more}).`;
        }

        console.log(`Signed ${signableTxs.length}/${txs.length} transactions`);
      } catch (e) {
        console.log(e);
        this.signedTx.hex = e instanceof Error ? e.message : String(e);
      } finally {
        this.loading = false;
      }
    },
  },
});
</script>
