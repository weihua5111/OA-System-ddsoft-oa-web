<script setup lang="ts">
/**
 * 左栏变量：模式切换 + 集合/变量 CRUD + 当前模式字面量编辑（P2-T36-02）。
 * 别名：可选同类型指向；失效标红。20260919-chenweihua；20260923-chenweihua
 */

import { computed, ref } from 'vue';
import { resolveToken } from '../../core/token/resolve';
import { aliasCandidates, collectEditorModes } from '../../core/token/mutate';
import { isBuiltinTokenId } from '../../core/token/builtin';
import { useDocumentStore } from '../../stores';
import ColorPicker from '../commons/ColorPicker.vue';
import type { Token, TokenCollection, TokenType } from '../../types/token';

const props = withDefaults(
  defineProps<{
    /** 外部搜索（资产面板）；空=不过滤 */
    keyword?: string;
  }>(),
  { keyword: '' }
);

defineOptions({ name: 'StudioTokenLibraryPanel' });

const document = useDocumentStore();

const ADD_TYPES: { type: TokenType; label: string }[] = [
  { type: 'color', label: '颜色' },
  { type: 'number', label: '数值' },
  { type: 'radius', label: '圆角' },
  { type: 'spacing', label: '间距' },
  { type: 'string', label: '字符串' },
  { type: 'boolean', label: '布尔' }
];

const modes = computed(() => collectEditorModes(document.tokenCollections()));

const collections = computed(() => {
  const all = document.tokenCollections();
  const kw = props.keyword.trim().toLowerCase();
  if (!kw) return all;
  return all
    .map(collection => ({
      ...collection,
      tokens: collection.tokens.filter(
        token => token.name.toLowerCase().includes(kw) || token.id.toLowerCase().includes(kw)
      )
    }))
    .filter(collection => collection.tokens.length > 0 || collection.name.toLowerCase().includes(kw));
});

/** 每集合新建类型选择。20260923-chenweihua */
const addTypeByCollection = ref<Record<string, TokenType>>({});

function fallbackMode(collection: TokenCollection): string {
  return collection.modes[0]?.id ?? document.tokenMode;
}

function rawValue(collection: TokenCollection, token: Token) {
  return token.values[document.tokenMode] ?? token.values[fallbackMode(collection)];
}

function isAlias(collection: TokenCollection, token: Token): boolean {
  return rawValue(collection, token)?.kind === 'alias';
}

/** 别名解析失败标红。20260923-chenweihua */
function isBrokenAlias(collection: TokenCollection, token: Token): boolean {
  if (!isAlias(collection, token)) return false;
  return resolveToken(document.tokenCollections(), token.id, document.tokenMode) === null;
}

/**
 * 颜色变量的当前字面量。
 * 20261002-chenweihua：兼容 8 位 hex（#rrggbbaa）—— 换成统一取色器后颜色可以带透明度，
 * 旧正则只认 6 位，会把半透明色判成非法并回落黑色，调整透明度后立刻丢失。
 */
const COLOR_LITERAL_RE = /^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/;

function colorValue(collection: TokenCollection, token: Token): string {
  const raw = rawValue(collection, token);
  if (raw?.kind === 'literal' && typeof raw.value === 'string' && COLOR_LITERAL_RE.test(raw.value)) {
    return raw.value;
  }
  const resolved = resolveToken(document.tokenCollections(), token.id, document.tokenMode);
  return typeof resolved === 'string' && COLOR_LITERAL_RE.test(resolved) ? resolved : '#000000';
}

function numberValue(collection: TokenCollection, token: Token): number {
  const raw = rawValue(collection, token);
  if (raw?.kind === 'literal' && typeof raw.value === 'number') return raw.value;
  const resolved = resolveToken(document.tokenCollections(), token.id, document.tokenMode);
  return typeof resolved === 'number' ? resolved : 0;
}

function stringValue(collection: TokenCollection, token: Token): string {
  const raw = rawValue(collection, token);
  if (raw?.kind === 'literal' && typeof raw.value === 'string') return raw.value;
  const resolved = resolveToken(document.tokenCollections(), token.id, document.tokenMode);
  return typeof resolved === 'string' ? resolved : '';
}

function boolValue(collection: TokenCollection, token: Token): boolean {
  const raw = rawValue(collection, token);
  if (raw?.kind === 'literal' && typeof raw.value === 'boolean') return raw.value;
  const resolved = resolveToken(document.tokenCollections(), token.id, document.tokenMode);
  return resolved === true;
}

/** 统一取色器回传已归一化的色值（#rrggbb / #rrggbbaa），直接写进当前模式字面量。20261002-chenweihua */
function onColorValue(collectionId: string, tokenId: string, value: string) {
  document.updateTokenLiteral(collectionId, tokenId, document.tokenMode, value);
}

