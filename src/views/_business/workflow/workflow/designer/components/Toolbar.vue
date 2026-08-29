<script setup lang="ts">
/**
 * Toolbar - BPMN 设计器工具栏组件
 *
 * 功能：
 * 1. 返回按钮
 * 2. 流程名称显示
 * 3. 导入/导出按钮
 * 4. 保存按钮
 * 5. 撤销/重做
 * 6. 缩放控制
 * 7. 部署功能
 * 8. 版本管理
 * 9. XML预览
 * 10. 保存状态显示
 *
 * 使用方式：
 * ```vue
 * <Toolbar
 *   :model-id="modelId"
 *   :model-name="modelName"
 *   :saving="saving"
 *   :can-undo="canUndo"
 *   :can-redo="canRedo"
 *   :zoom-level="zoomLevel"
 *   :has-changes="hasChanges"
 *   :last-save-time="lastSaveTime"
 *   :current-version="currentVersion"
 *   @save="handleSave"
 *   @export="handleExport"
 *   @import="handleImport"
 *   @back="handleBack"
 *   @undo="handleUndo"
 *   @redo="handleRedo"
 *   @zoom-in="handleZoomIn"
 *   @zoom-out="handleZoomOut"
 *   @zoom-fit="handleZoomFit"
 *   @preview="handlePreview"
 *   @deploy="handleDeploy"
 *   @version-manage="handleVersionManage"
 *   @save-as="handleSaveAs"
 * />
 * ```
 */
import { defineOptions } from 'vue';
import { computed, ref } from 'vue';
import {
  NButton,
  NUpload,
  NTooltip,
  NButtonGroup,
  NInput,
  NIcon,
  NDivider,
  NSpace,
  NTag,
  NModal,
  NCard,
  NAlert,
  NDataTable,
  NInputGroup,
  useMessage
} from 'naive-ui';
import Icon from '@/components/common/Icon.vue';

defineOptions({ name: 'Toolbar' });

interface Props {
  /** 模型ID */
  modelId?: string;
  /** 模型名称 */
  modelName?: string;
  /** 保存状态 */
  saving?: boolean;
  /** 是否有撤销历史 */
  canUndo?: boolean;
  /** 是否有重做历史 */
  canRedo?: boolean;
  /** 缩放级别 */
  zoomLevel?: number;
  /** 是否有未保存的更改 */
  hasChanges?: boolean;
  /** 上次保存时间 */
  lastSaveTime?: string;
  /** 当前版本 */
  currentVersion?: number;
  /** 是否正在部署 */
  deploying?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  modelId: '',
  modelName: '',
  saving: false,
  canUndo: false,
  canRedo: false,
  zoomLevel: 100,
  hasChanges: false,
  lastSaveTime: '',
  currentVersion: 1,
  deploying: false
});

const emit = defineEmits<{
  (e: 'save'): void;
  (e: 'export'): void;
  (e: 'import', file: File): void;
  (e: 'back'): void;
  (e: 'undo'): void;
  (e: 'redo'): void;
  (e: 'zoom-in'): void;
  (e: 'zoom-out'): void;
  (e: 'zoom-fit'): void;
  (e: 'preview'): void;
  (e: 'deploy'): void;
  (e: 'version-manage'): void;
  (e: 'save-as'): void;
}>();

// ==================== 类型定义 ====================

/** 版本列表项 */
interface VersionItem {
  version: number;
  name: string;
  createTime: string;
  isCurrent: boolean;
}

// ==================== 状态 ====================

const message = useMessage();

/** 版本管理弹窗 */
const showVersionModal = ref(false);

/** 版本列表 */
const versionList = ref<VersionItem[]>([]);

/** 版本列表加载状态 */
const versionLoading = ref(false);

/** 版本列表表格列 */
const versionColumns = [
  { title: '版本号', key: 'version', width: 80 },
  { title: '版本名称', key: 'name', ellipsis: true },
  { title: '创建时间', key: 'createTime', width: 180 },
  { title: '状态', key: 'status', width: 80 },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    render: (row: VersionItem) => {
      return h(
        NSpace,
        { size: 4 },
        {
          default: () => [
            h(
              NButton,
              {
                size: 'tiny',
                type: 'info',
                onClick: () => handleViewVersion(row)
              },
              { default: () => '查看' }
            ),
            h(
              NButton,
              {
                size: 'tiny',
                type: 'warning',
                onClick: () => handleRestoreVersion(row),
                disabled: row.isCurrent
              },
              { default: () => '恢复' }
            )
          ]
        }
      );
    }
  }
];

// ==================== 计算属性 ====================

