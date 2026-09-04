<script setup lang="ts">
/**
 * 泄漏记录组件 - Leak Records
 *
 * 功能：
 * 1. 显示泄漏记录列表
 * 2. 严重程度标签
 * 3. 详情查看
 * 4. 优化建议
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI
 */
import { defineOptions, ref, h } from 'vue';
import dayjs from 'dayjs';
import { NCard, NButton, NSpace, NDataTable, NTag, NModal, NDescriptions, NDescriptionsItem, NAlert, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';


;;;
import {
  TrashOutline,
  PlayCircleOutline
} from '@vicons/ionicons5';;;
import type { ProjectType } from '@/service/api/monitor';
import type { LeakRecord } from '@/service/api/monitor/alert';
import { clearAlerts } from '@/service/api/monitor/alert';

defineOptions({ name: 'LeakRecords' });

const props = defineProps<{
  records: LeakRecord[];
  currentProject: ProjectType;
}>();

const emit = defineEmits<{
  trigger: [];
  refresh: [];
}>();

const message = useMessage();

// ==================== 状态 ====================
const detailVisible = ref(false);
const currentRecord = ref<LeakRecord | null>(null);
const analysisLoading = ref(false);
const clearConfirmVisible = ref(false);

// ==================== 计算属性 ====================
const severityOptions = [
  { label: '全部', value: null },
  { label: '低危', value: 'LOW' },
  { label: '中危', value: 'MEDIUM' },
  { label: '高危', value: 'HIGH' },
  { label: '严重', value: 'CRITICAL' }
];

// ==================== 表格列定义 ====================
const columns: DataTableColumns<LeakRecord> = [
  {
    title: '严重程度',
    key: 'severity',
    width: 100,
    render: (row) => {
      return h(NTag, {
        type: getSeverityTagType(row.severity),
        size: 'small'
      }, () => `${getSeverityIcon(row.severity)} ${getSeverityText(row.severity)}`);
    }
  },
  {
    title: '类型',
    key: 'type',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '描述',
    key: 'message',
    ellipsis: { tooltip: true }
  },
  {
    title: '值',
    key: 'value',
    width: 80,
    render: (row) => row.value !== undefined ? row.value : '-'
  },
  {
    title: '时间',
    key: 'timestamp',
    width: 160,
    render: (row) => formatTime(row.timestamp)
  },
  {
    title: '操作',
    key: 'actions',
    width: 80,
    fixed: 'right',
    render: (row) =>
      h(
        NButton,
        {
          size: 'small',
          type: 'primary',
          onClick: () => showDetail(row)
        },
        {
          icon: () => h('NIcon', null, { default: () => h(EyeOutline) }),
          default: () => '详情'
        }
      )
  }
];

// ==================== 方法 ====================

/** 获取严重程度标签类型 */
function getSeverityTagType(severity: string): 'success' | 'warning' | 'error' | 'info' | 'default' {
  const typeMap: Record<string, 'success' | 'warning' | 'error' | 'info' | 'default'> = {
    'LOW': 'success',
    'MEDIUM': 'warning',
    'HIGH': 'error',
    'CRITICAL': 'error'
  };
  return typeMap[severity] || 'default';
}

/** 获取严重程度图标 */
function getSeverityIcon(severity: string): string {
  const icons: Record<string, string> = {
    'LOW': '',
    'MEDIUM': '',
    'HIGH': '',
    'CRITICAL': ''
  };
  return icons[severity] || '';
}

/** 获取严重程度文本 */
function getSeverityText(severity: string): string {
  const texts: Record<string, string> = {
    'LOW': '低危',
    'MEDIUM': '中危',
    'HIGH': '高危',
    'CRITICAL': '严重'
  };
  return texts[severity] || severity;
}

/** 格式化时间 */
function formatTime(timestamp: number): string {
  if (!timestamp) return '未知时间';
  return dayjs(timestamp).format('YYYY-MM-DD HH:mm:ss');
}

/** 显示详情 */
function showDetail(record: LeakRecord) {
  currentRecord.value = record;
  detailVisible.value = true;
}

/** 格式化详情 */
function formatDetails(details?: string): string {
  if (!details) return '暂无详细信息';
  try {
    const parsed = JSON.parse(details);
    return JSON.stringify(parsed, null, 2);
  } catch {
    return details;
  }
}

/** 获取优化建议标题 */
function getOptimizationTitle(record: LeakRecord): string {
  if (!record) return '优化建议';

  if (record.type === '线程泄漏') {
    return '线程泄漏优化建议';
  } else if (record.type === '内存泄漏') {
    return '内存泄漏优化建议';
  } else if (record.type === '静态集合污染') {
    return '静态集合污染优化建议';
  }

  return '优化建议';
}

/** 获取优化建议 */
function getOptimizationSuggestion(record: LeakRecord): string {
  if (!record) return '';

  const details = record.details || '';

  if (record.type === '线程泄漏') {
    let suggestion = '线程泄漏可能的原因和优化方向：\n\n';

    if (details.includes('WebSocket')) {
      suggestion += '1. WebSocket连接未正确关闭\n';
      suggestion += '   - 检查 MessageNotificationEndpoint.java 和 WebSocketProxyEndpoint.java\n';
      suggestion += '   - 确保在 @OnClose 方法中正确清理 sessionMap\n';
      suggestion += '   - 建议添加连接超时机制\n\n';
    }

    if (details.includes('OA流程计划') || details.includes('OAPlanning')) {
      suggestion += '2. OA流程计划任务线程未清理\n';
      suggestion += '   - 检查 OaPlanningTask.java 中的 threadJobMap\n';
      suggestion += '   - 确保任务完成后调用 cleanupAllCompletedThreads()\n';
      suggestion += '   - 建议定期自动清理已完成的线程\n\n';
    }

    if (details.includes('HTTP线程池') || details.includes('http-nio')) {
      suggestion += '3. HTTP线程池配置不当\n';
      suggestion += '   - 检查 server.tomcat.threads.max 配置\n';
      suggestion += '   - 检查是否有长时间阻塞的请求\n';
      suggestion += '   - 建议添加请求超时配置\n\n';
    }

    if (details.includes('异步任务') || details.includes('async')) {
      suggestion += '4. 异步任务未正确计数\n';
      suggestion += '   - 检查 @Async 注解的方法\n';
      suggestion += '   - 确保使用线程池而非无限制创建线程\n';
      suggestion += '   - 建议配置 spring.task.execution.pool.max-size\n\n';
    }

    suggestion += '通用优化建议：\n';
    suggestion += '- 使用"清理线程"按钮手动清理\n';
    suggestion += '- 启用"自动清理"功能（已默认启用）\n';
    suggestion += '- 查看日志文件获取更详细的堆栈信息\n';
    suggestion += '- 使用"线程分析"查看具体哪些线程占用资源最多';

    return suggestion;
  } else if (record.type === '内存泄漏') {
    return '内存泄漏优化建议：\n\n' +
           '1. 检查是否有大对象未释放\n' +
           '2. 检查缓存是否设置了过期时间\n' +
           '3. 检查是否有静态集合持续增长\n' +
           '4. 使用 jmap 和 jhat 工具分析堆内存\n' +
           '5. 建议定期重启服务释放内存';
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

/** 手动检测 */
function handleTrigger() {
  emit('trigger');
}

/** 清除记录 */
function handleClearRecords() {
  clearConfirmVisible.value = true;
}

/** 确认清除 */
function confirmClear() {
  message.success('已清除所有记录');
  emit('refresh');
  clearConfirmVisible.value = false;
}
</script>

<template>
  <div class="leak-records">
    <NCard title="泄漏记录 (最近10条)" size="small">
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
        </NSpace>
      </template>

      <!-- 记录表格 -->
      <NDataTable
        :columns="columns"
        :data="records"
        :pagination="{ pageSize: 10 }"
        :scroll-y="400"
        size="small"
        striped
        :loading="false"
      />

      <!-- 空状态 -->
      <div v-if="records.length === 0" class="empty-state">
        <p>暂无泄漏记录</p>
      </div>
    </NCard>

    <!-- 详情窗口 -->
    <NModal
      v-model:show="detailVisible"
      preset="dialog"
      title="泄漏详情"
      style="width: 800px"
    >
      <template v-if="currentRecord">
        <NDescriptions :column="1" bordered size="small">
          <NDescriptionsItem label="类型">
            {{ currentRecord.type || '未知类型' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="严重程度">
            <NTag :type="getSeverityTagType(currentRecord.severity)" size="small">
              {{ getSeverityText(currentRecord.severity) }}
            </NTag>
          </NDescriptionsItem>
          <NDescriptionsItem label="描述">
            {{ currentRecord.message || '暂无描述' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="值">
            {{ currentRecord.value !== undefined ? currentRecord.value : '暂无数据' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="时间">
            {{ formatTime(currentRecord.timestamp) }}
          </NDescriptionsItem>
          <NDescriptionsItem label="详细信息" v-if="currentRecord.details">
            <div style="max-height: 400px; overflow-y: auto;">
              <pre style="margin: 0; white-space: pre-wrap; font-size: 12px;">{{ formatDetails(currentRecord.details) }}</pre>
            </div>
          </NDescriptionsItem>
        </NDescriptions>

        <!-- 优化建议 -->
        <NAlert type="info" class="mt-4">
          <template #header>{{ getOptimizationTitle(currentRecord) }}</template>
          <pre style="margin: 0; white-space: pre-wrap;">{{ getOptimizationSuggestion(currentRecord) }}</pre>
        </NAlert>
      </template>

      <template #action>
        <NSpace justify="end">
          <NButton @click="detailVisible = false">关闭</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 清除确认窗口 -->
    <NModal
      v-model:show="clearConfirmVisible"
      preset="dialog"
      title="确认清除"
      style="width: 400px"
    >
      <p>将清除所有泄漏记录，此操作不可恢复。是否继续？</p>
      <template #action>
        <NSpace justify="end">
          <NButton @click="clearConfirmVisible = false">取消</NButton>
          <NButton type="error" @click="confirmClear">确认</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.leak-records {
  width: 100%;
}

.empty-state {
  text-align: center;
  padding: 40px 0;
  color: #8c8c8c;
}

.mt-4 {
  margin-top: 16px;
}
</style>