function onNumber(collectionId: string, tokenId: string, event: Event) {
  const value = Number((event.target as HTMLInputElement).value);
  if (!Number.isFinite(value)) return;
  document.updateTokenLiteral(collectionId, tokenId, document.tokenMode, value);
}

function onString(collectionId: string, tokenId: string, event: Event) {
  document.updateTokenLiteral(collectionId, tokenId, document.tokenMode, (event.target as HTMLInputElement).value);
}

function onBool(collectionId: string, tokenId: string, event: Event) {
  document.updateTokenLiteral(collectionId, tokenId, document.tokenMode, (event.target as HTMLInputElement).checked);
}

function onRenameCollection(collection: TokenCollection, event: Event) {
  if (collection.readonly) return;
  const name = (event.target as HTMLInputElement).value;
  document.renameTokenCollection(collection.id, name);
}

function onRenameToken(collectionId: string, tokenId: string, event: Event) {
  document.renameToken(collectionId, tokenId, (event.target as HTMLInputElement).value);
}

function onAddCollection() {
  document.addTokenCollection();
}

function onRemoveCollection(collectionId: string) {
  document.removeTokenCollection(collectionId);
}

function onAddToken(collectionId: string) {
  const type = addTypeByCollection.value[collectionId] ?? 'color';
  document.addToken(collectionId, type);
}

function onRemoveToken(collectionId: string, tokenId: string) {
  document.removeToken(collectionId, tokenId);
}

function onAddMode(collectionId: string) {
  document.addTokenMode(collectionId);
}

function canRemoveToken(collection: TokenCollection, tokenId: string): boolean {
  return !isBuiltinTokenId(tokenId);
}

/** 跨集合同类型，供别名下拉。20260923-chenweihua */
function aliasOptions(token: Token) {
  return aliasCandidates(document.tokenCollections(), token.id, token.type);
}

function onAliasChange(collectionId: string, token: Token, event: Event) {
  const aliasId = (event.target as HTMLSelectElement).value;
  if (!aliasId) {
    // 解绑别名：写回当前解析结果，保留视觉值。20260923-chenweihua
    const resolved = resolveToken(document.tokenCollections(), token.id, document.tokenMode);
    const fallback =
      resolved !== null
        ? resolved
        : token.type === 'color'
          ? '#808080'
          : token.type === 'boolean'
            ? false
            : token.type === 'string'
              ? ''
              : 0;
    document.updateTokenLiteral(collectionId, token.id, document.tokenMode, fallback);
    return;
  }
  document.setTokenAlias(collectionId, token.id, document.tokenMode, aliasId);
}

function currentAliasId(collection: TokenCollection, token: Token): string {
  const raw = rawValue(collection, token);
  return raw?.kind === 'alias' ? raw.tokenId : '';
}
</script>

