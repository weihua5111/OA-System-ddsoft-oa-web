<script setup lang="ts">
/**
 * 泄漏记录组件 - Leak Records
 *
 * 功能：
 * 1. 内存/线程泄漏记录列表
 * 2. 泄漏详情查看
 * 3. 手动检测功能
 * 4. 泄漏类型过滤
 * 5. 优化建议展示
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI
 */
import { computed, defineOptions, onMounted, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NEmpty,
  NGi,
  NGrid,
  NModal,
  NSpace,
  NSpin,
  NStatistic,
  NTag,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { EyeOutline, PlayCircleOutline, RefreshOutline, TrashOutline } from '@vicons/ionicons5';
import type { ProjectType } from '@/service/api/monitor';
import type { AlertProjectKey, LeakRecord } from '@/service/api/monitor/alert';
import { clearLeakRecords, fetchLeakRecords, triggerLeakDetection } from '@/service/api/monitor/alert';

const props = defineProps<LeakRecordsProps>();

const emit = defineEmits<{
  refresh: [];
  trigger: [];
}>();

defineOptions({ name: 'LeakRecords' });

/** alert.ts 仅支持 srjeeping/flowsvc；父级可能传入 monitor 项目键，未知值按 service 默认 srjeeping 归一 */
const asMonitorProject = (project: string | undefined): AlertProjectKey =>
  project === 'flowsvc' ? 'flowsvc' : 'srjeeping';

export interface LeakRecordsProps {
  currentProject?: ProjectType;
  records?: LeakRecord[];
  loading?: boolean;
}

const message = useMessage();
const dialog = useDialog();

// 状态
const loading = ref(false);
const detailVisible = ref(false);
const currentRecord = ref<LeakRecord | null>(null);

// 泄漏记录列表
const leakRecords = ref<LeakRecord[]>([]);

// 表格列定义
const columns: DataTableColumns<LeakRecord> = [
  {
    title: '严重程度',
    key: 'severity',
    width: 100,
    render: row => {
      return h(
        NTag,
        {
          type: getSeverityType(row.severity),
          size: 'small'
        },
        () => `${getSeverityIcon(row.severity)} ${getSeverityText(row.severity)}`
      );
    }
  },
  {
    title: '类型',
    key: 'type',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '描述',
    key: 'message',
    ellipsis: { tooltip: true }
  },
  {
    title: '时间',
    key: 'timestamp',
    width: 180,
    render: row => formatTime(row.timestamp)
  },
  {
    title: '操作',
    key: 'actions',
    width: 100,
    fixed: 'right',
    render: row => {
      return h(NSpace, { size: 'small' }, () => [
        h(
          NButton,
          {
            size: 'tiny',
            onClick: () => showDetail(row)
          },
          () => [h(NIcon, null, { default: () => h(EyeOutline) }), ' 详情']
        )
      ]);
    }
  }
];

// 统计数据
const stats = computed(() => {
  const records = leakRecords.value;
  return {
    total: records.length,
    critical: records.filter(r => r.severity === 'CRITICAL').length,
    high: records.filter(r => r.severity === 'HIGH').length,
    medium: records.filter(r => r.severity === 'MEDIUM').length,
    low: records.filter(r => r.severity === 'LOW').length
  };
});

// 严重程度映射
function getSeverityType(severity?: string): 'error' | 'warning' | 'info' | 'success' {
  const typeMap: Record<string, 'error' | 'warning' | 'info' | 'success'> = {
    CRITICAL: 'error',
    HIGH: 'error',
    MEDIUM: 'warning',
    LOW: 'info'
  };
  return typeMap[severity || ''] || 'info';
}

function getSeverityText(severity?: string): string {
  const textMap: Record<string, string> = {
    CRITICAL: '严重',
    HIGH: '高危',
    MEDIUM: '中危',
    LOW: '低危'
  };
  return textMap[severity || ''] || severity || '未知';
}

function getSeverityIcon(severity?: string): string {
  const iconMap: Record<string, string> = {
    CRITICAL: '',
    HIGH: '',
    MEDIUM: '',
    LOW: ''
  };
  return iconMap[severity || ''] || '';
}

// 格式化时间
function formatTime(timestamp?: number): string {
  if (!timestamp) return '-';
  const date = new Date(timestamp);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}:${String(date.getSeconds()).padStart(2, '0')}`;
}

// 加载泄漏记录
async function loadLeakRecords() {
  loading.value = true;
  try {
    const res = await fetchLeakRecords(asMonitorProject(props.currentProject));
    if (res) {
      const data = res as any;
      leakRecords.value = data.recentLeaks || data.records || [];
    }
  } catch (error) {
    console.error('加载泄漏记录失败:', error);
  } finally {
    loading.value = false;
  }
}

// 显示详情
function showDetail(record: LeakRecord) {
  currentRecord.value = record;
  detailVisible.value = true;
}

// 手动检测
function handleTrigger() {
  emit('trigger');
  dialog.info({
    title: '手动检测',
    content: '已触发泄漏检测，请稍后查看结果。',
    positiveText: '确认'
  });
  setTimeout(() => {
    loadLeakRecords();
  }, 3000);
}

// 清除记录
function handleClearRecords() {
  dialog.warning({
    title: '确认清除',
    content: '将清除所有泄漏记录，此操作不可恢复。是否继续？',
    positiveText: '确认',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await clearLeakRecords(asMonitorProject(props.currentProject));
        message.success('已清除所有记录');
        loadLeakRecords();
        emit('refresh');
      } catch {
        message.error('清除失败');
      }
    }
  });
}

// 刷新列表
function handleRefresh() {
  loadLeakRecords();
  emit('refresh');
}

// 获取优化建议
function getOptimizationTitle(record: LeakRecord): string {
  if (!record.type) return '优化建议';

  if (record.type === '线程泄漏') {
    return '线程泄漏优化建议';
  } else if (record.type === '内存泄漏') {
    return '内存泄漏优化建议';
  } else if (record.type === '静态集合污染') {
    return '静态集合污染优化建议';
  }

  return '优化建议';
}

function getOptimizationSuggestion(record: LeakRecord): string {
  if (!record.type) return '';

  const details = record.details || '';

  if (record.type === '线程泄漏') {
    let suggestion = '线程泄漏可能的原因和优化方向：\n\n';

    if (details.includes('WebSocket')) {
      suggestion += '1. WebSocket连接未正确关闭\n';
      suggestion += '   - 检查 MessageNotificationEndpoint.java 和 WebSocketProxyEndpoint.java\n';
      suggestion += '   - 确保在 @OnClose 方法中正确清理 sessionMap\n\n';
    }

    if (details.includes('OA流程计划') || details.includes('OAPlanning')) {
      suggestion += '2. OA流程计划任务线程未清理\n';
      suggestion += '   - 检查 OaPlanningTask.java 中的 threadJobMap\n';
      suggestion += '   - 确保任务完成后调用 cleanupAllCompletedThreads()\n\n';
    }

    suggestion += '通用优化建议：\n';
    suggestion += '- 使用"清理线程"按钮手动清理\n';
    suggestion += '- 启用"自动清理"功能\n';
    suggestion += '- 查看日志文件获取更详细的堆栈信息';

    return suggestion;
  } else if (record.type === '内存泄漏') {
    return (
      '内存泄漏优化建议：\n\n' +
      '1. 检查是否有大对象未释放\n' +
      '2. 检查缓存是否设置了过期时间\n' +
      '3. 检查是否有静态集合持续增长\n' +
      '4. 使用 jmap 和 jhat 工具分析堆内存\n' +
      '5. 建议定期重启服务释放内存'
    );
  } else if (record.type === '静态集合污染') {
    let suggestion = '静态集合污染优化建议：\n\n';

    if (details.includes('OaPlanningTask')) {
      suggestion += '问题位置：com.jeespring.modules.oaplanning.job.OaPlanningTask.threadJobMap\n\n';
      suggestion += '优化方案：\n';
      suggestion += '1. 定期调用 cleanupAllCompletedThreads() 清理已完成的线程\n';
      suggestion += '2. 设置 Map 的最大容量限制\n';
      suggestion += '3. 使用 WeakHashMap 替换 HashMap\n';
    } else if (details.includes('WebSocket')) {
      suggestion += '问题位置：WebSocket 连接管理类的 sessionMap\n\n';
      suggestion += '优化方案：\n';
      suggestion += '1. 确保连接关闭时从 Map 中移除\n';
      suggestion += '2. 添加连接超时机制\n';
      suggestion += '3. 定期清理无效连接\n';
    } else if (details.includes('UserSelector')) {
      suggestion += '问题位置：com.jeespring.modules.userselector.web.UserSelectorController.USER_COUNT_CACHE\n\n';
      suggestion += '优化方案：\n';
      suggestion += '1. 设置缓存过期时间\n';
      suggestion += '2. 使用 Guava Cache 或 Caffeine 替换静态 Map\n';
      suggestion += '3. 限制缓存大小\n';
    }

    return suggestion;
  }

  return '请查看详细信息了解具体情况，并根据泄漏类型采取相应的优化措施。';
}

// 格式化详情
function formatDetails(details?: string): string {
  if (!details) return '暂无详细信息';
  if (typeof details === 'string') {
    try {
      const parsed = JSON.parse(details);
      return JSON.stringify(parsed, null, 2);
    } catch {
      return details;
    }
  }
  if (typeof details === 'object') {
    return JSON.stringify(details, null, 2);
  }
  return String(details);
}

// 生命周期
onMounted(() => {
  loadLeakRecords();
});

defineExpose({
  loadLeakRecords,
  handleRefresh
});
</script>

<template>
  <NCard title="泄漏记录" size="small">
    <template #header-extra>
      <NSpace>
        <NButton size="tiny" @click="handleClearRecords">
          <template #icon>
            <NIcon aria-hidden="true"><TrashOutline /></NIcon>
          </template>
          清除记录
        </NButton>
        <NButton size="tiny" type="primary" @click="handleTrigger">
          <template #icon>
            <NIcon aria-hidden="true"><PlayCircleOutline /></NIcon>
          </template>
          手动检测
        </NButton>
        <NButton size="tiny" :loading="loading" @click="handleRefresh">
          <template #icon>
            <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
          </template>
          刷新
        </NButton>
      </NSpace>
    </template>

    <!-- 统计概览 -->
    <NGrid :cols="5" :x-gap="12" :y-gap="12" class="mb-4">
      <NGi>
        <NCard size="small" hoverable>
          <NStatistic label="总计">
            {{ stats.total }}
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" hoverable>
          <NStatistic label="严重">
            <template #default>
              <span style="color: #f5222d">{{ stats.critical }}</span>
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" hoverable>
          <NStatistic label="高危">
            <template #default>
              <span style="color: #f5222d">{{ stats.high }}</span>
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" hoverable>
          <NStatistic label="中危">
            <template #default>
              <span style="color: #faad14">{{ stats.medium }}</span>
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" hoverable>
          <NStatistic label="低危">
            <template #default>
              <span style="color: #52c41a">{{ stats.low }}</span>
            </template>
          </NStatistic>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 记录列表 -->
    <NSpin :show="loading">
      <NDataTable
        :columns="columns"
        :data="records || leakRecords"
        :pagination="{ pageSize: 10 }"
        :scroll-x="600"
        size="small"
        striped
        :loading="loading || props.loading"
      />

      <!-- 空状态 -->
      <NEmpty v-if="!loading && (records || leakRecords).length === 0" description="暂无泄漏记录" class="mt-4" />
    </NSpin>

    <!-- 详情窗口 -->
    <NModal v-model:show="detailVisible" preset="dialog" title="泄漏详情" style="width: 800px">
      <NSpin v-if="currentRecord">
        <NGrid :cols="2" :x-gap="12" :y-gap="12" class="mb-4">
          <NGi>
            <div class="detail-item">
              <div class="detail-label">类型</div>
              <div class="detail-value">{{ currentRecord.type || '未知类型' }}</div>
            </div>
          </NGi>
          <NGi>
            <div class="detail-item">
              <div class="detail-label">严重程度</div>
              <div class="detail-value">
                <NTag :type="getSeverityType(currentRecord.severity)" size="small">
                  {{ getSeverityIcon(currentRecord.severity) }} {{ getSeverityText(currentRecord.severity) }}
                </NTag>
              </div>
            </div>
          </NGi>
          <NGi :span="2">
            <div class="detail-item">
              <div class="detail-label">描述</div>
              <div class="detail-value">{{ currentRecord.message || '暂无描述' }}</div>
            </div>
          </NGi>
          <NGi>
            <div class="detail-item">
              <div class="detail-label">值</div>
              <div class="detail-value">{{ currentRecord.value !== undefined ? currentRecord.value : '暂无数据' }}</div>
            </div>
          </NGi>
          <NGi>
            <div class="detail-item">
              <div class="detail-label">时间</div>
              <div class="detail-value">{{ formatTime(currentRecord.timestamp) }}</div>
            </div>
          </NGi>
        </NGrid>

        <!-- 详细信息 -->
        <div v-if="currentRecord.details" class="detail-section">
          <h4>详细信息</h4>
          <pre class="detail-pre">{{ formatDetails(currentRecord.details) }}</pre>
        </div>

        <!-- 优化建议 -->
        <NAlert :title="getOptimizationTitle(currentRecord)" type="info" class="mt-4">
          <pre class="suggestion-pre">{{ getOptimizationSuggestion(currentRecord) }}</pre>
        </NAlert>
      </NSpin>

      <template #action>
        <NSpace justify="end">
          <NButton @click="detailVisible = false">关闭</NButton>
        </NSpace>
      </template>
    </NModal>
  </NCard>
</template>

<style scoped>
.mb-4 {
  margin-bottom: 16px;
}

.mt-4 {
  margin-top: 16px;
}

.detail-item {
  padding: 8px;
  background: var(--hover-bg-color);
  border-radius: 6px;
}

.detail-label {
  font-size: 12px;
  color: var(--text-3);
  margin-bottom: 4px;
}

.detail-value {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
}

.detail-section {
  margin-top: 16px;
}

.detail-section h4 {
  margin: 0 0 8px 0;
  font-size: 14px;
  font-weight: 500;
}

.detail-pre {
  background: var(--hover-bg-color);
  padding: 12px;
  border-radius: 6px;
  font-size: 12px;
  line-height: 1.6;
  max-height: 300px;
  overflow-y: auto;
  white-space: pre-wrap;
  word-break: break-all;
  margin: 0;
}

.suggestion-pre {
  white-space: pre-wrap;
  word-break: break-all;
  margin: 0;
  font-size: 13px;
  line-height: 1.8;
}
</style>
