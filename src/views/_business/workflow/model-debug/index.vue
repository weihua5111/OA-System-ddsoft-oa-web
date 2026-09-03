<script setup lang="ts">
/**
 * 模型调试页面 - Model Debug
 *
 * 功能：
 * 1. 模型ID输入和选择
 * 2. 部署、验证、导出按钮
 * 3. 版本历史表格
 * 4. 导入功能（文件上传）
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI
 */
import { defineOptions } from 'vue';
import { ref, computed, onMounted } from 'vue';
import dayjs from 'dayjs';
import {
  NCard,
  NGrid,
  NGi,
  NButton,
  NSpace,
  NSpin,
  NTag,
  NInput,
  NInputGroup,
  NDataTable,
  NEmpty,
  NIcon,
  NUpload,
  useMessage,
  type UploadFileInfo
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  RefreshOutline,
  CloudUploadOutline,
  DownloadOutline,
  CheckmarkCircleOutline,
  RocketOutline
} from '@vicons/ionicons5';;;

defineOptions({ name: 'WorkflowModelDebug' });

const message = useMessage();

// ==================== 类型定义 ====================
interface ModelVersion {
  id: string;
  version: string;
  deployTime: string;
  deployUser: string;
  status: 'active' | 'inactive' | 'deprecated';
  processCount: number;
  description: string;
}

interface ModelInfo {
  id: string;
  name: string;
  key: string;
  category: string;
  version: string;
  createTime: string;
  lastUpdateTime: string;
  deploymentId: string | null;
}

// ==================== 状态 ====================
const loading = ref(false);
const modelId = ref('WF_LEAVE_001');
const modelInfo = ref<ModelInfo | null>(null);
const deployLoading = ref(false);
const verifyLoading = ref(false);

const versionHistory = ref<ModelVersion[]>([]);
const selectedVersion = ref<ModelVersion | null>(null);

// ==================== 表格列定义 ====================
const versionColumns: DataTableColumns<ModelVersion> = [
  { title: '版本号', key: 'version', width: 100 },
  { title: '部署时间', key: 'deployTime', width: 180 },
  { title: '部署人', key: 'deployUser', width: 100 },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (row) => {
      const typeMap: Record<string, 'success' | 'warning' | 'error'> = {
        active: 'success',
        inactive: 'default',
        deprecated: 'error'
      };
      const labelMap: Record<string, string> = {
        active: '激活',
        inactive: '未激活',
        deprecated: '已废弃'
      };
      return h(NTag, { type: typeMap[row.status], size: 'small' }, () => labelMap[row.status]);
    }
  },
  { title: '流程数', key: 'processCount', width: 100 },
  { title: '描述', key: 'description', ellipsis: { tooltip: true } }
];

// ==================== 方法 ====================

/** 加载模拟数据 */
function useMockData() {
  modelInfo.value = {
    id: 'WF_LEAVE_001',
    name: '请假申请流程',
    key: 'leave-process',
    category: '审批流程',
    version: '2.1.0',
    createTime: '2026-01-15 10:30:00',
    lastUpdateTime: '2026-04-20 14:25:00',
    deploymentId: 'deploy_001'
  };

  versionHistory.value = [
    {
      id: '1',
      version: '2.1.0',
      deployTime: dayjs().subtract(5, 'day').format('YYYY-MM-DD HH:mm:ss'),
      deployUser: 'admin',
      status: 'active',
      processCount: 1250,
      description: '优化审批节点，增加会签功能'
    },
    {
      id: '2',
      version: '2.0.5',
      deployTime: dayjs().subtract(30, 'day').format('YYYY-MM-DD HH:mm:ss'),
      deployUser: '张三',
      status: 'inactive',
      processCount: 3200,
      description: '修复历史数据兼容性问题'
    },
    {
      id: '3',
      version: '2.0.0',
      deployTime: dayjs().subtract(60, 'day').format('YYYY-MM-DD HH:mm:ss'),
      deployUser: 'admin',
      status: 'deprecated',
      processCount: 5800,
      description: '重构流程引擎，升级到Flowable 8.0'
    },
    {
      id: '4',
      version: '1.5.2',
      deployTime: dayjs().subtract(90, 'day').format('YYYY-MM-DD HH:mm:ss'),
      deployUser: '李四',
      status: 'deprecated',
      processCount: 3200,
      description: '添加表单验证规则'
    }
  ];
}

/** 加载数据 */
async function loadData() {
  loading.value = true;
  try {
    await new Promise(resolve => setTimeout(resolve, 500));
    useMockData();
  } catch (error) {
    console.error('加载数据失败:', error);
    useMockData();
  } finally {
    loading.value = false;
  }
}

