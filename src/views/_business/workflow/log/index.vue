<script setup lang="ts">
/**
 * 日志监控页面 - Log Monitoring
 *
 * 功能：
 * 1. 日志控制 - 日志状态、统计、启用/禁用
 * 2. 新日志 - 日志列表和详情查看
 * 3. 压缩日志 - 压缩日志列表
 * 4. 业务日志 - 业务日志列表
 * 5. 性能日志 - 性能日志列表
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI
 */
import { defineOptions } from 'vue';
import { ref, computed, onMounted, h } from 'vue';
import {
  fetchLogStatus,
  fetchLogUsage,
  enableLog,
  disableLog,
  fetchNewLogs,
  fetchNewLogContent,
  fetchCompressedLogs,
  fetchBusinessLogs,
  fetchPerformanceLogs,
  fetchBusinessLogContent,
  fetchPerformanceLogContent,
  fetchCompressedLogContent
} from '@/service/api/workflow/workflow-log';
import {
  NCard,
  NGrid,
  NGi,
  NStatistic,
  NTag,
  NButton,
  NSpace,
  NSpin,
  NSwitch,
  NDataTable,
  NEmpty,
  NIcon,
  NTabs,
  NTabPane,
  NInput,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  RefreshOutline,
  CopyOutline
} from '@vicons/ionicons5';;

defineOptions({ name: 'WorkflowLog' });

const message = useMessage();

// ==================== 类型定义 ====================
interface LogEntry {
  id: string;
  time: string;
  level: 'INFO' | 'WARN' | 'ERROR' | 'DEBUG';
  source: string;
  content: string;
  taskId?: string;
  duration?: number;
}

interface CompressedLog {
  id: string;
  fileName: string;
  size: string;
  createTime: string;
  logCount: number;
}

interface BusinessLog {
  id: string;
  businessType: string;
  operator: string;
  operateTime: string;
  result: 'success' | 'failed';
  detail: string;
}

interface PerformanceLog {
  id: string;
  endpoint: string;
  method: string;
  duration: number;
  timestamp: string;
  status: 'normal' | 'slow' | 'error';
}

// ==================== 状态 ====================
const loading = ref(false);
const activeTab = ref('control');
const selectedLog = ref<LogEntry | null>(null);
const logDetailVisible = ref(false);

// 日志控制状态
const logEnabled = ref(true);
const logLevel = ref('INFO');
const logStats = ref({
  totalLogs: 0,
  infoCount: 0,
  warnCount: 0,
  errorCount: 0,
  todaySize: '0 MB'
});

// 日志数据
const newLogs = ref<LogEntry[]>([]);
const compressedLogs = ref<CompressedLog[]>([]);
const businessLogs = ref<BusinessLog[]>([]);
const performanceLogs = ref<PerformanceLog[]>([]);

// ==================== 表格列定义 ====================
const newLogColumns: DataTableColumns<LogEntry> = [
  { title: '时间', key: 'time', width: 180 },
  {
    title: '级别',
    key: 'level',
    width: 80,
    render: (row) => {
      const typeMap: Record<string, 'success' | 'warning' | 'error' | 'info'> = {
        INFO: 'info',
        WARN: 'warning',
        ERROR: 'error',
        DEBUG: 'default'
      };
      return h(NTag, { type: typeMap[row.level], size: 'small' }, () => row.level);
    }
  },
  { title: '来源', key: 'source', width: 180 },
  { title: '内容', key: 'content', ellipsis: { tooltip: true } },
  {
    title: '操作',
    key: 'actions',
    width: 80,
    render: (row) => h(NButton, { size: 'small', text: true, onClick: () => viewLogDetail(row) }, () => '查看')
  }
];

const compressedLogColumns: DataTableColumns<CompressedLog> = [
  { title: '文件名', key: 'fileName', width: 250 },
  { title: '大小', key: 'size', width: 100 },
  { title: '创建时间', key: 'createTime', width: 180 },
  { title: '日志数量', key: 'logCount', width: 100 },
  {
    title: '操作',
    key: 'actions',
    width: 150,
    render: (row) => h(NSpace, { size: 'small' }, () => [
      h(NButton, { size: 'small', onClick: () => downloadLog(row) }, () => '下载'),
      h(NButton, { size: 'small', onClick: () => deleteLog(row) }, () => '删除')
    ])
  }
];

