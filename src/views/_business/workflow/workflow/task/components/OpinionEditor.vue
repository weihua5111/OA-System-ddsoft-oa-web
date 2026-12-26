/** * OpinionEditor - 意见编辑组件 * @description 审批意见编辑组件，支持富文本、附件上传、数据选择器 */
<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { NButton, NCard, NIcon, NInput, NModal, NPopover, NSpace, NUpload, useMessage } from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import { ServerOutline } from '@vicons/ionicons5';
import { fetchDel } from '@/service/api/file';
// 20261126-chenweihua：拦截可执行文件
import { beforeUploadGuard } from '@/utils/upload-guard';
import { getSessionToken } from '@/utils/auth/tokenStore';
import { getToken as getAccessToken } from '@/store/modules/auth/shared';
import { openFilePreview } from '@/components/file-viewer';

const props = withDefaults(
  defineProps<{
    /** 是否显示 */
    visible: boolean;
    /** 实例ID */
    instId?: string;
    /** 步骤ID */
    stepId?: string;
    /** 任务ID */
    taskId?: string;
    /** 意见ID */
    opinionId?: string;
    /** 初始内容 */
    initialContent?: string;
    /** 初始附件 */
    initialAttachments?: AttachmentItem[];
    /** 用户信息 */
    userName?: string;
    /** 部门名称 */
    deptName?: string;
    /** 登录名 */
    loginName?: string;
  }>(),
  {
    visible: false
  }
);

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'submit', data: OpinionData): void;
  (e: 'cancel'): void;
}>();

defineOptions({ name: 'OpinionEditor' });

/** 附件项 */
export interface AttachmentItem {
  id?: string;
  uid: string;
  name: string;
  url: string;
  relativeUrl?: string;
  size?: number;
  status?: string;
}

/** 意见数据 */
export interface OpinionData {
  content: string;
  attachments: AttachmentItem[];
}

const message = useMessage();

// 加载状态
const submitting = ref(false);

// 意见内容
const opinionContent = ref('');

// 附件列表
const fileList = ref<AttachmentItem[]>([]);

// 数据选择器引用
const dataSelectorRef = ref();

// 计算属性
// 20261017-chenweihua：原先从 localStorage 读 access_token —— 主链路早已改为内存令牌
// （tokenStore），这里读到的一定是 null，等于给上传请求发了空令牌。改为直接读内存令牌。
const token = computed(() => getSessionToken());

// 监听显示状态
watch(
  () => props.visible,
  val => {
    if (val) {
      // 初始化数据
      opinionContent.value = props.initialContent || '';
      fileList.value = props.initialAttachments || [];
    }
  }
);

// 监听初始内容变化
watch(
  () => props.initialContent,
  val => {
    opinionContent.value = val || '';
  }
);

watch(
  () => props.initialAttachments,
  val => {
    fileList.value = val || [];
  }
);

// 上传请求头
const uploadHeaders = computed(() => ({
  Authorization: `Bearer ${token.value}`
}));

// 上传地址
const uploadAction = computed(() => {
  return '/api/flow/common/upload?direName=procstepopi';
});

// 处理文件上传（NUpload 实际走 action 直传；此方法保留给自定义上传场景，入参为 naive 的 UploadFileInfo）
async function handleUpload(options: { file: UploadFileInfo }) {
  const { file } = options;
  const nativeFile = file.file;
  if (!nativeFile) return;

  try {
    const formData = new FormData();
    formData.append('file', nativeFile);

    // 模拟上传
    message.success(`${file.name} 上传成功`);

    // 添加到附件列表
    const newFile: AttachmentItem = {
      uid: file.id || String(Date.now()),
      name: file.name,
      url: URL.createObjectURL(nativeFile),
      size: nativeFile.size,
      status: 'done'
    };

    fileList.value.push(newFile);
  } catch (error) {
    message.error(`${file.name} 上传失败`);
  }
}

// 移除附件
async function handleRemove(options: { file: UploadFileInfo }) {
  const { file } = options;
  const fileItem = fileList.value.find(f => f.uid === file.id);

  if (fileItem?.relativeUrl) {
    try {
      await fetchDel({ path: [fileItem.relativeUrl] });
      message.success('删除成功');
    } catch {
      message.error('删除失败');
    }
  }

  fileList.value = fileList.value.filter(f => f.uid !== file.id);
}

// 预览附件
function previewFile(item: AttachmentItem) {
  if (!item?.url) return;
  openFilePreview({
    fileName: item.name || '文件',
    fileHref: item.url,
    fileSize: (item as any).fileSize ?? (item as any).size ?? null
  });
}

