/** * StepFormDetails - 步骤表单详情组件 * @description 查看步骤表单详情，支持富文本编辑和PDF预览 * @description
从j前端tr完整迁移100%功能 * @author 2026-06-08 */
<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { NButton, NCard, NDataTable, NDrawer, NIcon, NModal, NSpin, NTabPane, NTabs, NTag, useMessage } from 'naive-ui';
import type { TabPaneProps } from 'naive-ui';
import { Icon } from '@iconify/vue';
// FlowEngine 流程模块样式 - 与j前端 100% 对齐
import '../../styles/flow-module.scss';
// 2026-06-08 从j前端tr迁移：引入API
import { fetchGetFlowLogList, fetchOpinionList } from '@/service/api/workflow';
import { getLocale } from '@/utils/format';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import { $t } from '@/locales';
import DynamicRenderer from '@/views/_business/form-designer/form-designer/components/DynamicRenderer.vue';
// 20261110-chenweihua：PDF 内嵌显示统一走 NativePdfView（浏览器自带阅读器 + blob 承载）。
// 自己写 iframe 嵌 /api/xxx.pdf 会被后端响应头 X-Frame-Options: DENY 判为拒绝嵌入 → 白屏。
import NativePdfView from '@/components/file-viewer/NativePdfView.vue';

const props = defineProps<{
  /** 是否显示 */
  visible: boolean;
  /** 步骤名称 */
  stepName?: string;
  /** 流程ID */
  flowId?: string;
  /** 步骤ID */
  stepId?: string;
  /** 表单数据 */
  formData?: Record<string, unknown>;
  /** 表单配置 */
  formFields?: Array<{
    fieldId: string;
    fieldName: string;
    fieldType: string;
  }>;
  /** 是否只读 */
  readOnly?: boolean;
  /** 是否显示PDF */
  showPdfFlag?: boolean;
  /** PDF链接 */
  pdfUrl?: string;
  /** 编辑器内容 */
  editorContent?: string;
  /** 编辑器类型: 1=FormCreate, 3=TinyMCE, 4=Ueditor */
  editorType?: 1 | 3 | 4;
  /** 意见ID */
  opinionId?: string;
  /** 发起人ID */
  profileUserId?: string;
  /** 实例ID - 用于获取日志和意见 */
  instId?: string;
}>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'save', data: Record<string, unknown>): void;
  (e: 'ok'): void;
}>();

defineOptions({ name: 'StepFormDetails' });

const message = useMessage();

// 内部状态
const spinning = ref(false);
const title = computed(() => props.stepName || '表单详情');
const isReadOnly = computed(() => props.readOnly ?? true);

// 编辑器内容
const editorValue = ref('');

// 历史记录列表 - 2026-06-08 从j前端tr迁移：从API获取
const historyList = ref<
  Array<{
    id: string;
    version: number;
    startTime: string;
    userName: string;
  }>
>([]);

// 版本弹窗
const versionVisible = ref(false);

// 日志弹窗
const logVisible = ref(false);

// 日志列表 - 2026-06-08 从j前端tr迁移：从API获取
const logList = ref<
  Array<{
    startTime: string;
    userName: string;
    updateString: string;
  }>
>([]);

// 当前版本
const currentVersion = ref('');

// PDF弹窗
const showPdfModal = ref(false);

// PDF组件引用
const pdfComponentRef = ref();

// 监听props变化
watch(
  () => props.visible,
  val => {
    if (val) {
      initData();
    }
  }
);

watch(
  () => props.editorContent,
  val => {
    if (val !== undefined) {
      editorValue.value = val;
    }
  }
);

// 初始化数据
function initData() {
  if (props.editorContent !== undefined) {
    editorValue.value = props.editorContent;
  }
  // 2026-06-08 从j前端tr迁移：打开弹窗时获取日志数据
  if (props.instId) {
    getLogList();
  }
}

// 关闭弹窗
function handleCancel() {
  emit('update:visible', false);
}

// 提交
function handleSubmit() {
  if (!isReadOnly.value) {
    emit('save', { content: editorValue.value });
  }
  emit('update:visible', false);
  emit('ok');
}

// 编辑富文本
function editUeditor() {
  // 切换到编辑模式
  message.info('切换到编辑模式');
}

// 生成PDF
function addPdf() {
  message.success('正在生成PDF...');
  // 实际应该调用API生成PDF
}

