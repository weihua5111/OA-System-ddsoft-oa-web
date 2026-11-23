/** * FormDetail - 表单详情查看组件 * @description 查看表单详情，支持多种表单类型渲染 */
<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import {
  NCard,
  NDescriptions,
  NDescriptionsItem,
  NEmpty,
  NGrid,
  NGridItem,
  NIcon,
  NModal,
  NSpin,
  NTabPane,
  NTabs,
  useMessage
} from 'naive-ui';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import { resolveSafeUrl, safeOpenUrl } from '@/utils/safeUrl';
import { openFilePreview } from '@/components/file-viewer';
import DynamicRenderer from '@/views/_business/form-designer/form-designer/components/DynamicRenderer.vue';

const props = defineProps<{
  /** 是否显示 */
  visible: boolean;
  /** 标题 */
  title?: string;
  /** 表单名称 */
  formName?: string;
  /** 表单配置 */
  fields?: FormFieldConfig[];
  /** 表单数据 */
  data?: Record<string, unknown>;
  /** 附件列表 */
  attachments?: AttachmentItem[];
  /** 是否只读 */
  readOnly?: boolean;
  /** 表单类型: 1=动态表单, 2=富文本, 3=其他 */
  formType?: 1 | 2 | 3;
  /** 富文本内容 */
  richTextContent?: string;
  /** 流程ID */
  flowId?: string;
  /** 步骤ID */
  stepId?: string;
  /** 实例ID */
  instId?: string;
}>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'save', data: Record<string, unknown>): void;
  (e: 'ok'): void;
}>();

defineOptions({ name: 'FormDetail' });

/** 表单字段配置 */
export interface FormFieldConfig {
  fieldId: string;
  fieldName: string;
  fieldType: string;
  required?: boolean;
  options?: Array<{ label: string; value: unknown }>;
  placeholder?: string;
}

/** 表单数据项 */
export interface FormDataItem {
  fieldId: string;
  fieldName: string;
  fieldValue: unknown;
}

/** 附件项 */
export interface AttachmentItem {
  id: string;
  name: string;
  url: string;
  size?: number;
  uploadTime?: string;
}

const message = useMessage();

// 加载状态
const spinning = ref(false);

// 编辑器引用
const editorRef = ref();

// 计算属性
const isReadOnly = computed(() => props.readOnly ?? true);
const modalTitle = computed(() => props.title || props.formName || '表单详情');

// 监听显示状态
watch(
  () => props.visible,
  val => {
    if (val) {
      loadFormData();
    }
  }
);

// 加载表单数据
async function loadFormData() {
  spinning.value = true;
  try {
    // 模拟数据加载
    // 实际应该根据 flowId, stepId, instId 调用API获取数据
    await new Promise(resolve => setTimeout(resolve, 300));
  } finally {
    spinning.value = false;
  }
}

// 关闭弹窗
function handleCancel() {
  emit('update:visible', false);
}

// 保存
function handleSave() {
  if (!isReadOnly.value) {
    // 获取表单数据
    const formData = getFormData();
    emit('save', formData);
  }
  emit('update:visible', false);
  emit('ok');
}

// 获取表单数据
function getFormData(): Record<string, unknown> {
  if (editorRef.value?.getValue) {
    return editorRef.value.getValue();
  }
  return props.data || {};
}

// 预览附件
function previewAttachment(item: AttachmentItem) {
  if (!item?.url) return;
  openFilePreview({
    fileName: item.name || '文件',
    fileHref: item.url,
    fileSize: (item as any).fileSize ?? (item as any).size ?? null
  });
}

// 下载附件
function downloadAttachment(item: AttachmentItem) {
  const link = document.createElement('a');
  link.href = item.url;
  link.download = item.name;
  link.click();
}