<template>
  <div class="studio-token-lib">
    <div class="studio-btn-row">
      <button type="button" class="studio-chip" title="新建变量集合" @click="onAddCollection">+ 集合</button>
    </div>

    <div v-if="modes.length" class="studio-btn-row">
      <button
        v-for="mode in modes"
        :key="mode.id"
        type="button"
        class="studio-chip"
        :class="{ 'is-active': mode.id === document.tokenMode }"
        @click="document.setTokenMode(mode.id)"
      >
        {{ mode.name }}
      </button>
    </div>
    <p class="studio-panel__hint">切换模式只改编辑器预览，不写入文档。</p>

    <p v-if="collections.length === 0" class="studio-panel__empty">还没有变量集合。</p>

    <section v-for="collection in collections" :key="collection.id" class="studio-token-lib__section">
      <h4 class="studio-group__title studio-token-lib__head">
        <input
          class="studio-input studio-token-lib__title-input"
          type="text"
          :value="collection.name"
          :disabled="collection.readonly"
          :title="collection.readonly ? '内置集合不可改名' : '集合名称'"
          @change="onRenameCollection(collection, $event)"
        />
        <span v-if="collection.readonly" class="studio-lib__tag">不可删</span>
        <button
          v-else
          type="button"
          class="studio-chip studio-token-lib__icon-btn"
          title="删除集合"
          @click="onRemoveCollection(collection.id)"
        >
          ×
        </button>
      </h4>

      <div v-if="!collection.readonly" class="studio-btn-row studio-token-lib__add">
        <select
          class="studio-select studio-token-lib__type"
          :value="addTypeByCollection[collection.id] ?? 'color'"
          @change="addTypeByCollection[collection.id] = ($event.target as HTMLSelectElement).value as TokenType"
        >
          <option v-for="item in ADD_TYPES" :key="item.type" :value="item.type">{{ item.label }}</option>
        </select>
        <button type="button" class="studio-chip" @click="onAddToken(collection.id)">+ 变量</button>
        <button type="button" class="studio-chip" title="为本集合新增模式" @click="onAddMode(collection.id)">
          + 模式
        </button>
      </div>

      <!--
        每个变量占一项：取值控件一行，颜色变量再挂一个取色器。
        这里刻意不用 <template v-for>：Vue 3 编译器要求 key 落在 <template> 上，
        而 lint 的 vue/no-v-for-template-key（Vue 2 遗留规则）要求恰好相反，
        两者无法同时满足；收成单根元素后 key 给真实元素，两边都干净。20261002-chenweihua
      -->
      <div v-for="token in collection.tokens" :key="token.id" class="studio-token-lib__item">
        <div class="studio-lib__row" :class="{ 'is-broken': isBrokenAlias(collection, token) }">
          <input
            class="studio-input studio-token-lib__name-input"
            type="text"
            :value="token.name"
            :title="token.name"
            @change="onRenameToken(collection.id, token.id, $event)"
          />
          <span
            v-if="token.type === 'color'"
            class="studio-lib__swatch"
            :style="{ background: colorValue(collection, token) }"
          />
          <select
            class="studio-select studio-token-lib__alias"
            :value="currentAliasId(collection, token)"
            title="别名（跨集合同类型）"
            @change="onAliasChange(collection.id, token, $event)"
          >
            <option value="">字面量</option>
            <option v-for="opt in aliasOptions(token)" :key="opt.id" :value="opt.id">→ {{ opt.name }}</option>
          </select>
          <template v-if="!isAlias(collection, token)">
            <input
              v-if="token.type === 'number' || token.type === 'radius' || token.type === 'spacing'"
              class="studio-input studio-input--num studio-lib__num"
              type="number"
              :value="numberValue(collection, token)"
              @change="onNumber(collection.id, token.id, $event)"
            />
            <input
              v-else-if="token.type === 'string'"
              class="studio-input studio-token-lib__str"
              type="text"
              :value="stringValue(collection, token)"
              @change="onString(collection.id, token.id, $event)"
            />
            <input
              v-else-if="token.type === 'boolean'"
              type="checkbox"
              :checked="boolValue(collection, token)"
              @change="onBool(collection.id, token.id, $event)"
            />
          </template>
          <span v-else class="studio-lib__tag" :class="{ 'is-error': isBrokenAlias(collection, token) }">
            {{ isBrokenAlias(collection, token) ? '失效' : '别名' }}
          </span>
          <button
            v-if="canRemoveToken(collection, token.id)"
            type="button"
            class="studio-chip studio-token-lib__icon-btn"
            title="删除变量"
            @click="onRemoveToken(collection.id, token.id)"
          >
            ×
          </button>
        </div>
        <!-- 颜色变量：改用全站统一的取色器（支持透明度与色值输入），不再走浏览器原生取色弹窗。20261002-chenweihua -->
        <ColorPicker
          v-if="token.type === 'color' && !isAlias(collection, token)"
          label="颜色"
          :model-value="colorValue(collection, token)"
          @update:model-value="onColorValue(collection.id, token.id, $event)"
        />
      </div>
    </section>
  </div>
</template>

<style scoped>
.studio-token-lib {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.studio-token-lib__section {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.studio-token-lib__head {
  display: flex;
  gap: 6px;
  align-items: center;
}

.studio-token-lib__title-input {
  flex: 1 1 auto;
  min-width: 0;
  height: 24px;
  font-weight: 600;
}

.studio-token-lib__add {
  margin-bottom: 4px;
}

.studio-token-lib__type {
  flex: 1 1 auto;
  min-width: 0;
}

/* 变量项：取值行 + 可选取色器，纵向堆叠。20261002-chenweihua */
.studio-token-lib__item {
  display: flex;
  flex-direction: column;
}

.studio-lib__row {
  display: flex;
  gap: 4px;
  align-items: center;
  min-height: 28px;
  margin-bottom: 4px;
}

.studio-lib__row.is-broken {
  outline: 1px solid #f24822;
  outline-offset: 1px;
  border-radius: 4px;
}

.studio-token-lib__name-input {
  flex: 1 1 auto;
  min-width: 0;
  height: 24px;
  font-size: var(--st-font-size-xs);
}

.studio-token-lib__alias {
  flex: none;
  width: 88px;
  max-width: 30%;
}

.studio-token-lib__str {
  flex: none;
  width: 72px;
}

.studio-token-lib__icon-btn {
  flex: none;
  min-width: 22px;
  padding: 0 6px;
}

.studio-lib__tag {
  flex: none;
  font-size: var(--st-font-size-xs);
  color: var(--st-text-3);
}

.studio-lib__tag.is-error {
  color: #f24822;
}

/* 20261002-chenweihua：颜色改用统一取色器，原先的原生取色框已移除。 */
.studio-lib__swatch {
  flex: none;
  width: 28px;
  height: 22px;
  padding: 0;
  background: transparent;
  border: 1px solid var(--st-border);
  border-radius: 4px;
}

.studio-lib__num {
  flex: none;
  width: 64px;
}
</style>
