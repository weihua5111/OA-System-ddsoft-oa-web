<script setup lang="ts">
import { getLocale } from '@/utils/format';
/**
 * 审批表单打印组件 - StepFormPrint
 *
 * 功能:
 * 1. 审批表单数据预览（只读模式）
 * 2. 打印按钮（触发浏览器打印）
 * 3. 打印样式优化（去掉页眉页脚、设置打印边距等）
 * 4. 支持字体大小调整
 * 5. 支持选择打印内容（标题、表单、附件、意见等）
 *
 * 路由参数:
 * - instanceId: 流程实例ID
 * - stepId: 步骤ID（可选）
 * - taskId: 任务ID（可选）
 *
 * 性能优化:
 * - 使用 defineOptions 替代 options API
 * - TypeScript 严格类型
 * - 响应式数据缓存
 */
import { defineOptions } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { reactive, ref, computed, onMounted, watch } from 'vue';
import {
  NCard,
  NSpace,
  NButton,
  NCheckbox,
  NSelect,
  NCheckboxGroup,
  NSpin,
  NEmpty,
  NDescriptions,
  NDescriptionsItem,
  NIcon,
  NAvatar,
  NTag,
  NRate,
  NDivider,
  useMessage,
} from 'naive-ui';
import { Icon } from '@iconify/vue';;
import { ClockCircleOutlined } from '@vicons/antd';
import {
  fetchPrintData,
  fetchPrintProfile,
  fetchPrintOpinions,
  fetchPrintAttachments,
  FONT_SIZE_OPTIONS,
  PRINT_CONTENT_OPTIONS,
  type PrintOptions,
} from '@/service/api/workflow/print';
import type {
  FlowProfile,
  FlowOpinion,
  FlowAttachment,
  HeadField,
} from '@/service/api/workflow/types';

defineOptions({ name: 'StepFormPrint' });

const route = useRoute();
const router = useRouter();
const message = useMessage();

// ==================== 类型定义 ====================

/** 打印组件Props */
interface PrintProps {
  /** 流程实例ID */
  instanceId?: string;
  /** 步骤ID */
  stepId?: string;
  /** 任务ID */
  taskId?: string;
  /** 是否只读模式 */
  readonly?: boolean;
}

/** 表单配置项 */
interface FormConfigItem {
  type?: string;
  label?: string;
  field?: string;
  value?: unknown;
  required?: boolean;
  options?: Array<{ label: string; value: string }>;
  placeholder?: string;
  maxLength?: number;
  min?: number;
  max?: number;
  step?: number;
  rows?: number;
  cols?: number;
  multiple?: boolean;
  disabled?: boolean;
  readonly?: boolean;
  rules?: Array<{ required?: boolean; message?: string; pattern?: RegExp }>;
  children?: FormConfigItem[];
  [key: string]: unknown;
}

/** 表单配置 */
interface FormConfig {
  fields?: FormConfigItem[];
  layout?: string;
  [key: string]: unknown;
}

// ==================== 状态 ====================

/** 组件属性 */
const props = withDefaults(defineProps<PrintProps>(), {
  instanceId: '',
  stepId: '',
  taskId: '',
  readonly: true,
});

/** 加载状态 */
const loading = ref(false);

/** 流程概况数据 */
const profile = ref<FlowProfile | null>(null);

/** 表单配置 */
const formConfig = ref<FormConfig | null>(null);

/** 表单数据 */
const formData = ref<Record<string, unknown>>({});

/** 审批意见列表 */
const opinions = ref<FlowOpinion[]>([]);

/** 附件列表 */
const attachments = ref<FlowAttachment[]>([]);

/** 头部字段列表 */
const headFieldList = ref<HeadField[]>([]);

/** 打印内容选项 */
const printContent = ref<string[]>([
  'title',
  'form',
  'attachment',
  'feedback',
  'headField',
]);

/** 打印字体大小 */
const printFontSize = ref<string>('14px');

/** 打印内容选项列表 */
const contentOptions = computed(() =>
  PRINT_CONTENT_OPTIONS.map((opt) => ({
    label: opt.label,
    value: opt.value,
  }))
);