/** 查询模型 */
async function handleQuery() {
  if (!modelId.value) {
    message.warning('请输入模型ID');
    return;
  }
  message.info(`正在查询模型: ${modelId.value}`);
  loading.value = true;
  try {
    await new Promise(resolve => setTimeout(resolve, 800));
    useMockData();
    message.success('查询成功');
  } catch {
    message.error('查询失败');
  } finally {
    loading.value = false;
  }
}

/** 部署模型 */
async function handleDeploy() {
  if (!modelId.value) {
    message.warning('请输入模型ID');
    return;
  }
  deployLoading.value = true;
  message.info(`正在部署模型: ${modelId.value}`);
  try {
    await new Promise(resolve => setTimeout(resolve, 2000));
    useMockData();
    message.success('部署成功');
  } catch {
    message.error('部署失败');
  } finally {
    deployLoading.value = false;
  }
}

/** 验证模型 */
async function handleVerify() {
  if (!modelId.value) {
    message.warning('请输入模型ID');
    return;
  }
  verifyLoading.value = true;
  message.info(`正在验证模型: ${modelId.value}`);
  try {
    await new Promise(resolve => setTimeout(resolve, 1500));
    message.success('验证通过：模型语法正确，流程完整');
  } catch {
    message.error('验证失败');
  } finally {
    verifyLoading.value = false;
  }
}

/** 导出模型 */
function handleExport() {
  if (!modelId.value) {
    message.warning('请输入模型ID');
    return;
  }
  message.info(`正在导出模型: ${modelId.value}`);
  // 实际场景中调用API下载文件
  setTimeout(() => {
    message.success('导出成功');
  }, 1000);
}

/** 刷新数据 */
function handleRefresh() {
  loadData();
  message.success('刷新成功');
}

/** 导入模型 */
function handleImport(options: { file: UploadFileInfo }) {
  const file = options.file;
  if (file.file) {
    message.info(`正在导入模型: ${file.name}`);
    // 实际场景中上传文件到服务器
    setTimeout(() => {
      message.success('导入成功');
    }, 2000);
  }
  return false; // 阻止默认上传
}

/** 选择版本 */
function handleVersionSelect(row: ModelVersion) {
  selectedVersion.value = row;
  message.info(`已选择版本: ${row.version}`);
}

/** 激活版本 */
function handleActivateVersion(version: ModelVersion) {
  message.info(`正在激活版本: ${version.version}`);
  versionHistory.value.forEach(v => {
    if (v.id === version.id) {
      v.status = 'active';
    } else if (v.status === 'active') {
      v.status = 'inactive';
    }
  });
  message.success('激活成功');
}

