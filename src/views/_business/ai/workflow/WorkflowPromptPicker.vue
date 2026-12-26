<script setup lang="ts">
/**
 * 工作流 LLM 节点提示词库固定版本引用。20261228-chenweihua：选择提示词与已发布版本后回填提示词正文。
 */
import { onMounted, ref, watch } from 'vue';
import { NSelect } from 'naive-ui';
import { fetchPromptVersions, fetchPrompts } from '@/service/api/ai';

const props = defineProps<{ promptId: string; promptVersion: number; disabled?: boolean }>();
const emit = defineEmits<{
  (e: 'select', payload: { promptId: string; promptVersion: number; prompt: string }): void;
  (e: 'clear'): void;
}>();

defineOptions({ name: 'AiWorkflowPromptPicker' });

const prompts = ref<{ id: string; name: string }[]>([]);
const versions = ref<{ versionNo: number; content: string; changeNote: string }[]>([]);
const loadingPrompts = ref(false);
const loadingVersions = ref(false);
const selectedPromptId = ref<string | null>(null);
const selectedVersion = ref<number | null>(null);

const promptOptions = ref<{ label: string; value: string }[]>([]);
const versionOptions = ref<{ label: string; value: number }[]>([]);

function syncOptions(): void {
  promptOptions.value = prompts.value.map(p => ({ label: p.name, value: p.id }));
  versionOptions.value = versions.value.map(v => ({
    label: `v${v.versionNo}${v.changeNote ? ` · ${v.changeNote}` : ''}`,
    value: v.versionNo
  }));
}

async function loadPrompts(): Promise<void> {
  loadingPrompts.value = true;
  try {
    const list = await fetchPrompts();
    prompts.value = (list || []).map(p => ({ id: p.id, name: p.name }));
    syncOptions();
  } catch {
    prompts.value = [];
  } finally {
    loadingPrompts.value = false;
  }
}

async function loadVersions(id: string, keepVersion = false): Promise<void> {
  loadingVersions.value = true;
  versions.value = [];
  versionOptions.value = [];
  if (!keepVersion) selectedVersion.value = null;
  try {
    const list = await fetchPromptVersions(id);
    versions.value = (list || []).map(v => ({
      versionNo: v.versionNo,
      content: v.content,
      changeNote: v.changeNote || ''
    }));
    syncOptions();
    if (keepVersion && selectedVersion.value && versions.value.some(v => v.versionNo === selectedVersion.value)) {
      emitCurrent();
      return;
    }
    const latest = versions.value[0];
    if (latest) {
      selectedVersion.value = latest.versionNo;
      emitCurrent();
    }
  } catch {
    versions.value = [];
  } finally {
    loadingVersions.value = false;
  }
}

function emitCurrent(): void {
  const p = selectedPromptId.value;
  const v = versions.value.find(item => item.versionNo === selectedVersion.value);
  if (!p || !v) return;
  emit('select', { promptId: p, promptVersion: v.versionNo, prompt: v.content });
}

function onPromptChange(value: string | null, keepVersion = false): void {
  selectedPromptId.value = value;
  if (!value) {
    versions.value = [];
    selectedVersion.value = null;
    syncOptions();
    emit('clear');
    return;
  }
  loadVersions(value, keepVersion);
}

function onVersionChange(value: number | null): void {
  selectedVersion.value = value;
  if (value) emitCurrent();
}

watch(
  () => props.promptId,
  id => {
    const next = id || '';
    if (next === (selectedPromptId.value || '')) return;
    if (!next) {
      onPromptChange(null);
      return;
    }
    selectedVersion.value = props.promptVersion > 0 ? props.promptVersion : null;
    onPromptChange(next, selectedVersion.value !== null);
  }
);

watch(
  () => props.promptVersion,
  version => {
    if (version <= 0 || version === selectedVersion.value) return;
    selectedVersion.value = version;
    if (versions.value.some(item => item.versionNo === version)) {
      emitCurrent();
    }
  }
);

onMounted(async () => {
  selectedPromptId.value = props.promptId || null;
  selectedVersion.value = props.promptVersion > 0 ? props.promptVersion : null;
  await loadPrompts();
  if (selectedPromptId.value) await loadVersions(selectedPromptId.value, true);
});

function hintText(): string {
  if (!selectedPromptId.value) return '可选：选择提示词库后固定一个已发布版本，运行时使用该版正文';
  if (loadingVersions.value) return '加载版本中…';
  if (!versions.value.length) return '该提示词暂无已发布版本，请先在提示词页发布';
  return '已引用提示词版本；直接修改上方正文会取消引用';
}
</script>

<template>
  <div class="wf-field">
    <label class="wf-label">
      引用提示词库
      <em>可选</em>
    </label>
    <div class="wf-grid-2">
      <NSelect
        :value="selectedPromptId"
        size="small"
        filterable
        clearable
        :loading="loadingPrompts"
        :disabled="disabled"
        :options="promptOptions"
        placeholder="选择提示词"
        @update:value="onPromptChange"
      />
      <NSelect
        :value="selectedVersion"
        size="small"
        :loading="loadingVersions"
        :disabled="disabled || !selectedPromptId || !versionOptions.length"
        :options="versionOptions"
        placeholder="选择版本"
        @update:value="onVersionChange"
      />
    </div>
    <div v-if="hintText()" class="wf-help">{{ hintText() }}</div>
  </div>
</template>