/** 字体大小选项列表 */
const fontSizeOptions = computed(() =>
  FONT_SIZE_OPTIONS.map((opt) => ({
    label: opt.label,
    value: opt.value,
  }))
);

/** 打印区域引用 */
const printRef = ref<HTMLElement | null>(null);

// ==================== 计算属性 ====================

/** 流程实例ID（优先使用props，其次使用路由参数） */
const instanceId = computed(() => props.instanceId || (route.query.instanceId as string) || '');

/** 步骤ID */
const stepId = computed(() => props.stepId || (route.query.stepId as string) || '');

/** 任务ID */
const taskId = computed(() => props.taskId || (route.query.taskId as string) || '');

/** 是否显示标题区域 */
const showTitle = computed(() => printContent.value.includes('title'));

/** 是否显示表单区域 */
const showForm = computed(() => printContent.value.includes('form'));

/** 是否显示附件区域 */
const showAttachment = computed(() => printContent.value.includes('attachment') || printContent.value.includes('accessory'));

/** 是否显示意见反馈区域 */
const showFeedback = computed(() => printContent.value.includes('feedback'));

/** 是否显示头部字段区域 */
const showHeadField = computed(() => printContent.value.includes('headField'));

/** 紧急程度配置 */
const urgencyConfig = computed(() => {
  const config: Record<string, { type: 'default' | 'warning' | 'error' | 'success'; label: string }> = {
    general: { type: 'default', label: '一般' },
    urgent: { type: 'warning', label: '紧急' },
    very_urgent: { type: 'error', label: '非常紧急' },
  };
  return config[profile.value?.urgency as string] || config.general;
});

// ==================== 生命周期 ====================

onMounted(async () => {
  if (!instanceId.value) {
    message.warning('缺少流程实例ID参数');
    return;
  }
  await loadPrintData();
});

// ==================== 数据加载 ====================

/** 加载打印数据 */
async function loadPrintData() {
  loading.value = true;
  try {
    // 并行加载所有数据
    const [profileRes, opinionsRes, attachmentsRes] = await Promise.allSettled([
      fetchPrintProfile(instanceId.value, stepId.value, taskId.value),
      fetchPrintOpinions({ instanceId: instanceId.value, stepId: stepId.value }),
      fetchPrintAttachments({ instanceId: instanceId.value, stepId: stepId.value }),
    ]);

    // 处理流程概况
    if (profileRes.status === 'fulfilled') {
      profile.value = profileRes.value.data || profileRes.value;
      headFieldList.value = profile.value?.headFieldList || [];
    }

    // 处理意见列表
    if (opinionsRes.status === 'fulfilled') {
      opinions.value = opinionsRes.value.data || opinionsRes.value || [];
    }

    // 处理附件列表
    if (attachmentsRes.status === 'fulfilled') {
      attachments.value = attachmentsRes.value.data || attachmentsRes.value || [];
    }
  } catch (error: unknown) {
    const err = error as Error;
    message.error(err.message || '加载打印数据失败');
  } finally {
    loading.value = false;
  }
}

/** 刷新数据 */
async function handleRefresh() {
  await loadPrintData();
  message.success('刷新成功');
}

// ==================== 打印功能 ====================

/** 执行打印 */
function handlePrint() {
  // 触发浏览器打印
  window.print();
}

/** 打印预览提示 */
function handlePrintPreview() {
  message.info('请使用浏览器打印预览功能（Ctrl+P）查看效果');
}

// ==================== 工具方法 ====================

/** 格式化时间 */
function formatTime(time?: string): string {
  if (!time) return '-';
  try {
    return new Date(time).toLocaleString(getLocale());
  } catch {
    return time;
  }
}

/** 格式化日期 */
function formatDate(date?: string): string {
  if (!date) return '-';
  try {
    return new Date(date).toLocaleDateString(getLocale());
  } catch {
    return date;
  }
}

