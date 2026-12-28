<script setup lang="ts">
/**
 * SIR 审阅（可编辑）：后端返回 sir 时展示区块/组件清单并允许编辑区块标题与元素文本；
 * 后端未返回 sir 时如实提示，并提供本地区块审阅标注；修改内容提交前经本地校验，
 * 重生成时由父级拼入 instruction（后端无回传 SIR 的端点，不伪造接口）。
 * 20261228-chenweihua STUDIO-FE-09
 */
import { computed } from 'vue';
import type { SirChildEditable, SirDocumentView, VisualBlockItem, VisualEditMap } from '../../../core/ai/visionTypes';

const props = defineProps<{
  sir: SirDocumentView | null;
  blocks: VisualBlockItem[];
  edits: VisualEditMap;
  errors: string[];
  disabled?: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:edits', value: VisualEditMap): void;
  (e: 'reset'): void;
}>();

interface FlatChild {
  sectionId: string;
  child: SirChildEditable;
}

function flattenChildren(children: SirChildEditable[]): SirChildEditable[] {
  const out: SirChildEditable[] = [];
  for (const child of children) {
    out.push(child);
    if (child.children.length > 0) out.push(...flattenChildren(child.children));
  }
  return out;
}

const sections = computed(() => {
  const current = props.sir;
  if (!current) return [];
  return current.sections.map(section => ({
    id: section.id,
    role: section.role,
    confidence: section.confidence,
    children: flattenChildren(section.children).map(child => ({
      sectionId: section.id,
      child
    })) as FlatChild[]
  }));
});

const hasSir = computed(() => Boolean(props.sir && props.sir.sections.length > 0));
const hasEdits = computed(() => Object.keys(props.edits).length > 0);

function roleKey(sectionId: string): string {
  return `section:${sectionId}:role`;
}

function textKey(childId: string): string {
  return `child:${childId}:text`;
}

function blockKey(blockId: string): string {
  return `block:${blockId}`;
}

function valueOf(key: string, fallback: string): string {
  const edited = props.edits[key];
  return typeof edited === 'string' ? edited : fallback;
}

function updateValue(key: string, value: string, fallback: string) {
  const next: VisualEditMap = {};
  for (const [editKey, editValue] of Object.entries(props.edits)) {
    if (editKey !== key) next[editKey] = editValue;
  }
  if (value !== fallback) next[key] = value;
  emit('update:edits', next);
}

function onRoleInput(sectionId: string, original: string, event: Event) {
  const value = (event.target as HTMLInputElement | null)?.value ?? '';
  updateValue(roleKey(sectionId), value, original);
}

function onTextInput(childId: string, original: string, event: Event) {
  const value = (event.target as HTMLInputElement | null)?.value ?? '';
  updateValue(textKey(childId), value, original);
}

function onBlockInput(blockId: string, event: Event) {
  const value = (event.target as HTMLInputElement | null)?.value ?? '';
  updateValue(blockKey(blockId), value, '');
}
</script>