const businessLogColumns: DataTableColumns<BusinessLog> = [
  { title: '业务类型', key: 'businessType', width: 120 },
  { title: '操作人', key: 'operator', width: 100 },
  { title: '操作时间', key: 'operateTime', width: 180 },
  {
    title: '结果',
    key: 'result',
    width: 100,
    render: (row) => h(NTag, { type: row.result === 'success' ? 'success' : 'error', size: 'small' }, () => row.result === 'success' ? '成功' : '失败')
  },
  { title: '详情', key: 'detail', ellipsis: { tooltip: true } }
];

const performanceLogColumns: DataTableColumns<PerformanceLog> = [
  { title: '时间', key: 'timestamp', width: 180 },
  { title: '接口', key: 'endpoint', ellipsis: { tooltip: true } },
  { title: '方法', key: 'method', width: 80 },
  { title: '耗时(ms)', key: 'duration', width: 100 },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (row) => {
      const typeMap: Record<string, 'success' | 'warning' | 'error'> = {
        normal: 'success',
        slow: 'warning',
        error: 'error'
      };
      const labelMap: Record<string, string> = { normal: '正常', slow: '慢', error: '错误' };
      return h(NTag, { type: typeMap[row.status], size: 'small' }, () => labelMap[row.status]);
    }
  }
];

// ==================== 方法 ====================

function normalizeTime(value?: string | number) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString(getLocale());
}

/**
 * 兼容后端 rows/list 双返回口径。
 */
function pickRows<T = Record<string, any>>(payload: any): T[] {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload as T[];
  if (Array.isArray(payload.rows)) return payload.rows as T[];
  if (Array.isArray(payload.list)) return payload.list as T[];
  return [];
}

/** 加载真实接口数据 */
async function loadData() {
  loading.value = true;
  try {
    const [statusRes, usageRes, newRes, compressedRes, businessRes, performanceRes] = await Promise.all([
      fetchLogStatus(),
      fetchLogUsage(),
      fetchNewLogs(),
      fetchCompressedLogs(),
      fetchBusinessLogs({ page: 1, pageSize: 200 }),
      fetchPerformanceLogs({ page: 1, pageSize: 200 })
    ]);

    const statusData = statusRes?.data || {};
    const usageData = usageRes?.data || {};
    const newData = newRes?.data || [];
    const compressedData = compressedRes?.data || [];

    logEnabled.value = statusData.enabled !== false;

    const totalLogs = Number(usageData.totalLines || 0);
    const errorCount = pickRows<any>(performanceRes?.data).filter(item => Number(item.statusCode) >= 500).length;
    const warnCount = pickRows<any>(performanceRes?.data).filter(item => Number(item.responseTime) >= 1000).length;
    const infoCount = Math.max(totalLogs - errorCount - warnCount, 0);

    logStats.value = {
      totalLogs,
      infoCount,
      warnCount,
      errorCount,
      todaySize: usageData.formattedSize || '0 B'
    };

    newLogs.value = newData.map((item: any, index: number) => ({
      id: String(index + 1),
      time: normalizeTime(item.lastModified),
      level: 'INFO',
      source: item.name || item.fileName || 'workflow-log',
      content: `文件大小：${item.formattedSize || item.size || 0}`
    }));

    compressedLogs.value = compressedData.map((item: any, index: number) => ({
      id: String(index + 1),
      fileName: item.name || item.fileName || '',
      size: item.formattedSize || String(item.size || 0),
      createTime: normalizeTime(item.lastModified),
      logCount: Number(item.lines || 0)
    }));

    businessLogs.value = pickRows<any>(businessRes?.data).map((item: any, index: number) => ({
      id: String(item.id ?? index + 1),
      businessType: item.operation || item.businessType || '-',
      operator: item.operator || item.username || '-',
      operateTime: normalizeTime(item.operateTime || item.time),
      result: item.result === 'failed' || item.result === 'fail' ? 'failed' : 'success',
      detail: item.params || item.detail || '-'
    }));

    performanceLogs.value = pickRows<any>(performanceRes?.data).map((item: any, index: number) => ({
      id: String(item.id ?? index + 1),
      endpoint: item.uri || item.endpoint || '-',
      method: item.method || '-',
      duration: Number(item.responseTime || item.duration || 0),
      timestamp: normalizeTime(item.requestTime || item.timestamp),
      status: Number(item.statusCode) >= 500 ? 'error' : Number(item.responseTime || 0) >= 1000 ? 'slow' : 'normal'
    }));
  } catch (error) {
    console.error('加载日志数据失败:', error);
    message.error('加载日志数据失败');
  } finally {
    loading.value = false;
  }
}