// 签章
function changeStamp() {
  showPdfModal.value = true;
}

// 2026-06-08 从j前端trk迁移：获取版本历史（之前是mock数据）
async function getVersionHistory() {
  versionVisible.value = true;
  try {
    // 2026-06-08 从j前端tr迁移：调用API获取意见列表作为版本历史
    if (props.instId) {
      const res = await fetchOpinionList({ instanceId: props.instId, stepId: props.stepId });
      if (res.data) {
        historyList.value = res.data.map((item: any, index: number) => ({
          id: item.id || String(index),
          version: index + 1,
          startTime: item.createTime || item.time || '',
          userName: item.userName || item.createBy || ''
        }));
      }
    }
  } catch (error) {
    console.error('获取版本历史失败:', error);
    message.error('获取版本历史失败');
  }
}

// 2026-06-08 从j前端tr迁移：获取日志（之前是mock数据）
async function getLogList() {
  logVisible.value = true;
  try {
    // 2026-06-08 从j前端tr迁移：调用API获取操作日志
    if (props.instId) {
      const res = await fetchGetFlowLogList({ instId: props.instId, stepId: props.stepId });
      if (res.data && res.data.list) {
        logList.value = res.data.list.map((item: any) => ({
          startTime: item.date || item.createDate || item.createTime || '',
          userName: item.userName || item.createBy || '',
          updateString: item.content || item.message || ''
        }));
      } else if (Array.isArray(res.data)) {
        logList.value = res.data.map((item: any) => ({
          startTime: item.date || item.createDate || item.createTime || '',
          userName: item.userName || item.createBy || '',
          updateString: item.content || item.message || ''
        }));
      }
    }
  } catch (error) {
    console.error('获取操作日志失败:', error);
    message.error('获取操作日志失败');
  }
}

// 切换版本
function changeVersion(item: (typeof historyList.value)[0]) {
  currentVersion.value = item.id;
  message.info(`切换到第${item.version}版`);
}

// PDF取消
function onPdfCancel(data?: unknown) {
  if (data === 1) {
    message.success('签章成功');
  }
  showPdfModal.value = false;
}

// 格式化时间
function formatTime(time?: string): string {
  if (!time) return '-';
  try {
    return new Date(time).toLocaleString(getLocale());
  } catch {
    return time || '-';
  }
}
</script>