/** 显示的模型名称 */
const displayName = computed(() => props.modelName || '新业务图');

/** 格式化缩放级别 */
const formattedZoomLevel = computed(() => Math.round(props.zoomLevel * 100));

// ==================== 方法 ====================

/**
 * 返回列表
 */
function handleBack() {
  emit('back');
}

/**
 * 保存流程
 */
function handleSave() {
  emit('save');
}

/**
 * 导出流程
 */
function handleExport() {
  emit('export');
}

/**
 * 导入文件前的处理
 * @param file - 选择的文件
 */
function handleImportFile(file: { file: File }) {
  // 验证文件类型
  const isBpmn = file.file.name.endsWith('.bpmn') || file.file.name.endsWith('.xml');
  if (!isBpmn) {
    message.error('只能导入 .bpmn 或 .xml 文件');
    return false;
  }

  // 触发父组件的导入事件
  emit('import', file.file);

  // 返回 false 阻止自动上传
  return false;
}

/**
 * 撤销
 */
function handleUndo() {
  if (props.canUndo) {
    emit('undo');
  }
}

/**
 * 重做
 */
function handleRedo() {
  if (props.canRedo) {
    emit('redo');
  }
}

/**
 * 放大
 */
function handleZoomIn() {
  emit('zoom-in');
}

/**
 * 缩小
 */
function handleZoomOut() {
  emit('zoom-out');
}

/**
 * 适应画布
 */
function handleZoomFit() {
  emit('zoom-fit');
}

/**
 * 预览XML
 */
function handlePreview() {
  emit('preview');
}

/**
 * 部署流程
 */
function handleDeploy() {
  emit('deploy');
}

/**
 * 版本管理
 */
function handleVersionManage() {
  showVersionModal.value = true;
  emit('version-manage');
}

/**
 * 另存为新版本
 */
function handleSaveAs() {
  emit('save-as');
}

/**
 * 查看版本
 */
function handleViewVersion(row: VersionItem) {
  message.info(`查看版本: ${row.version}`);
  // 可以打开新窗口显示该版本的XML
}

/**
 * 恢复版本
 */
function handleRestoreVersion(row: VersionItem) {
  message.warning(`恢复版本: ${row.version} - 功能开发中`);
}

// ==================== 生命周期 ====================

/**
 * 关闭版本管理弹窗
 */
function handleCloseVersionModal() {
  showVersionModal.value = false;
}
</script>