/** 刷新数据 */
async function handleRefresh() {
  await loadData();
  message.success('刷新成功');
}

/** 切换日志开关 */
async function handleLogToggle(value: boolean) {
  try {
    // 后端 enable/disable 为管理动作，前端保持开关语义一致映射。
    if (value) {
      await enableLog();
    } else {
      await disableLog();
    }
    logEnabled.value = value;
    message.success(value ? '日志已启用' : '日志已禁用');
  } catch (error) {
    message.error('日志开关操作失败');
  }
}

/** 查看日志详情 */
function viewLogDetail(log: LogEntry) {
  selectedLog.value = log;
  logDetailVisible.value = true;
}

/** 下载压缩日志 */
async function downloadLog(log: CompressedLog) {
  try {
    await fetchCompressedLogContent(log.fileName);
    message.success(`已读取压缩日志: ${log.fileName}`);
  } catch (error) {
    message.error(`读取失败: ${log.fileName}`);
  }
}

/** 删除压缩日志 */
function deleteLog(log: CompressedLog) {
  message.warning(`后端未开放删除接口: ${log.fileName}`);
}

/** 复制日志内容 */
function copyLogContent() {
  if (selectedLog.value) {
    const text = `[${selectedLog.value.time}] [${selectedLog.value.level}] [${selectedLog.value.source}]\n${selectedLog.value.content}`;
    navigator.clipboard.writeText(text);
    message.success('已复制到剪贴板');
  }
}

/** 导出所有日志 */
function exportAllLogs() {
  message.info('正在导出所有日志...');
}