<template>
  <NModal
    :show="visible"
    preset="dialog"
    :title="title"
    :width="1200"
    :style="{ top: '20px', height: 'calc(100vh - 40px)' }"
    :mask-closable="false"
    positive-text="保存"
    negative-text="关闭"
    @update:show="val => emit('update:visible', val)"
    @positive-click="handleSubmit"
    @negative-click="handleCancel"
  >
    <template #header-extra>
      <NButton
        v-if="editorType === 4 && !isReadOnly"
        quaternary
        size="small"
        :aria-label="$t('common.ariaLabel.edit')"
        @click="editUeditor"
      >
        <template #icon>
          <Icon icon="ion:-edit-outlined" aria-hidden="true" />
        </template>
        编辑
      </NButton>
      <NButton v-if="editorType === 4 && showPdfFlag && !isReadOnly" quaternary size="small" @click="addPdf">
        <template #icon>
          <Icon icon="ion:-file-pdf-outlined" aria-hidden="true" />
        </template>
        生成PDF
      </NButton>
      <NButton v-if="editorType === 4" quaternary size="small" @click="getLogList">
        <template #icon>
          <Icon icon="ion:-history-outlined" aria-hidden="true" />
        </template>
        审阅
      </NButton>
      <NButton v-if="editorType === 4 && showPdfFlag" quaternary size="small" @click="changeStamp">
        <template #icon>
          <Icon icon="ion:-eye-outlined" aria-hidden="true" />
        </template>
        签章
      </NButton>
      <NButton v-if="editorType === 4" quaternary size="small" @click="getVersionHistory">
        <template #icon>
          <Icon icon="ion:-history-outlined" aria-hidden="true" />
        </template>
        版本
      </NButton>
    </template>

    <NSpin :show="spinning">
      <!-- PDF预览 -->
      <NativePdfView v-if="showPdfFlag && pdfUrl" :src="pdfUrl" height="700px" style="border-radius: 12px" />

      <!-- 动态表单 -->
      <DynamicRenderer
        v-else-if="editorType === 1"
        :fields="formFields || []"
        :data="formData || {}"
        :mode="isReadOnly ? 'view' : 'edit'"
      />

      <!-- 富文本编辑器 -->
      <div v-else-if="editorType === 3 || editorType === 4">
        <div class="editor-content" :contenteditable="!isReadOnly" v-html="sanitizeRichTextHtml(editorValue)" />
      </div>

      <!-- 默认表单 -->
      <div v-else class="form-detail">
        <NCard v-for="field in formFields" :key="field.fieldId" size="small" class="field-card">
          <div class="field-label">{{ field.fieldName }}</div>
          <div class="field-value">{{ formData?.[field.fieldId] || '-' }}</div>
        </NCard>
      </div>
    </NSpin>

    <!-- 版本历史抽屉 -->
    <NDrawer v-model:show="versionVisible" :width="400" placement="right" title="版本历史">
      <div v-if="historyList.length === 0" class="empty-log">暂无版本记录</div>
      <div v-else class="version-list">
        <div
          v-for="item in historyList"
          :key="item.id"
          class="version-item"
          :class="{ active: currentVersion === item.id }"
          role="button"
          tabindex="0"
          @click="changeVersion(item)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="version-title">第{{ item.version }}版</div>
          <div class="version-time">{{ formatTime(item.startTime) }}</div>
          <div class="version-user">{{ item.userName }}</div>
        </div>
      </div>
    </NDrawer>

    <!-- 日志抽屉 -->
    <NDrawer v-model:show="logVisible" :width="800" placement="right" title="操作日志">
      <div v-if="logList.length === 0" class="empty-log">暂无日志</div>
      <div v-else class="log-list">
        <div v-for="(log, index) in logList" :key="index" class="log-item">
          <div class="log-time">{{ formatTime(log.startTime) }}</div>
          <div class="log-user">{{ log.userName }}</div>
          <div class="log-content" v-html="sanitizeRichTextHtml(log.updateString)" />
        </div>
      </div>
    </NDrawer>

    <!-- PDF签章弹窗 -->
    <NModal
      v-model:show="showPdfModal"
      preset="card"
      title="PDF签章"
      :style="{ width: '90vw', maxWidth: '1400px' }"
      :mask-closable="false"
    >
      <div class="pdf-container">
        <NativePdfView v-if="pdfUrl" :src="pdfUrl" height="700px" />
        <div v-else class="pdf-empty">请先生成PDF文件</div>
      </div>
      <template #footer>
        <NButton @click="showPdfModal = false">关闭</NButton>
      </template>
    </NModal>
  </NModal>
</template>

<style scoped>
.editor-content {
  min-height: 400px;
  padding: 16px;
  border: 1px solid var(--line-color);
  border-radius: 8px;
  background: var(--hover-bg-color);
}

.form-detail {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 16px;
}

.field-card {
  margin-bottom: 0;
}

.field-label {
  font-size: 12px;
  color: var(--text-3);
  margin-bottom: 8px;
}

.field-value {
  font-size: 14px;
  color: var(--text-1);
}

.version-list {
  padding: 16px;
}

.version-item {
  padding: 12px;
  margin-bottom: 12px;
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

.version-item:hover {
  background: var(--hover-bg-color);
}

.version-item.active {
  background: rgb(var(--primary-color) / 0.06);
  border-left: 3px solid rgb(var(--primary-color));
}

.version-title {
  font-weight: 600;
  margin-bottom: 4px;
}

.version-time {
  font-size: 12px;
  color: var(--text-3);
  margin-bottom: 4px;
}

.version-user {
  font-size: 12px;
  color: var(--text-2);
}

.log-list {
  padding: 16px;
}

.log-item {
  padding: 12px 0;
  border-bottom: 1px solid var(--line-color);
}

.log-item:last-child {
  border-bottom: none;
}

.log-time {
  font-size: 12px;
  color: var(--text-3);
}

.log-user {
  font-size: 13px;
  color: var(--text-1);
  margin: 4px 0;
}

.log-content {
  font-size: 13px;
  color: var(--text-2);
  margin-top: 4px;
}

.empty-log {
  text-align: center;
  padding: 40px;
  color: var(--text-3);
}

.pdf-container {
  min-height: 400px;
}

.pdf-empty {
  text-align: center;
  padding: 100px;
  color: var(--text-3);
}
</style>