// ==================== 生命周期 ====================
onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="model-debug">
    <!-- 页面头部 -->
    <NCard :bordered="false" class="mb-4">
      <template #header>
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-4">
            <span class="text-lg font-medium">模型调试</span>
            <NTag v-if="modelInfo" type="success" size="small">已部署</NTag>
          </div>
          <NSpace>
            <NButton size="small" @click="handleRefresh">
              <template #icon>
                <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
              </template>
              刷新
            </NButton>
          </NSpace>
        </div>
      </template>

      <NSpin :show="loading">
        <!-- 模型选择区域 -->
        <NCard title="模型选择" size="small" class="mb-4">
          <div class="model-selector">
            <NInputGroup>
              <NInput
                v-model:value="modelId"
                placeholder="请输入模型ID"
                clearable
                style="width: 300px"
                @keyup.enter="handleQuery"
              />
              <NButton type="primary" @click="handleQuery">查询</NButton>
            </NInputGroup>
          </div>
        </NCard>

        <!-- 模型信息 -->
        <NCard title="模型信息" size="small" class="mb-4" v-if="modelInfo">
          <NGrid :cols="4" :x-gap="16" :y-gap="16">
            <NGi>
              <div class="info-item">
                <div class="info-label">模型名称</div>
                <div class="info-value">{{ modelInfo.name }}</div>
              </div>
            </NGi>
            <NGi>
              <div class="info-item">
                <div class="info-label">模型标识</div>
                <div class="info-value">{{ modelInfo.key }}</div>
              </div>
            </NGi>
            <NGi>
              <div class="info-item">
                <div class="info-label">分类</div>
                <div class="info-value">{{ modelInfo.category }}</div>
              </div>
            </NGi>
            <NGi>
              <div class="info-item">
                <div class="info-label">版本</div>
                <div class="info-value">{{ modelInfo.version }}</div>
              </div>
            </NGi>
            <NGi>
              <div class="info-item">
                <div class="info-label">创建时间</div>
                <div class="info-value text-sm">{{ modelInfo.createTime }}</div>
              </div>
            </NGi>
            <NGi>
              <div class="info-item">
                <div class="info-label">最后更新时间</div>
                <div class="info-value text-sm">{{ modelInfo.lastUpdateTime }}</div>
              </div>
            </NGi>
          </NGrid>
        </NCard>

        <!-- 操作按钮 -->
        <NCard title="调试操作" size="small" class="mb-4">
          <NSpace>
            <NButton
              type="primary"
              :loading="deployLoading"
              :disabled="!modelId"
              @click="handleDeploy"
            >
              <template #icon>
                <NIcon aria-hidden="true"><RocketOutline /></NIcon>
              </template>
              部署
            </NButton>
            <NButton
              :loading="verifyLoading"
              :disabled="!modelId"
              @click="handleVerify"
            >
              <template #icon>
                <NIcon aria-hidden="true"><CheckmarkCircleOutline /></NIcon>
              </template>
              验证
            </NButton>
            <NButton
              :disabled="!modelId"
              @click="handleExport"
            >
              <template #icon>
                <NIcon aria-hidden="true"><DownloadOutline /></NIcon>
              </template>
              导出
            </NButton>
          </NSpace>
        </NCard>

        <!-- 版本历史 -->
        <NCard title="版本历史" size="small" class="mb-4">
          <template #header-extra>
            <NTag type="info" size="small">{{ versionHistory.length }} 个版本</NTag>
          </template>
          <NDataTable
            v-if="versionHistory.length > 0"
            :columns="versionColumns"
            :data="versionHistory"
            :bordered="false"
            :single-line="false"
            size="small"
            :row-key="(row: ModelVersion) => row.id"
            :row-props="(row: ModelVersion) => ({
              style: 'cursor: pointer',
              onClick: () => handleVersionSelect(row)
            })"
          />
          <NEmpty v-else description="暂无版本历史" />
          <div v-if="selectedVersion" class="version-actions mt-4">
            <NSpace>
              <NButton
                size="small"
                type="primary"
                :disabled="selectedVersion.status === 'active'"
                @click="handleActivateVersion(selectedVersion)"
              >
                激活此版本
              </NButton>
              <NButton size="small" @click="handleExport">
                导出此版本
              </NButton>
            </NSpace>
          </div>
        </NCard>

        <!-- 导入功能 -->
        <NCard title="导入模型" size="small">
          <div class="import-area">
            <NUpload
              :multiple="false"
              :max="1"
              accept=".bpmn,.xml,.zip"
              :custom-request="handleImport"
              :show-file-list="true"
            >
              <NButton>
                <template #icon>
                  <NIcon aria-hidden="true"><CloudUploadOutline /></NIcon>
                </template>
                选择BPMN文件
              </NButton>
            </NUpload>
            <div class="import-tip">
              <span class="text-gray-500 text-sm">
                支持 .bpmn, .xml, .zip 格式，单个文件不超过 50MB
              </span>
            </div>
          </div>
        </NCard>
      </NSpin>
    </NCard>
  </div>
</template>

<script lang="ts">
import { h } from 'vue';

function getStatusType(status: string): 'success' | 'warning' | 'error' | 'default' {
  const map: Record<string, 'success' | 'warning' | 'error' | 'default'> = {
    active: 'success',
    inactive: 'default',
    deprecated: 'error'
  };
  return map[status] || 'default';
}
</script>

<style scoped>
.model-debug {
  padding: 16px;
  background: var(--hover-bg-color);
  min-height: calc(100vh - 120px);
}

.mb-4 {
  margin-bottom: 16px;
}

.mt-4 {
  margin-top: 16px;
}

.text-lg {
  font-size: 16px;
}

.text-sm {
  font-size: 12px;
}

.text-gray-500 {
  color: #8c8c8c;
}

.font-medium {
  font-weight: 500;
}

.flex {
  display: flex;
}

.items-center {
  align-items: center;
}

.justify-between {
  justify-content: space-between;
}

.gap-4 {
  gap: 16px;
}

.model-selector {
  display: flex;
  gap: 12px;
}

.info-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.info-label {
  font-size: 12px;
  color: #999;
}

.info-value {
  font-size: 14px;
  color: #333;
  font-weight: 500;
}

.import-area {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  padding: 32px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  border: 2px dashed #e8e8e8;
}

.import-tip {
  text-align: center;
}

.version-actions {
  padding-top: 12px;
  border-top: 1px solid #f0f0f0;
}
</style>
