<script setup lang="ts">
/**
 * 工作流 JSON 导入导出弹窗。20261223-chenweihua
 */
import { computed, ref, watch } from 'vue';
import { NButton, NIcon, NInput, NModal, useMessage } from 'naive-ui';
import { CloudDownloadOutline, CloudUploadOutline, CopyOutline } from '@vicons/ionicons5';

const props = defineProps<{
  show: boolean;
  mode: 'export' | 'import';
  text: string;
  workflowName: string;
  canEdit: boolean;
}>();

const emit = defineEmits<{
  'update:show': [value: boolean];
  apply: [text: string];
}>();

const message = useMessage();
const draftText = ref('');
const computedTitle = computed(() => (props.mode === 'export' ? '导出工作流 JSON' : '导入工作流 JSON'));

watch(
  () => [props.show, props.mode, props.text],
  ([show]) => {
    if (show) draftText.value = props.text;
  }
);

async function copyJson(): Promise<void> {
  try {
    await navigator.clipboard.writeText(draftText.value);
    message.success('JSON 已复制到剪贴板');
  } catch {
    message.warning('浏览器不允许自动复制，请手动全选复制');
  }
}

function downloadJson(): void {
  const blob = new Blob([draftText.value], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${props.workflowName || 'workflow'}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function applyImport(): void {
  emit('apply', draftText.value);
  emit('update:show', false);
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="{ width: 'min(680px, calc(100vw - 24px))' }"
    :title="computedTitle"
    :bordered="false"
    @update:show="emit('update:show', $event)"
  >
    <div class="wf-json-body">
      <div class="wf-json-tip">
        {{ mode === 'export'
          ? '导出内容包含节点坐标、配置和便签，可保存为 JSON 备份或分享给其他管理员导入。'
          : '粘贴之前导出的 JSON 内容，导入后会替换当前画布的节点、连线与便签。' }}
      </div>
      <NInput
        v-model:value="draftText"
        type="textarea"
        size="small"
        class="wf-json-input"
        :readonly="mode === 'export'"
        :autosize="{ minRows: 14, maxRows: 20 }"
        placeholder="工作流 JSON"
      />
    </div>
    <template #footer>
      <div class="wf-json-footer">
        <NButton v-if="mode === 'export'" size="small" secondary @click="copyJson">
          <template #icon><NIcon :size="14"><CopyOutline /></NIcon></template>
          复制 JSON
        </NButton>
        <NButton v-if="mode === 'export'" size="small" secondary @click="downloadJson">
          <template #icon><NIcon :size="14"><CloudDownloadOutline /></NIcon></template>
          下载文件
        </NButton>
        <span class="wf-json-spacer" />
        <NButton size="small" @click="emit('update:show', false)">关闭</NButton>
        <NButton v-if="mode === 'import'" size="small" type="primary" :disabled="!canEdit" @click="applyImport">
          <template #icon><NIcon :size="14"><CloudUploadOutline /></NIcon></template>
          应用到画布
        </NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.wf-json-body { display: flex; flex-direction: column; gap: 10px; }
.wf-json-tip { font-size: 12px; line-height: 18px; color: rgb(var(--base-text-color) / 58%); }
.wf-json-input :deep(textarea) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  line-height: 17px;
}
.wf-json-footer { display: flex; align-items: center; gap: 8px; }
.wf-json-spacer { flex: 1; }
</style>