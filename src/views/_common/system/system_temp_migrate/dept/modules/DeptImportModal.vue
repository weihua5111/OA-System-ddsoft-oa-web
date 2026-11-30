<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { UploadFileInfo } from 'naive-ui';
import { getToken } from '@/store/modules/auth/shared';
// 20261126-chenweihua：拦截可执行文件
import { beforeUploadGuard } from '@/utils/upload-guard';
import { useDownload } from '@/hooks/business/download';
import { getServiceBaseURL } from '@/utils/service';
import type FileUpload from '@/components/custom/file-upload.vue';
import { $t } from '@/locales';

const emit = defineEmits<Emits>();

defineOptions({
  name: 'DeptImportModal'
});

interface Emits {
  (e: 'submitted'): void;
}

const { download } = useDownload();
const { baseURL } = getServiceBaseURL(import.meta.env);

const headers = computed(() => ({
  Authorization: `Bearer ${getToken()}`,
  clientid: import.meta.env.VITE_APP_CLIENT_ID!
}));

const uploadRef = ref<typeof FileUpload>();
const message = ref<string>('');
const success = ref<boolean>(false);

const visible = defineModel<boolean>('visible', {
  default: false
});

const data = ref<Record<string, any>>({
  updateSupport: false
});

const fileList = ref<UploadFileInfo[]>([]);

/**
 * 解析上传响应文本。
 * 网关或代理可能返回非 JSON（如 HTML 错误页、空响应），直接 JSON.parse 会抛异常
 * 中断上传回调，用户只能看到白屏；这里统一兜底成空对象，由调用方给默认文案。
 */
function parseUploadResponse(text?: string | null): { code?: number; msg?: string } {
  if (!text) return {};
  try {
    return JSON.parse(text) as { code?: number; msg?: string };
  } catch {
    return {};
  }
}

function closeDrawer() {
  visible.value = false;
  if (success.value) {
    emit('submitted');
  }
}

async function handleSubmit() {
  fileList.value.forEach(item => {
    item.status = 'pending';
  });
  uploadRef.value?.submit();
}

function isErrorState(xhr: XMLHttpRequest) {
  const { code } = parseUploadResponse(xhr?.responseText);
  return code !== 200;
}

function handleFinish(options: { file: UploadFileInfo; event?: ProgressEvent }) {
  const { file, event } = options;
  // @ts-expect-error Ignore type errors
  const { msg } = parseUploadResponse(event?.target?.responseText);
  message.value = msg || '';
  window.$message?.success($t('common.importSuccess'));
  success.value = true;
  return file;
}

function handleError(options: { file: UploadFileInfo; event?: ProgressEvent }) {
  const { event } = options;
  // @ts-expect-error Ignore type errors
  const { msg } = parseUploadResponse(event?.target?.responseText);
  message.value = msg || $t('common.importFail');
  // 后端返回的 msg 走文本渲染，不再塞进 innerHTML，避免错误回显携带 HTML 时被当成标签执行
  window.$message?.error(message.value);
  success.value = false;
}

function handleDownloadTemplate() {
  download(
    '/system/dept/template',
    {},
    `${$t('page.system.dept.title')}_${$t('common.importTemplate')}_${new Date().getTime()}.xlsx`
  );
}

watch(visible, () => {
  if (visible.value) {
    data.value.updateSupport = false;
    fileList.value = [];
    success.value = false;
    message.value = '';
  }
});
</script>

<template>
  <NModal
    v-model:show="visible"
    :title="$t('common.import')"
    preset="card"
    :bordered="false"
    display-directive="show"
    class="max-w-90% w-600px"
    @close="closeDrawer"
  >
    <NUpload
      ref="uploadRef"
      v-model:file-list="fileList"
      :action="`${baseURL}/system/dept/importData`"
      :before-upload="({ file }: { file: UploadFileInfo }) => beforeUploadGuard(file)"
      :headers="headers"
      :data="data"
      :max="1"
      :file-size="50"
      accept=".xls,.xlsx"
      :multiple="false"
      directory-dnd
      :default-upload="false"
      list-type="text"
      :is-error-state="isErrorState"
      @finish="handleFinish"
      @error="handleError"
    >
      <NUploadDragger>
        <div class="mb-12px flex-center">
          <SvgIcon icon="material-symbols:unarchive-outline" class="text-58px color-#d8d8db dark:color-#a1a1a2" />
        </div>
        <NText class="text-16px">{{ $t('common.importTip') }}</NText>
        <NP depth="3" class="mt-8px text-center">
          {{ $t('common.importSize') }}
          <b class="text-red-500">50MB</b>
          {{ $t('common.importFormat') }}
          <b class="text-red-500">xls/xlsx</b>
          {{ $t('common.importEnd') }}
        </NP>
      </NUploadDragger>
    </NUpload>
    <div class="mt-16px flex-center">
      <NCheckbox v-model:checked="data.updateSupport">{{ $t('common.updateExisting') }}</NCheckbox>
    </div>

    <NAlert
      v-if="message"
      :title="$t('common.importResult')"
      :type="success ? 'success' : 'error'"
      :bordered="false"
      class="mt-16px"
    >
      <NScrollbar class="max-h-200px">
        <span class="whitespace-pre-wrap">{{ message }}</span>
      </NScrollbar>
    </NAlert>
    <template #footer>
      <NSpace justify="end" :size="16">
        <NButton @click="handleDownloadTemplate">{{ $t('common.downloadTemplate') }}</NButton>
        <NButton type="primary" @click="handleSubmit">{{ $t('common.import') }}</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped></style>