<template>
  <section class="sr" data-role="sir-review">
    <header class="sr__head">
      <strong>SIR 审阅（可编辑）</strong>
      <button
        type="button"
        class="sr__btn"
        :disabled="!hasEdits || props.disabled"
        data-role="sir-reset"
        aria-label="清除全部审阅修改"
        @click="emit('reset')"
      >
        重置修改
      </button>
    </header>

    <p class="sr__hint" data-role="sir-hint">
      修改仅用于下一次生成：提交前做本地校验（非空、≤300 字、无控制字符），并通过 instruction 传递给重生成；
      后端未提供回传 SIR 的接口，不会伪造提交。
    </p>

    <template v-if="hasSir && props.sir">
      <p class="sr__meta" data-role="sir-meta">
        SIR {{ props.sir.sirVersion }} · 来源 {{ props.sir.source || '未知' }} · 区块 {{ props.sir.sections.length }} 个
        <template v-if="props.sir.pageTitle">· 页面标题：{{ props.sir.pageTitle }}</template>
      </p>
      <div v-for="section in sections" :key="section.id" class="sr__section" data-role="sir-section">
        <label class="sr__field">
          <span class="sr__label">
            区块标题（原：{{ section.role }}）
            <template v-if="section.confidence !== null">· 置信度 {{ section.confidence }}</template>
          </span>
          <input
            class="sr__control"
            type="text"
            :value="valueOf(roleKey(section.id), section.role)"
            :disabled="props.disabled"
            data-role="sir-section-role"
            :aria-label="`编辑区块 ${section.id} 标题`"
            maxlength="300"
            @input="onRoleInput(section.id, section.role, $event)"
          />
        </label>

        <div v-if="section.children.length" class="sr__children">
          <label v-for="item in section.children" :key="item.child.id" class="sr__field" data-role="sir-child">
            <span class="sr__label">
              {{ item.child.catalogType }} · {{ item.child.id }}
              <template v-if="item.child.confidence !== null">· 置信度 {{ item.child.confidence }}</template>
            </span>
            <input
              class="sr__control"
              type="text"
              :value="valueOf(textKey(item.child.id), item.child.text)"
              :disabled="props.disabled"
              data-role="sir-child-text"
              :aria-label="`编辑元素 ${item.child.id} 文本`"
              maxlength="300"
              placeholder="（无文本；可填写期望文案）"
              @input="onTextInput(item.child.id, item.child.text, $event)"
            />
          </label>
        </div>
        <p v-else class="sr__meta">该区块未返回子元素清单。</p>
      </div>
    </template>

    <template v-else>
      <p class="sr__empty" data-role="sir-empty">
        后端 run 结果未返回 SIR 文档（仅 perception 摘要），无法区块级审阅。可在下方填写本地区块审阅标注，
        本地校验通过后随 instruction 带入重生成（不会伪造 SIR 回传）。
      </p>
      <div v-if="props.blocks.length" class="sr__blocks" data-role="sir-block-notes">
        <label v-for="block in props.blocks" :key="block.id" class="sr__field" data-role="sir-block-note">
          <span class="sr__label">{{ block.label }} · {{ block.type }}（{{ block.kind }}）</span>
          <input
            class="sr__control"
            type="text"
            :value="valueOf(blockKey(block.id), '')"
            :disabled="props.disabled"
            data-role="block-annotation"
            :aria-label="`编辑区块 ${block.label} 的本地审阅标注`"
            maxlength="300"
            placeholder="本地审阅标注（可选，≤300 字）"
            @input="onBlockInput(block.id, $event)"
          />
        </label>
      </div>
      <p v-else class="sr__meta" data-role="sir-block-empty">暂无区块可标注（等待生成结果）。</p>
    </template>

    <ul v-if="props.errors.length" class="sr__errors" data-role="sir-errors" role="alert">
      <li v-for="message in props.errors" :key="message">{{ message }}</li>
    </ul>
  </section>
</template>

<style scoped>
.sr {
  border: 1px solid var(--studio-border, #e2e8f0);
  border-radius: 8px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 12px;
  background: var(--studio-surface, #fff);
  color: var(--studio-fg, #0f172a);
}
.sr__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.sr__hint,
.sr__meta,
.sr__empty {
  margin: 0;
  color: var(--studio-fg-muted, #64748b);
  font-size: 11px;
  line-height: 1.5;
  word-break: break-word;
}
.sr__empty {
  padding: 6px 8px;
  border-radius: 6px;
  border: 1px dashed var(--studio-border, #cbd5e1);
  background: var(--studio-muted, #f8fafc);
}
.sr__section {
  border: 1px solid var(--studio-border, #e2e8f0);
  border-radius: 6px;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.sr__children {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-left: 8px;
  border-left: 2px solid var(--studio-border, #e2e8f0);
}
.sr__blocks {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 180px;
  overflow: auto;
}
.sr__field {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.sr__label {
  color: var(--studio-fg-muted, #64748b);
  font-size: 11px;
  word-break: break-word;
}
.sr__control {
  width: 100%;
  border: 1px solid var(--studio-border, #e2e8f0);
  border-radius: 6px;
  background: var(--studio-surface, #fff);
  color: var(--studio-fg, #0f172a);
  padding: 5px 8px;
  font: inherit;
  box-sizing: border-box;
}
.sr__errors {
  margin: 0;
  padding: 6px 8px 6px 22px;
  border-radius: 6px;
  border: 1px solid var(--studio-danger, #fecaca);
  color: var(--studio-danger, #991b1b);
  background: var(--studio-muted, #fef2f2);
  font-size: 11px;
}
.sr__btn {
  border: 1px solid var(--studio-border, #e2e8f0);
  background: var(--studio-surface, #fff);
  color: var(--studio-fg, #0f172a);
  border-radius: 6px;
  padding: 4px 8px;
  font-size: 11px;
  cursor: pointer;
}
.sr__btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
