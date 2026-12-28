<script setup lang="ts">
/**
 * 文案辅助（COPYWRITING，STUDIO-FE-04）：保留 v1 文案生成能力，写入仍经 studio.page.patch。
 * 仅文本承载节点可写入；其余节点提示转人工在属性面板修改。
 * 20261228-chenweihua STUDIO-FE-04
 */
import type { AiCopyCandidate } from '../../core/ai/types';

const props = defineProps<{
  prompt: string;
  busy: boolean;
  error: string;
  candidates: AiCopyCandidate[];
  selectedIndex: number;
  canApply: boolean;
  targetHint: string;
}>();

const emit = defineEmits<{
  (e: 'update:prompt', value: string): void;
  (e: 'update:selectedIndex', value: number): void;
  (e: 'generate'): void;
  (e: 'stop'): void;
  (e: 'discard'): void;
  (e: 'apply'): void;
}>();

function onPromptInput(event: Event) {
  const target = event.target as HTMLTextAreaElement | null;
  if (target) emit('update:prompt', target.value);
}

function onSelect(index: number) {
  emit('update:selectedIndex', index);
}
</script>

<template>
  <details class="wb-copy" data-role="copywriting-panel">
    <summary>文案辅助（COPYWRITING · 写入经 studio.page.patch）</summary>
    <div class="wb-copy__body">
      <label class="wb-copy__field">
        <span>文案需求</span>
        <textarea
          class="wb-copy__textarea"
          rows="3"
          :value="props.prompt"
          :disabled="props.busy"
          data-role="copy-prompt"
          placeholder="例如：为登录按钮写 3 条简洁有力的文案"
          @input="onPromptInput"
        />
      </label>
      <div class="wb-copy__actions">
        <button
          type="button"
          class="wb-btn is-primary"
          :disabled="props.busy || !props.prompt.trim()"
          data-role="copy-generate"
          @click="$emit('generate')"
        >
          {{ props.busy ? '生成中…' : '生成文案' }}
        </button>
        <button v-if="props.busy" type="button" class="wb-btn" @click="$emit('stop')">停止</button>
        <button
          v-if="props.candidates.length || props.prompt"
          type="button"
          class="wb-btn"
          :disabled="props.busy"
          @click="$emit('discard')"
        >
          清空
        </button>
      </div>
      <p v-if="props.error" class="wb-copy__error">{{ props.error }}</p>
      <p class="wb-copy__hint">{{ props.targetHint }}</p>
      <label v-for="(item, index) in props.candidates" :key="index" class="wb-copy__item">
        <input
          type="radio"
          name="wb-copy-candidate"
          :checked="props.selectedIndex === index"
          @change="onSelect(index)"
        />
        <span>
          {{ item.text }}
          <small v-if="item.rationale" class="wb-copy__meta">{{ item.rationale }}</small>
        </span>
      </label>
      <div v-if="props.candidates.length" class="wb-copy__actions">
        <button
          type="button"
          class="wb-btn is-primary"
          :disabled="!props.canApply"
          data-role="copy-apply"
          @click="$emit('apply')"
        >
          写入选中节点
        </button>
      </div>
      <p class="wb-copy__meta">
        仅文本承载节点（text / sticky / button / input / textarea）可写入；其余节点请在属性面板手工修改。
      </p>
    </div>
  </details>
</template>

<style scoped>
.wb-copy {
  border: 1px solid var(--studio-border, #e2e8f0);
  border-radius: 8px;
  padding: 8px 10px;
  font-size: 12px;
}
.wb-copy summary {
  cursor: pointer;
  color: var(--studio-fg-muted, #64748b);
}
.wb-copy__body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 8px;
}
.wb-copy__field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  color: var(--studio-fg-muted, #64748b);
}
.wb-copy__textarea {
  width: 100%;
  border: 1px solid var(--studio-border, #e2e8f0);
  border-radius: 6px;
  background: var(--studio-surface, #fff);
  color: var(--studio-fg, #0f172a);
  padding: 6px 8px;
  font: inherit;
  resize: vertical;
}
.wb-copy__actions {
  display: flex;
  gap: 8px;
}
.wb-copy__item {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 6px;
  align-items: start;
}
.wb-copy__hint,
.wb-copy__meta {
  margin: 0;
  color: var(--studio-fg-muted, #64748b);
  font-size: 11px;
}
.wb-copy__error {
  margin: 0;
  color: #dc2626;
}
.wb-btn {
  border: 1px solid var(--studio-border, #e2e8f0);
  background: var(--studio-surface, #fff);
  color: var(--studio-fg, #0f172a);
  border-radius: 6px;
  padding: 5px 10px;
  font-size: 12px;
  cursor: pointer;
}
.wb-btn.is-primary {
  background: rgb(var(--primary-color));
  border-color: rgb(var(--primary-color));
  color: #fff;
}
.wb-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
