<script setup lang="ts">
// 20261227-chenweihua：W4 draftDocument 块 —— 结构化草稿（纯文本插值）+ CSV/WORD/PRINT 安全导出。
// 导出在块内真实完成（RFC4180 转义 / HTML 转义 Blob / 打印），同时 emit draft-export 供验收观测。
import { computed, nextTick, ref } from 'vue';
import type { DraftDocumentBlock, DraftExportFormat } from '../types';
import type { DraftExportPayload } from '../contracts';
import { type BlockLocale, getBlockMessages } from '../i18n';
import { exportDraftCsv, exportDraftWord, printDraft } from '../export';
import { focusResult, preserveFocusAfterAction } from '../focus-utils';

const props = withDefaults(
  defineProps<{
    block: DraftDocumentBlock;
    locale?: BlockLocale;
    interactive?: boolean;
  }>(),
  { locale: 'zh-CN', interactive: true }
);

const emit = defineEmits<{
  (e: 'draft-export', payload: DraftExportPayload): void;
}>();

const messages = computed(() => getBlockMessages(props.locale));
const title = computed(() => props.block.data?.title || props.block.title || '');
const sections = computed(() => props.block.data?.sections ?? []);
const footer = computed(() => props.block.data?.footer || '');
const formats = computed<DraftExportFormat[]>(() => {
  const list = props.block.data?.exportFormats;
  return Array.isArray(list) && list.length ? list : (['CSV', 'WORD', 'PRINT'] as DraftExportFormat[]);
});

const formatLabels: Record<DraftExportFormat, 'exportCsv' | 'exportWord' | 'print'> = {
  CSV: 'exportCsv',
  WORD: 'exportWord',
  PRINT: 'print'
};

/** 导出失败仅在块内局部提示，不抛到渲染树导致白屏（B.3 局部 fallback）。 */
const exportError = ref('');
const rootRef = ref<HTMLElement | null>(null);

async function onExport(format: DraftExportFormat, event: MouseEvent): Promise<void> {
  if (!props.interactive) return;
  const trigger = event.currentTarget as HTMLElement | null;
  exportError.value = '';
  const payload: DraftExportPayload = {
    blockId: props.block.id,
    format,
    title: title.value,
    sections: sections.value
  };
  // 先上报，再执行本地安全导出；即使下载/打印被环境拦截，事件仍可被验收观测
  emit('draft-export', payload);
  try {
    if (format === 'CSV') {
      exportDraftCsv(title.value, sections.value, footer.value);
    } else if (format === 'WORD') {
      exportDraftWord(title.value, sections.value, footer.value);
    } else {
      printDraft(title.value, sections.value, footer.value);
    }
  } catch {
    exportError.value = messages.value.block.exportFailed;
    await nextTick();
    focusResult(rootRef.value, '[data-export-error]');
    return;
  }
  await preserveFocusAfterAction(trigger, rootRef.value, '[data-export-error]');
}
</script>

<template>
  <div ref="rootRef" class="ab-block-body ab-draft-block">
    <div class="ab-draft-toolbar" role="group" :aria-label="messages.block.export">
      <button
        v-for="format in formats"
        :key="format"
        type="button"
        class="ab-btn ab-btn-sm"
        :disabled="!interactive"
        :aria-label="`${messages.block.export} ${format}`"
        :data-export-format="format"
        @click="onExport(format, $event)"
      >
        {{ messages.block[formatLabels[format]] }}
      </button>
    </div>

    <p
      v-if="exportError"
      class="ab-export-error ab-focus-target"
      role="alert"
      tabindex="-1"
      data-export-error="true"
      data-focus-result="true"
    >
      {{ exportError }}
    </p>

    <article class="ab-draft" :aria-label="title">
      <h3 class="ab-draft-title">{{ title }}</h3>
      <section v-for="(section, index) in sections" :key="`sec-${index}`" class="ab-draft-section">
        <h4>{{ section.heading }}</h4>
        <ul>
          <li v-for="(point, pIndex) in section.points" :key="`pt-${index}-${pIndex}`">{{ point }}</li>
        </ul>
      </section>
      <div v-if="!sections.length" class="ab-empty-inline" role="status">{{ messages.block.noData }}</div>
      <p v-if="footer" class="ab-draft-footer">{{ footer }}</p>
    </article>
  </div>
</template>

<style scoped>
.ab-draft-block {
  min-width: 0;
}
.ab-export-error {
  margin: 8px 0 0;
  padding: 6px 10px;
  border-radius: var(--pv-radius-sm, 6px);
  color: var(--ab-danger-text, var(--pv-error, #d83931));
  background: var(--pv-error-soft, rgba(216, 57, 49, 0.1));
  font-size: 13px;
}
</style>