<template>
  <div class="bpmn-toolbar">
    <!-- 左侧区域 -->
    <div class="toolbar-left">
      <!-- 返回按钮 -->
      <NTooltip trigger="hover">
        <template #trigger>
          <NButton quaternary circle @click="handleBack">
            <template #icon>
              <Icon icon="ant-design:arrow-left-outlined" />
            </template>
          </NButton>
        </template>
        返回
      </NTooltip>

      <!-- 分隔线 -->
      <NDivider vertical />

      <!-- 流程名称 -->
      <span class="model-name">{{ displayName }}</span>

      <!-- 保存状态标签 -->
      <NTooltip trigger="hover">
        <template #trigger>
          <NTag :type="hasChanges ? 'warning' : 'success'" size="small" class="save-status-tag">
            {{ hasChanges ? '有未保存的更改' : '已保存' }}
          </NTag>
        </template>
        <template v-if="lastSaveTime">
          上次保存: {{ lastSaveTime }}
        </template>
        <template v-else>
          尚未保存
        </template>
      </NTooltip>
    </div>

    <!-- 中间区域 - 操作按钮组 -->
    <div class="toolbar-center">
      <!-- 撤销/重做 -->
      <NSpace align="center" :size="4">
        <NTooltip trigger="hover">
          <template #trigger>
            <NButton
              :disabled="!canUndo"
              @click="handleUndo"
              quaternary
              circle
              size="small"
            >
              <template #icon>
                <Icon icon="ant-design:undo-outlined" />
              </template>
            </NButton>
          </template>
          撤销 (Ctrl+Z)
        </NTooltip>

        <NTooltip trigger="hover">
          <template #trigger>
            <NButton
              :disabled="!canRedo"
              @click="handleRedo"
              quaternary
              circle
              size="small"
            >
              <template #icon>
                <Icon icon="ant-design:redo-outlined" />
              </template>
            </NButton>
          </template>
          重做 (Ctrl+Y)
        </NTooltip>
      </NSpace>

      <NDivider vertical />

      <!-- 缩放控制 -->
      <NSpace align="center" :size="4">
        <NTooltip trigger="hover">
          <template #trigger>
            <NButton @click="handleZoomOut" quaternary circle size="small">
              <template #icon>
                <Icon icon="ant-design:minus-outlined" />
              </template>
            </NButton>
          </template>
          缩小
        </NTooltip>

        <span class="zoom-level">{{ formattedZoomLevel }}%</span>

        <NTooltip trigger="hover">
          <template #trigger>
            <NButton @click="handleZoomIn" quaternary circle size="small">
              <template #icon>
                <Icon icon="ant-design plus-outlined" />
              </template>
            </NButton>
          </template>
          放大
        </NTooltip>

        <NTooltip trigger="hover">
          <template #trigger>
            <NButton @click="handleZoomFit" quaternary circle size="small">
              <template #icon>
                <Icon icon="ant-design:scan-outlined" />
              </template>
            </NButton>
          </template>
          适应画布
        </NTooltip>
      </NSpace>

      <NDivider vertical />

      <!-- XML预览 -->
      <NTooltip trigger="hover">
        <template #trigger>
          <NButton @click="handlePreview" quaternary size="small">
            <template #icon>
              <Icon icon="ant-design:eye-outlined" />
            </template>
            预览
          </NButton>
        </template>
        XML预览
      </NTooltip>

      <!-- 版本管理 -->
      <NTooltip trigger="hover">
        <template #trigger>
          <NButton @click="handleVersionManage" quaternary size="small">
            <template #icon>
              <Icon icon="ant-design:history-outlined" />
            </template>
            版本
          </NButton>
        </template>
        版本管理
      </NTooltip>
    </div>

    <!-- 右侧区域 -->
    <div class="toolbar-right">
      <!-- 导入按钮 -->
      <NUpload :before-upload="handleImportFile" :show-upload-list="false" accept=".bpmn,.xml">
        <NButton quaternary size="small">
          <template #icon>
            <Icon icon="ant-design:upload-outlined" />
          </template>
          导入
        </NButton>
      </NUpload>

      <!-- 导出按钮 -->
      <NButton quaternary size="small" @click="handleExport">
        <template #icon>
          <Icon icon="ant-design:download-outlined" />
        </template>
        导出
      </NButton>

      <NDivider vertical />

      <!-- 另存为 -->
      <NTooltip trigger="hover">
        <template #trigger>
          <NButton @click="handleSaveAs" quaternary size="small">
            <template #icon>
              <Icon icon="ant-design:copy-outlined" />
            </template>
            另存
          </NButton>
        </template>
        另存为新版本
      </NTooltip>

      <!-- 部署按钮 -->
      <NTooltip trigger="hover">
        <template #trigger>
          <NButton
            type="warning"
            @click="handleDeploy"
            :loading="deploying"
            size="small"
          >
            <template #icon>
              <Icon icon="ant-design:cloud-upload-outlined" />
            </template>
            部署
          </NButton>
        </template>
        部署流程
      </NTooltip>

      <!-- 保存按钮 -->
      <NButton type="primary" :loading="saving" @click="handleSave" size="small">
        <template #icon>
          <Icon icon="ant-design:save-outlined" />
        </template>
        保存
      </NButton>
    </div>

    <!-- 版本管理弹窗 -->
    <NModal
      v-model:show="showVersionModal"
      preset="card"
      title="版本管理"
      style="width: 700px; max-width: 90vw;"
      :mask-closable="false"
    >
      <NCard :bordered="false" size="small">
        <NAlert type="info" :show-icon="true" style="margin-bottom: 16px;">
          <template #icon>
            <Icon icon="ant-design:info-circle-outlined" />
          </template>
          当前版本: v{{ currentVersion }}
        </NAlert>

        <NDataTable
          :columns="versionColumns"
          :data="versionList"
          :loading="versionLoading"
          :bordered="false"
          size="small"
        />

        <template #footer>
          <NSpace justify="end">
            <NButton @click="handleCloseVersionModal">关闭</NButton>
          </NSpace>
        </template>
      </NCard>
    </NModal>
  </div>
</template>

<style scoped>
.bpmn-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 16px;
  background: rgb(var(--container-bg-color));
  border-bottom: 1px solid #e8e8e8;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
  min-height: 52px;
}

.toolbar-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.toolbar-center {
  display: flex;
  align-items: center;
  gap: 8px;
}

.toolbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.model-name {
  font-size: 16px;
  font-weight: 500;
  color: #262626;
  max-width: 200px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.save-status-tag {
  cursor: pointer;
}

.zoom-level {
  font-size: 13px;
  color: #606266;
  min-width: 45px;
  text-align: center;
  font-weight: 500;
}

/* 按钮图标样式优化 */
:deep(.n-button) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

:deep(.n-button .n-icon) {
  display: inline-flex;
}
</style>