// 打开数据选择器
function openDataSelector() {
  // 触发数据选择器
  message.info('数据选择器功能');
}

// 插入数据选择内容
function insertDataContent(data: { url: string; title: string }[]) {
  if (!data || data.length === 0) return;

  let html = opinionContent.value;

  data.forEach(item => {
    html += `<a href="${item.url}" target="_blank">${item.title}</a><br/>`;
  });

  opinionContent.value = html;
}

// 提交意见
async function handleSubmit() {
  if (!opinionContent.value.trim()) {
    message.warning('请填写审批意见');
    return;
  }

  submitting.value = true;

  try {
    const data: OpinionData = {
      content: opinionContent.value,
      attachments: fileList.value
    };

    emit('submit', data);
    emit('update:visible', false);
    message.success('提交意见成功');

    // 重置
    opinionContent.value = '';
    fileList.value = [];
  } catch (error) {
    message.error('提交意见失败');
  } finally {
    submitting.value = false;
  }
}

// 取消
function handleCancel() {
  emit('update:visible', false);
  emit('cancel');
}

// 格式化文件大小
function formatFileSize(size?: number): string {
  if (!size) return '';
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(2)} KB`;
  return `${(size / (1024 * 1024)).toFixed(2)} MB`;
}

// 暴露方法
defineExpose({
  insertDataContent
});
</script>

<template>
  <NModal
    :show="visible"
    preset="dialog"
    title="编辑意见"
    :width="800"
    :loading="submitting"
    positive-text="提交"
    negative-text="取消"
    @update:show="val => emit('update:visible', val)"
    @positive-click="handleSubmit"
    @negative-click="handleCancel"
  >
    <NCard :bordered="false" content-style="padding: 0">
      <!-- 富文本编辑器 -->
      <div class="editor-wrapper">
        <NInput
          v-model:value="opinionContent"
          type="textarea"
          :rows="8"
          placeholder="请输入审批意见..."
          show-count
          maxlength="5000"
        />
      </div>

      <!-- 附件和工具栏 -->
      <div class="toolbar">
        <NUpload
          :file-list="fileList as unknown as UploadFileInfo[]"
          :action="uploadAction"
          :before-upload="({ file }: { file: UploadFileInfo }) => beforeUploadGuard(file)"
          :headers="uploadHeaders"
          multiple
          :max="10"
          :show-file-list="false"
          accept="*"
          @update:file-list="list => (fileList = list as unknown as AttachmentItem[])"
        >
          <NButton size="small">
            <template #icon>
              <Icon icon="ion:-paper-clip-outlined" aria-hidden="true" />
            </template>
            附件
          </NButton>
        </NUpload>

        <NButton size="small" @click="openDataSelector">
          <template #icon>
            <NIcon aria-hidden="true"><ServerOutline /></NIcon>
          </template>
          数据选择器
        </NButton>
      </div>

      <!-- 附件预览列表 -->
      <div v-if="fileList.length > 0" class="attachment-list">
        <div
          v-for="item in fileList"
          :key="item.uid"
          class="attachment-item"
          role="button"
          tabindex="0"
          @click="previewFile(item)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <NIcon size="20" class="attachment-icon" aria-hidden="true" />
          <div class="attachment-info">
            <div class="attachment-name">{{ item.name }}</div>
            <div class="attachment-size">{{ formatFileSize(item.size) }}</div>
          </div>
          <NButton
            size="tiny"
            quaternary
            type="error"
            @click.stop="handleRemove({ file: { id: item.uid } as unknown as UploadFileInfo })"
          >
            删除
          </NButton>
        </div>
      </div>
    </NCard>
  </NModal>
</template>

<style scoped>
.editor-wrapper {
  padding: 16px;
  border-bottom: 1px solid var(--line-color);
}

.toolbar {
  display: flex;
  gap: 12px;
  padding: 12px 16px;
  background: var(--hover-bg-color);
}

.attachment-list {
  padding: 12px 16px;
  border-top: 1px solid var(--line-color);
}

.attachment-item {
  display: flex;
  align-items: center;
  padding: 8px 12px;
  margin-bottom: 8px;
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--line-color);
  border-radius: 6px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.attachment-item:hover {
  border-color: rgb(var(--primary-color));
  background: #f0f9ff;
}

.attachment-icon {
  color: var(--text-2);
  margin-right: 12px;
}

.attachment-info {
  flex: 1;
  min-width: 0;
}

.attachment-name {
  font-size: 14px;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.attachment-size {
  font-size: 12px;
  color: var(--text-3);
  margin-top: 2px;
}
</style>