// 格式化文件大小
function formatFileSize(size?: number): string {
  if (!size) return '-';
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(2)} KB`;
  return `${(size / (1024 * 1024)).toFixed(2)} MB`;
}

// 获取字段值
function getFieldValue(fieldId: string): unknown {
  if (!props.data) return undefined;
  return props.data[fieldId];
}

// 20261112-chenweihua：image 字段值由表单提交者控制，javascript: 经 window.open 在审批人
// 浏览器同源执行（审计 C3）——渲染与点击都先过协议白名单，非法值按空处理
function safeImageUrl(value: unknown): string {
  return resolveSafeUrl(String(value ?? ''));
}

// 判断是否为图片
function isImage(url?: string): boolean {
  if (!url) return false;
  return /\.(jpeg|jpg|png|gif|bmp|webp)$/i.test(url);
}

// 获取附件图标类型
function getAttachmentIcon(item: AttachmentItem): string {
  const ext = item.name.split('.').pop()?.toLowerCase() || '';
  if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'].includes(ext)) return 'image';
  if (['doc', 'docx'].includes(ext)) return 'word';
  if (['xls', 'xlsx'].includes(ext)) return 'excel';
  if (['pdf'].includes(ext)) return 'pdf';
  if (['zip', 'rar', '7z'].includes(ext)) return 'archive';
  return 'file';
}
</script>

<template>
  <NModal
    :show="visible"
    preset="dialog"
    :title="modalTitle"
    :width="900"
    :mask-closable="false"
    positive-text="保存"
    negative-text="关闭"
    @update:show="val => emit('update:visible', val)"
    @positive-click="handleSave"
    @negative-click="handleCancel"
  >
    <NSpin :show="spinning">
      <!-- 富文本表单 -->
      <div v-if="formType === 2 && richTextContent" class="rich-text-content">
        <div v-html="sanitizeRichTextHtml(richTextContent)" />
      </div>

      <!-- 动态表单 -->
      <div v-else-if="formType === 1 && fields?.length">
        <NGrid :cols="2" :x-gap="16" :y-gap="16">
          <NGridItem v-for="field in fields" :key="field.fieldId">
            <NDescriptionsItem :label="field.fieldName">
              <template v-if="field.fieldType === 'select'">
                {{ field.options?.find(o => o.value === getFieldValue(field.fieldId))?.label || '-' }}
              </template>
              <template v-else-if="field.fieldType === 'switch'">
                {{ getFieldValue(field.fieldId) ? '是' : '否' }}
              </template>
              <template v-else-if="field.fieldType === 'image'">
                <img
                  v-if="safeImageUrl(getFieldValue(field.fieldId))"
                  :src="safeImageUrl(getFieldValue(field.fieldId))"
                  class="preview-image"
                  @click="() => safeOpenUrl(String(getFieldValue(field.fieldId)))"
                />
                <span v-else>-</span>
              </template>
              <template v-else>
                {{ getFieldValue(field.fieldId) ?? '-' }}
              </template>
            </NDescriptionsItem>
          </NGridItem>
        </NGrid>
      </div>

      <!-- 通用表单详情 -->
      <div v-else-if="data && Object.keys(data).length > 0">
        <NDescriptions :column="2" bordered label-placement="left">
          <NDescriptionsItem v-for="(value, key) in data" :key="key" :label="String(key)">
            {{ value ?? '-' }}
          </NDescriptionsItem>
        </NDescriptions>
      </div>

      <!-- 无数据 -->
      <NEmpty v-else description="暂无表单数据" />

      <!-- 附件列表 -->
      <NCard v-if="attachments?.length" title="附件" size="small" class="attachment-card">
        <div class="attachment-list">
          <div
            v-for="item in attachments"
            :key="item.id"
            class="attachment-item"
            role="button"
            tabindex="0"
            @click="previewAttachment(item)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="attachment-icon">
              <NIcon size="24" aria-hidden="true" />
            </div>
            <div class="attachment-info">
              <div class="attachment-name">{{ item.name }}</div>
              <div class="attachment-meta">
                <span>{{ formatFileSize(item.size) }}</span>
                <span v-if="item.uploadTime">{{ item.uploadTime }}</span>
              </div>
            </div>
          </div>
        </div>
      </NCard>
    </NSpin>
  </NModal>
</template>

<style scoped>
.rich-text-content {
  min-height: 300px;
  padding: 16px;
  border: 1px solid var(--line-color);
  border-radius: 8px;
  background: var(--hover-bg-color);
  overflow: auto;
}

.rich-text-content :deep(img) {
  max-width: 100%;
  height: auto;
}

.preview-image {
  max-width: 200px;
  max-height: 150px;
  cursor: pointer;
  border-radius: 4px;
  transition: transform 0.3s;
}

.preview-image:hover {
  transform: scale(1.05);
}

.attachment-card {
  margin-top: 16px;
}

.attachment-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 12px;
}

.attachment-item {
  display: flex;
  align-items: center;
  padding: 12px;
  border: 1px solid var(--line-color);
  border-radius: 8px;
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
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--hover-bg-color);
  border-radius: 8px;
  margin-right: 12px;
  color: var(--text-2);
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

.attachment-meta {
  font-size: 12px;
  color: var(--text-3);
  margin-top: 4px;
  display: flex;
  gap: 8px;
}
</style>
