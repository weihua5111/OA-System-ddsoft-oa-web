<script setup lang="ts">
/**
 * 任务日志/完成历史组件
 * @author chenweihua
 * @description 任务操作日志和完成历史记录
 */
import { computed, ref } from 'vue';
import { NAvatar, NCard, NEmpty, NIcon, NSpin, NTag, NTimeline, NTimelineItem } from 'naive-ui';
import { CheckmarkDoneOutline, PauseOutline, PersonOutline, PlayOutline, TimeOutline } from '@vicons/ionicons5';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import { $t } from '@/locales';
import type { TaskFinishRecord, TaskLog } from '../api';

/** 完工记录在日志时间线中消费的扩展字段（服务层 CompletionHistory 类型偏薄） */
type FinishHistoryRow = TaskFinishRecord & {
  createDate?: string;
  createBy?: string;
  createName?: string;
  content?: string;
  auditStatus?: string;
};

/** 时间线统一视图模型：操作日志与完工记录合并后的形状 */
interface LogItem extends Partial<TaskLog> {
  id: string;
  type: 'log' | 'finish';
  logType?: string;
  createDate?: string;
  createBy?: string;
  createName?: string;
  content?: string;
  status?: string | number;
  auditStatus?: string;
}

type TimelineTagType = 'default' | 'info' | 'success' | 'warning' | 'error';

const props = defineProps<{
  logList?: TaskLog[];
  finishList?: FinishHistoryRow[];
}>();

// 合并日志和完成记录
const combinedLogs = computed<LogItem[]>(() => {
  const logs: LogItem[] = [];

  if (props.logList) {
    logs.push(...props.logList.map(log => ({ ...log, type: 'log' as const })));
  }

  if (props.finishList) {
    logs.push(
      ...props.finishList.map(record => ({
        id: record.id,
        type: 'finish' as const,
        createDate: record.createDate ?? record.finishDate,
        createBy: record.createBy,
        createName: record.createName ?? record.finishUser?.name,
        content: record.content ?? record.finishMemo,
        status: record.status,
        auditStatus: record.auditStatus,
        logType: 'finish'
      }))
    );
  }

  // 按时间倒序排序
  return logs.sort((a, b) => {
    const dateA = new Date(a.createDate || 0).getTime();
    const dateB = new Date(b.createDate || 0).getTime();
    return dateB - dateA;
  });
});

// 获取日志图标
function getLogIcon(log: LogItem): typeof TimeOutline {
  const type = log.logType;
  switch (type) {
    case 'complete':
      return CheckmarkDoneOutline;
    case 'pause':
      return PauseOutline;
    case 'resume':
      return PlayOutline;
    case 'assign':
      return PersonOutline;
    default:
      return TimeOutline;
  }
}

// 获取日志颜色
function getLogColor(log: LogItem): TimelineTagType {
  const type = log.logType;
  switch (type) {
    case 'complete':
      return 'success';
    case 'pause':
      return 'warning';
    case 'resume':
      return 'info';
    case 'assign':
      return 'default';
    case 'finish':
      return 'success';
    default:
      return 'default';
  }
}

// 获取日志类型标签
function getLogTypeTag(log: LogItem): string {
  const type = log.logType;
  switch (type) {
    case 'complete':
      return $t('oa.task.action.finish');
    case 'pause':
      return $t('oa.task.action.pause');
    case 'resume':
      return $t('oa.task.action.resume');
    case 'assign':
      return $t('oa.task.assign.title');
    case 'finish':
      return $t('oa.task.finishApply.title');
    default:
      return $t('common.operate');
  }
}
</script>

<template>
  <div class="task-history">
    <NEmpty v-if="combinedLogs.length === 0" :description="$t('oa.task.emptyLogs')" />

    <NTimeline v-else>
      <NTimelineItem
        v-for="log in combinedLogs"
        :key="log.id"
        :type="getLogColor(log)"
        :title="log.createName || log.createBy"
        :content="log.content"
        :time="log.createDate"
      >
        <template #icon>
          <NIcon aria-hidden="true">
            <component :is="getLogIcon(log)" />
          </NIcon>
        </template>
        <template #header>
          <div class="log-header">
            <span class="log-creator">{{ log.createName || log.createBy }}</span>
            <NTag :type="getLogColor(log)" size="small">
              {{ getLogTypeTag(log) }}
            </NTag>
          </div>
        </template>
        <div class="log-content">
          <div v-if="log.content" class="log-text" v-html="sanitizeRichTextHtml(log.content)"></div>

          <!-- 完工申请详情 -->
          <div v-if="log.type === 'finish' && log.auditStatus" class="finish-detail">
            <div class="audit-status">
              <NTag :type="log.auditStatus === '1' ? 'success' : 'warning'" size="small">
                {{
                  log.auditStatus === '1'
                    ? $t('oa.task.approval.approved')
                    : $t('oa.task.approval.pendingReview')
                }}
              </NTag>
            </div>
          </div>
        </div>
      </NTimelineItem>
    </NTimeline>
  </div>
</template>

<style scoped>
.task-history {
  padding: 16px 0;
}

.log-header {
  display: flex;
  align-items: center;
  gap: 8px;
}

.log-creator {
  font-weight: 500;
}

.log-content {
  margin-top: 8px;
}

.log-text {
  color: var(--text-2);
  line-height: 1.6;
}

.finish-detail {
  margin-top: 8px;
}

.audit-status {
  display: flex;
  gap: 8px;
}
</style>