/** 格式化文件大小 */
function formatFileSize(size?: number): string {
  if (!size) return '-';
  if (size < 1024) return size + ' B';
  if (size < 1024 * 1024) return (size / 1024).toFixed(2) + ' KB';
  return (size / (1024 * 1024)).toFixed(2) + ' MB';
}

/** 获取意见结果类型 */
function getOpinionResultType(result?: string): 'success' | 'error' | 'default' {
  const typeMap: Record<string, 'success' | 'error' | 'default'> = {
    pass: 'success',
    agree: 'success',
    completed: 'success',
    reject: 'error',
    disagree: 'error',
  };
  return typeMap[result as string] || 'default';
}

/** 获取意见结果文本 */
function getOpinionResultText(result?: string): string {
  const textMap: Record<string, string> = {
    pass: '同意',
    agree: '同意',
    completed: '已完成',
    reject: '不同意',
    disagree: '不同意',
  };
  return textMap[result as string] || '审批中';
}

/** 头像加载失败处理 */
function handleAvatarError(e: Event) {
  const target = e.target as HTMLImageElement;
  if (target.src && !target.src.includes('touxiang.jpg')) {
    target.src = '/image/touxiang.svg';
  }
}

// ==================== 导出 ====================

defineExpose({
  loadPrintData,
  handlePrint,
  handleRefresh,
});
</script>

