<script setup lang="ts">
/**
 * 左栏变量：模式切换 + 当前模式字面量编辑。
 * 别名只展示，不在这里改引用（文档 07 §4.6）。
 * 20260919-chenweihua
 */

import { computed } from 'vue';
import { resolveToken } from '../../core/token/resolve';
import { useDocumentStore } from '../../stores';
import type { Token, TokenCollection } from '../../types/token';

defineOptions({ name: 'StudioTokenLibraryPanel' });

const document = useDocumentStore();

const modes = computed(() => {
  const seen = new Set<string>();
  const out: { id: string; name: string }[] = [];
  for (const collection of document.tokenCollections()) {
    for (const mode of collection.modes) {
      if (seen.has(mode.id)) continue;
      seen.add(mode.id);
      out.push(mode);
    }
  }
  return out;
});

const collections = computed(() => document.tokenCollections());

function fallbackMode(collection: TokenCollection): string {
  return collection.modes[0]?.id ?? document.tokenMode;
}

function isAlias(collection: TokenCollection, token: Token): boolean {
  const raw = token.values[document.tokenMode] ?? token.values[fallbackMode(collection)];
  return raw?.kind === 'alias';
}

function colorValue(collection: TokenCollection, token: Token): string {
  const raw = token.values[document.tokenMode] ?? token.values[fallbackMode(collection)];
  if (raw?.kind === 'literal' && typeof raw.value === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.value)) {
    return raw.value;
  }
  const resolved = resolveToken(collections.value, token.id, document.tokenMode);
  return typeof resolved === 'string' && /^#[0-9a-fA-F]{6}$/.test(resolved) ? resolved : '#000000';
}

function numberValue(collection: TokenCollection, token: Token): number {
  const raw = token.values[document.tokenMode] ?? token.values[fallbackMode(collection)];
  if (raw?.kind === 'literal' && typeof raw.value === 'number') return raw.value;
  const resolved = resolveToken(collections.value, token.id, document.tokenMode);
  return typeof resolved === 'number' ? resolved : 0;
}

function onColor(collectionId: string, tokenId: string, event: Event) {
  document.updateTokenLiteral(collectionId, tokenId, document.tokenMode, (event.target as HTMLInputElement).value);
}

function onNumber(collectionId: string, tokenId: string, event: Event) {
  const value = Number((event.target as HTMLInputElement).value);
  if (!Number.isFinite(value)) return;
  document.updateTokenLiteral(collectionId, tokenId, document.tokenMode, value);
}
</script>

<template>
  <p v-if="collections.length === 0" class="studio-panel__empty">还没有变量集合。</p>
  <template v-else>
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

    <section v-for="collection in collections" :key="collection.id">
      <h4 class="studio-group__title">
        {{ collection.name }}
        <span v-if="collection.readonly" class="studio-lib__tag">不可删</span>
      </h4>
      <div v-for="token in collection.tokens" :key="token.id" class="studio-lib__row">
        <span class="studio-lib__name" :title="token.name">{{ token.name }}</span>
        <span
          v-if="isAlias(collection, token) && token.type === 'color'"
          class="studio-lib__swatch"
          :style="{ background: colorValue(collection, token) }"
        />
        <span v-if="isAlias(collection, token)" class="studio-lib__tag">别名</span>
        <input
          v-else-if="token.type === 'color'"
          class="studio-lib__color"
          type="color"
          :value="colorValue(collection, token)"
          :title="token.name"
          @change="onColor(collection.id, token.id, $event)"
        />
        <input
          v-else-if="token.type === 'number' || token.type === 'radius' || token.type === 'spacing'"
          class="studio-input studio-input--num studio-lib__num"
          type="number"
          :value="numberValue(collection, token)"
          @change="onNumber(collection.id, token.id, $event)"
        />
      </div>
    </section>
  </template>
</template>

<style scoped>
.studio-lib__row {
  display: flex;
  gap: 6px;
  align-items: center;
  min-height: 28px;
  margin-bottom: 4px;
}

.studio-lib__name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  font-size: var(--st-font-size-xs);
  color: var(--st-text);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.studio-lib__tag {
  flex: none;
  font-size: var(--st-font-size-xs);
  color: var(--st-text-3);
}

.studio-lib__swatch,
.studio-lib__color {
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
  width: 72px;
}
</style>
