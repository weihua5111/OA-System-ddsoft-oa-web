<script lang="ts" setup>
/**
 * 2026-09-15 chenweihua：下载面板「导入 JSON」；与导出 JSON 成对，海报图/PDF 默认关闭时仍可用
 */
import { ref } from 'vue';
import { ElMessage } from 'element-plus';
import useHandleTemplate from '@/views/design/hooks/useHandleTemplate';
import useCanvasScale from '@/views/design/hooks/useCanvasScale';

const emit = defineEmits<{ (event: 'close'): void }>();

const { addTemplate } = useHandleTemplate();
const { setCanvasTransform } = useCanvasScale();

const fileInputRef = ref<HTMLInputElement | null>(null);
const rawText = ref('');
const loading = ref(false);

const pickFile = () => fileInputRef.value?.click();

const onFileChange = async (e: Event) => {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  try {
    rawText.value = await file.text();
  } catch {
    ElMessage.error('读取文件失败');
  }
};

const doImport = async () => {
  const text = rawText.value.trim();
  if (!text) {
    ElMessage.warning('请选择文件或粘贴 JSON');
    return;
  }
  loading.value = true;
  try {
    const parsed = JSON.parse(text) as unknown;
    const template = Array.isArray(parsed) ? parsed[0] : parsed;
    if (!template || typeof template !== 'object') {
      ElMessage.error('JSON 格式无效');
      return;
    }
    await addTemplate(template as any);
    setCanvasTransform();
    ElMessage.success('JSON 已导入');
    emit('close');
  } catch (err: any) {
    ElMessage.error(err?.message || '导入失败，请检查 JSON');
  } finally {
    loading.value = false;
  }
};
</script>

<template>
  <div class="import-json-dialog">
    <div class="hint">选择或粘贴页面 JSON（支持当前编辑器导出的模板结构）</div>
    <input ref="fileInputRef" class="file-input" type="file" accept=".json,application/json" @change="onFileChange" />
    <ElButton class="pick-btn" @click="pickFile">选择 JSON 文件</ElButton>
    <ElInput v-model="rawText" class="paste-area" type="textarea" :rows="12" placeholder="或在此粘贴 JSON 文本" />
    <div class="btns">
      <ElButton class="btn export" type="primary" :loading="loading" @click="doImport">导入 JSON</ElButton>
      <ElButton class="btn close" @click="emit('close')">关闭</ElButton>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.import-json-dialog {
  height: 100%;
  display: flex;
  flex-direction: column;
  padding: 8px 4px;
  box-sizing: border-box;
}
.hint {
  font-size: 12px;
  color: #666;
  margin-bottom: 8px;
}
.file-input {
  display: none;
}
.pick-btn {
  align-self: flex-start;
  margin-bottom: 8px;
}
.paste-area {
  flex: 1;
  min-height: 200px;
}
.btns {
  width: 100%;
  height: 72px;
  display: flex;
  justify-content: center;
  align-items: center;
  .export {
    flex: 1;
    max-width: 200px;
  }
  .close {
    width: 100px;
    margin-left: 10px;
  }
}
</style>