<template>
  <div class="step-form-print-container">
    <NSpin :show="loading">
      <!-- 打印工具栏 -->
      <NCard id="no-print" class="print-toolbar" :bordered="false">
        <NSpace align="center" :wrap="true">
          <NButton type="primary" @click="handlePrint">
            <template #icon>
              <Icon icon="ion:-printer-outlined" aria-hidden="true" />
            </template>
            打印
          </NButton>
          <NButton @click="handlePrintPreview">
            <template #icon>
              <NIcon aria-hidden="true"><ClockCircleOutlined /></NIcon>
            </template>
            打印预览
          </NButton>
          <NDivider vertical />
          <NCheckboxGroup v-model:value="printContent">
            <NSpace>
              <NCheckbox v-for="opt in contentOptions" :key="opt.value" :value="opt.value" :label="opt.label" />
            </NSpace>
          </NCheckboxGroup>
          <NDivider vertical />
          <NSpace align="center">
            <span>字体大小:</span>
            <NSelect
              v-model:value="printFontSize"
              :options="fontSizeOptions"
              style="width: 100px"
              size="small"
            />
          </NSpace>
        </NSpace>
      </NCard>

      <!-- 打印内容区域 -->
      <div id="dvData" ref="printRef" class="print-content" :style="{ fontSize: printFontSize }">
        <!-- 标题区域 -->
        <div v-if="showTitle && profile" class="print-section title-section">
          <div class="section-header">
            <h1 class="flow-title">{{ profile.title || profile.definitionName }}</h1>
            <div class="flow-meta">
              <NTag :type="urgencyConfig.type" size="small">{{ urgencyConfig.label }}</NTag>
              <span class="meta-item">
                <span class="meta-label">流水号:</span>
                <span class="meta-value">{{ profile.businessKey || '-' }}</span>
              </span>
              <span class="meta-item">
                <span class="meta-label">发起人:</span>
                <span class="meta-value">{{ profile.starterName || '-' }}</span>
              </span>
              <span class="meta-item">
                <span class="meta-label">发起部门:</span>
                <span class="meta-value">{{ profile.deptName || '-' }}</span>
              </span>
              <span class="meta-item">
                <span class="meta-label">开始时间:</span>
                <span class="meta-value">{{ formatTime(profile.startTime) }}</span>
              </span>
            </div>
          </div>
        </div>

        <!-- 头部字段区域 -->
        <div v-if="showHeadField && headFieldList.length > 0" class="print-section head-field-section">
          <div class="section-header">
            <h3 class="section-title">摘要信息</h3>
          </div>
          <NDescriptions :column="4" bordered size="small">
            <NDescriptionsItem
              v-for="(field, index) in headFieldList"
              :key="index"
              :label="field.label"
            >
              <template v-if="field.type === 'image'">
                <img :src="field.value" alt="" style="max-width: 100px; max-height: 60px" />
              </template>
              <template v-else>
                {{ field.value }}
              </template>
            </NDescriptionsItem>
          </NDescriptions>
        </div>

        <!-- 表单区域 -->
        <div v-if="showForm" class="print-section form-section">
          <div class="section-header">
            <h3 class="section-title">表单信息</h3>
          </div>
          <div class="form-content">
            <NEmpty v-if="!formConfig" description="暂无表单数据">
              <template #icon>
                <NEmpty description="表单加载中..." />
              </template>
            </NEmpty>
            <!-- 表单渲染将通过 DynamicRenderer 组件实现 -->
            <div v-else class="form-renderer-placeholder">
              表单内容区域（需要集成表单渲染器）
            </div>
          </div>
        </div>

        <!-- 附件区域 -->
        <div v-if="showAttachment && attachments.length > 0" class="print-section attachment-section">
          <div class="section-header">
            <h3 class="section-title">
              <Icon icon="ion:-paper-clip-outlined" aria-hidden="true" />
              公共附件
            </h3>
          </div>
          <div class="attachment-list">
            <div v-for="att in attachments" :key="att.id" class="attachment-item">
              <Icon icon="ion:-paper-clip-outlined" aria-hidden="true" />
              <a :href="att.fileUrl" target="_blank" class="attachment-link">
                {{ att.fileName }}
              </a>
              <span class="attachment-meta">
                ({{ att.uploadUserName || '未知' }} {{ formatDate(att.createTime) }}
                {{ formatFileSize(att.fileSize) }})
              </span>
            </div>
          </div>
        </div>

        <!-- 意见反馈区域 -->
        <div v-if="showFeedback && opinions.length > 0" class="print-section feedback-section">
          <div class="section-header">
            <h3 class="section-title">审批意见</h3>
          </div>
          <div class="opinion-list">
            <div v-for="opi in opinions" :key="opi.id" class="opinion-item">
              <div class="opinion-header">
                <div class="opinion-user">
                  <NAvatar
                    :src="opi.userAvatar ? '/api' + opi.userAvatar : undefined"
                    :fallback-src="'/image/touxiang.svg'"
                    :size="40"
                    round
                    @error="handleAvatarError"
                  />
                  <div class="user-info">
                    <span class="user-name">{{ opi.userName }}</span>
                    <span class="user-dept">{{ opi.stepName || '审批' }}</span>
                  </div>
                </div>
                <div class="opinion-meta">
                  <NTag :type="getOpinionResultType(opi.result)" size="small">
                    {{ getOpinionResultText(opi.result) }}
                  </NTag>
                  <span class="opinion-time">{{ formatTime(opi.createTime) }}</span>
                </div>
              </div>
              <div v-if="opi.content" class="opinion-content">
                {{ opi.content }}
              </div>
              <div v-if="opi.attachments && opi.attachments.length > 0" class="opinion-attachments">
                <span class="attachment-label">附件:</span>
                <a
                  v-for="att in opi.attachments"
                  :key="att.id"
                  :href="att.fileUrl"
                  target="_blank"
                  class="opinion-attachment"
                >
                  {{ att.fileName }}
                </a>
              </div>
            </div>
          </div>
        </div>

        <!-- 无数据提示 -->
        <NEmpty
          v-if="!profile && !loading"
          description="暂无打印数据"
          class="empty-state"
        />
      </div>
    </NSpin>
  </div>
</template>

<style scoped>
/* ==================== 容器样式 ==================== */
.step-form-print-container {
  padding: 16px;
  max-width: 1200px;
  margin: 0 auto;
  min-height: 100vh;
}

/* ==================== 工具栏样式 ==================== */
.print-toolbar {
  margin-bottom: 16px;
  border-radius: 8px;
}

/* ==================== 打印内容区域 ==================== */
.print-content {
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  padding: 24px;
  min-height: 400px;
}

/* ==================== 打印区块样式 ==================== */
.print-section {
  margin-bottom: 24px;
  padding-bottom: 24px;
  border-bottom: 1px solid #e8e8e8;
}