// ==================== 生命周期 ====================
onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="log-monitoring">
    <!-- 页面头部 -->
    <NCard :bordered="false" class="mb-4">
      <template #header>
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-4">
            <span class="text-lg font-medium">日志监控</span>
            <NTag :type="logEnabled ? 'success' : 'default'" size="small">
              {{ logEnabled ? '日志开启' : '日志关闭' }}
            </NTag>
          </div>
          <NSpace>
            <NButton size="small" @click="exportAllLogs">
              <template #icon>
                <NIcon aria-hidden="true"><CloudDownloadOutline /></NIcon>
              </template>
              导出日志
            </NButton>
            <NButton size="small" type="primary" @click="handleRefresh">
              <template #icon>
                <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
              </template>
              刷新
            </NButton>
          </NSpace>
        </div>
      </template>

      <NSpin :show="loading">
        <NTabs v-model:value="activeTab" type="line">
          <!-- 日志控制 -->
          <NTabPane name="control" tab="日志控制">
            <NCard :bordered="false" class="mt-4">
              <!-- 日志开关 -->
              <div class="log-control-header mb-4">
                <div class="control-item">
                  <span class="control-label">日志记录</span>
                  <NSwitch :value="logEnabled" @update:value="handleLogToggle" />
                </div>
                <div class="control-item">
                  <span class="control-label">日志级别</span>
                  <NTag type="info">{{ logLevel }}</NTag>
                </div>
              </div>

              <!-- 日志统计 -->
              <NGrid :cols="4" :x-gap="16" :y-gap="16" class="mb-4">
                <NGi>
                  <NCard size="small" hoverable>
                    <NStatistic label="日志总数" :value="logStats.totalLogs">
                      <template #prefix>
                        <NIcon color="#1890ff" size="20" aria-hidden="true">
                          <DocumentTextOutline />
                        </NIcon>
                      </template>
                    </NStatistic>
                  </NCard>
                </NGi>
                <NGi>
                  <NCard size="small" hoverable>
                    <NStatistic label="今日大小" :value="logStats.todaySize">
                      <template #prefix>
                        <NIcon color="#722ed1" size="20" aria-hidden="true">
                          <FileTrayFullOutline />
                        </NIcon>
                      </template>
                    </NStatistic>
                  </NCard>
                </NGi>
                <NGi>
                  <NCard size="small" hoverable>
                    <NStatistic label="INFO">
                      <template #default>
                        <span style="color: #1890ff">{{ logStats.infoCount }}</span>
                      </template>
                    </NStatistic>
                  </NCard>
                </NGi>
                <NGi>
                  <NCard size="small" hoverable>
                    <NStatistic label="WARN">
                      <template #default>
                        <span style="color: #faad14">{{ logStats.warnCount }}</span>
                      </template>
                    </NStatistic>
                  </NCard>
                </NGi>
                <NGi>
                  <NCard size="small" hoverable>
                    <NStatistic label="ERROR">
                      <template #default>
                        <span style="color: #f5222d">{{ logStats.errorCount }}</span>
                      </template>
                    </NStatistic>
                  </NCard>
                </NGi>
              </NGrid>

              <!-- 快速操作 -->
              <div class="quick-actions">
                <NButton size="small" type="primary" @click="handleLogToggle(true)">
                  <template #icon>
                    <NIcon aria-hidden="true"><PlayCircleOutline /></NIcon>
                  </template>
                  启用日志
                </NButton>
                <NButton size="small" @click="handleLogToggle(false)">
                  <template #icon>
                    <NIcon aria-hidden="true"><PauseCircleOutline /></NIcon>
                  </template>
                  禁用日志
                </NButton>
              </div>
            </NCard>
          </NTabPane>

          <!-- 新日志 -->
          <NTabPane name="new" tab="新日志">
            <NCard :bordered="false" class="mt-4">
              <NDataTable
                v-if="newLogs.length > 0"
                :columns="newLogColumns"
                :data="newLogs"
                :bordered="false"
                :single-line="false"
                size="small"
              />
              <NEmpty v-else description="暂无新日志" />
            </NCard>
          </NTabPane>

          <!-- 压缩日志 -->
          <NTabPane name="compressed" tab="压缩日志">
            <NCard :bordered="false" class="mt-4">
              <NDataTable
                v-if="compressedLogs.length > 0"
                :columns="compressedLogColumns"
                :data="compressedLogs"
                :bordered="false"
                :single-line="false"
                size="small"
              />
              <NEmpty v-else description="暂无压缩日志" />
            </NCard>
          </NTabPane>

          <!-- 业务日志 -->
          <NTabPane name="business" tab="业务日志">
            <NCard :bordered="false" class="mt-4">
              <NDataTable
                v-if="businessLogs.length > 0"
                :columns="businessLogColumns"
                :data="businessLogs"
                :bordered="false"
                :single-line="false"
                size="small"
              />
              <NEmpty v-else description="暂无业务日志" />
            </NCard>
          </NTabPane>

          <!-- 性能日志 -->
          <NTabPane name="performance" tab="性能日志">
            <NCard :bordered="false" class="mt-4">
              <NDataTable
                v-if="performanceLogs.length > 0"
                :columns="performanceLogColumns"
                :data="performanceLogs"
                :bordered="false"
                :single-line="false"
                size="small"
              />
              <NEmpty v-else description="暂无性能日志" />
            </NCard>
          </NTabPane>
        </NTabs>
      </NSpin>
    </NCard>

    <!-- 日志详情弹窗 -->
    <NCard v-if="logDetailVisible && selectedLog" class="log-detail-card">
      <template #header>
        <div class="flex items-center justify-between">
          <span>日志详情</span>
          <NButton size="small" @click="copyLogContent">
            <template #icon>
              <NIcon aria-hidden="true"><CopyOutline /></NIcon>
            </template>
            复制
          </NButton>
        </div>
      </template>
      <NInput
        type="textarea"
        :value="`[${selectedLog.time}] [${selectedLog.level}] [${selectedLog.source}]\n${selectedLog.content}`"
        :rows="10"
        readonly
        placeholder="日志内容..."
      />
    </NCard>
  </div>
</template>

<script lang="ts">
import { h } from 'vue';
import { getLocale } from '@/utils/format';

function getLevelType(level: string): 'success' | 'warning' | 'error' | 'info' | 'default' {
  const map: Record<string, 'success' | 'warning' | 'error' | 'info' | 'default'> = {
    INFO: 'info',
    WARN: 'warning',
    ERROR: 'error',
    DEBUG: 'default'
  };
  return map[level] || 'default';
}

function getStatusType(status: string): 'success' | 'warning' | 'error' {
  const map: Record<string, 'success' | 'warning' | 'error'> = {
    normal: 'success',
    slow: 'warning',
    error: 'error'
  };
  return map[status] || 'success';
}
</script>

<style scoped>
.log-monitoring {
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

.log-control-header {
  display: flex;
  align-items: center;
  gap: 24px;
  padding: 12px 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.control-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.control-label {
  font-size: 14px;
  color: #666;
}

.quick-actions {
  display: flex;
  gap: 12px;
}

.log-detail-card {
  position: fixed;
  right: 20px;
  bottom: 20px;
  width: 500px;
  z-index: 100;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}
</style>