.print-section:last-child {
  border-bottom: none;
  margin-bottom: 0;
  padding-bottom: 0;
}

/* ==================== 标题区域样式 ==================== */
.title-section .section-header {
  text-align: center;
}

.flow-title {
  font-size: 24px;
  font-weight: bold;
  color: #1890ff;
  margin-bottom: 16px;
}

.flow-meta {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  gap: 16px;
  color: #666;
}

.meta-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.meta-label {
  color: #999;
}

.meta-value {
  color: #333;
}

/* ==================== 区块标题样式 ==================== */
.section-header {
  margin-bottom: 16px;
}

.section-title {
  font-size: 16px;
  font-weight: bold;
  color: #333;
  margin: 0;
  padding-bottom: 8px;
  border-bottom: 2px solid #1890ff;
  display: inline-block;
}

/* ==================== 附件样式 ==================== */
.attachment-list {
  padding: 8px 0;
}

.attachment-item {
  padding: 8px 12px;
  display: flex;
  align-items: center;
  gap: 8px;
  border-bottom: 1px dashed #e8e8e8;
}

.attachment-item:last-child {
  border-bottom: none;
}

.attachment-link {
  color: #1890ff;
  text-decoration: none;
}

.attachment-link:hover {
  text-decoration: underline;
}

.attachment-meta {
  color: #999;
  font-size: 12px;
}

/* ==================== 意见反馈样式 ==================== */
.opinion-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.opinion-item {
  background: var(--hover-bg-color);
  border-radius: 8px;
  padding: 16px;
  border: 1px solid #e8e8e8;
}

.opinion-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.opinion-user {
  display: flex;
  align-items: center;
  gap: 12px;
}

.user-info {
  display: flex;
  flex-direction: column;
}

.user-name {
  font-weight: bold;
  color: #1890ff;
}

.user-dept {
  font-size: 12px;
  color: #999;
}

.opinion-meta {
  display: flex;
  align-items: center;
  gap: 12px;
}

.opinion-time {
  color: #999;
  font-size: 12px;
}

.opinion-content {
  color: #333;
  line-height: 1.6;
  padding: 12px;
  background: rgb(var(--container-bg-color));
  border-radius: 4px;
  margin-bottom: 12px;
}

.opinion-attachments {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.attachment-label {
  color: #999;
  font-weight: bold;
}

.opinion-attachment {
  color: #1890ff;
  margin-right: 8px;
}

/* ==================== 空状态样式 ==================== */
.empty-state {
  padding: 60px 0;
}

/* ==================== 响应式样式 ==================== */
@media (max-width: 768px) {
  .step-form-print-container {
    padding: 8px;
  }

  .print-content {
    padding: 16px;
  }

  .flow-title {
    font-size: 18px;
  }

  .flow-meta {
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }
}

/* ==================== 打印样式 (@media print) ==================== */
@media print {
  /* 隐藏工具栏 */
  #no-print {
    display: none !important;
  }

  /* 重置容器样式 */
  .step-form-print-container {
    padding: 0;
    background: rgb(var(--container-bg-color));
  }

  /* 打印内容区域 */
  .print-content {
    padding: 20mm 15mm;
    border-radius: 0;
    box-shadow: none;
  }

  /* 标题样式优化 */
  .flow-title {
    font-size: 20px;
  }

  /* 分页控制 */
  .print-section {
    page-break-inside: avoid;
  }

  /* 附件和意见反馈尽量在同一页 */
  .attachment-section,
  .feedback-section {
    page-break-before: auto;
    page-break-inside: avoid;
  }

  /* 意见项 */
  .opinion-item {
    page-break-inside: avoid;
  }

  /* 隐藏浏览器默认的页眉页脚 */
  @page {
    size: A4;
    margin: 10mm;
  }

  /* 隐藏链接的下划线（打印时） */
  a {
    text-decoration: none;
  }

  /* 图片最大宽度 */
  img {
    max-width: 100%;
    height: auto;
  }
}
</style>
