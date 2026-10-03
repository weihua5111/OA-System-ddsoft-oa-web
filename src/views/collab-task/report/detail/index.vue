<script setup lang="ts">
/**
 * 任务详情页（§6.6.4 / §6.6.5⑥ 标签页式布局 + 固定快捷操作栏）
 * 标签页：基础信息 / 子任务 / 检查事项 / 工时成本 / 附件文档 / 评论协作 / 操作日志 / 关联关系
 */

import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NCheckbox,
  NDescriptions,
  NDescriptionsItem,
  NDivider,
  NEmpty,
  NInput,
  NProgress,
  NSelect,
  NSlider,
  NSpace,
  NTabPane,
  NTabs,
  NTag,
  NText,
  useMessage
} from 'naive-ui';
import {
  addComment,
  fetchCheckItems,
  fetchComments,
  fetchCosts,
  fetchRelations,
  fetchTaskDetail,
  fetchTaskLogs,
  fetchViewTree,
  fetchWorklogs,
  updateCheckItem,
  updateTaskProgress
} from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import { getLocale } from '@/utils/format';
import type { CheckItem, CostItem, Task, TaskComment, TaskLog, TaskRelation, Worklog } from '@/types/api/collab-task';
import TaskStatusTag from '@/views/collab-task/components/TaskStatusTag.vue';
import TaskPriorityTag from '@/views/collab-task/components/TaskPriorityTag.vue';
import CommentList from '@/views/collab-task/components/CommentList.vue';

defineOptions({ name: 'CollabTaskReportDetail' });

const route = useRoute();
const router = useRouter();
const store = useCollabTaskStore();
const message = useMessage();

const taskId = computed(() => (route.params.id as string) || '');
const task = ref<Task | null>(null);
const items = ref<CheckItem[]>([]);
const logs = ref<TaskLog[]>([]);
const worklogs = ref<Worklog[]>([]);
const costs = ref<CostItem[]>([]);
const relations = ref<TaskRelation[]>([]);
const comments = ref<TaskComment[]>([]);
const subtasks = ref<Task[]>([]);
const quickProgress = ref(0);
const activeTab = ref('basic');

async function load() {
  if (!taskId.value) return;
  const res = await fetchTaskDetail(taskId.value);
  task.value = res.data;
  quickProgress.value = res.data.progress;
  if (task.value) store.visit(task.value);
  items.value = (await fetchCheckItems(taskId.value)).data;
  logs.value = (await fetchTaskLogs(taskId.value)).data;
  worklogs.value = (await fetchWorklogs(taskId.value)).data;
  costs.value = (await fetchCosts(taskId.value)).data;
  relations.value = (await fetchRelations(taskId.value)).data;
  comments.value = (await fetchComments(taskId.value)).data;
  const tree = (await fetchViewTree()).data;
  subtasks.value = tree.filter(t => t.parentId === taskId.value);
}
onMounted(load);
watch(taskId, load);

/** 成本汇总 */
const costTotal = computed(() => {
  const est = costs.value.reduce((s, c) => s + c.estCost, 0);
  const act = costs.value.reduce((s, c) => s + c.actualCost, 0);
  return { est, act, over: act > est };
});

async function saveProgress() {
  if (!task.value) return;
  await updateTaskProgress(task.value.id, quickProgress.value, '详情页快捷更新');
  message.success('进度已更新');
  load();
}

async function toggleItem(c: CheckItem) {
  await updateCheckItem(c.id, { done: !c.done });
  load();
}

async function onAddComment(payload: { content: string; parentId?: string; scope: TaskComment['scope'] }) {
  if (!task.value) return;
  await addComment(task.value.id, payload.content, payload.parentId, payload.scope);
  comments.value = (await fetchComments(task.value.id)).data;
  store.bump();
}
</script>

<template>
  <div v-if="task" style="display: flex; flex-direction: column; gap: 12px">
    <!-- 固定快捷操作栏 -->
    <NCard size="small">
      <NSpace align="center" wrap>
        <span style="font-weight: 600">{{ task.code }}</span>
        <TaskStatusTag :status="task.status" />
        <TaskPriorityTag :priority="task.priority" />
        <NText depth="3">{{ task.title }}</NText>
        <NSpace align="center" style="margin-left: auto">
          <span style="font-size: 13px">进度</span>
          <NSlider v-model:value="quickProgress" :min="0" :max="100" style="width: 120px" />
          <NButton size="small" type="primary" secondary @click="saveProgress">更新</NButton>
          <NButton size="small" type="success" secondary @click="router.push({ name: 'collab-task_lifecycle_audit' })">
            提交验收
          </NButton>
        </NSpace>
      </NSpace>
    </NCard>

    <NTabs v-model:value="activeTab" type="line" animated>
      <!-- 基础信息 -->
      <NTabPane name="basic" tab="基础信息">
        <NDescriptions :column="2" bordered size="small">
          <NDescriptionsItem label="负责人">{{ task.assigneeName || '未分配' }}</NDescriptionsItem>
          <NDescriptionsItem label="创建人">{{ task.creatorName }}</NDescriptionsItem>
          <NDescriptionsItem label="类型">{{ task.type }}</NDescriptionsItem>
          <NDescriptionsItem label="所属项目">{{ task.projectName || '-' }}</NDescriptionsItem>
          <NDescriptionsItem label="计划时间">{{ task.planStart }} ~ {{ task.planEnd }}</NDescriptionsItem>
          <NDescriptionsItem label="实际时间">
            {{ task.actualStart || '-' }} ~ {{ task.actualEnd || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="工时">{{ task.actualHours ?? 0 }} / {{ task.estHours ?? 0 }} h</NDescriptionsItem>
          <NDescriptionsItem label="里程碑">
            {{ task.milestone ? `M${task.milestoneLevel || 1} 级` : '否' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="进度" :span="2">
            <NProgress type="line" :percentage="task.progress" :height="14" />
          </NDescriptionsItem>
          <NDescriptionsItem label="描述" :span="2">{{ task.description || '暂无描述' }}</NDescriptionsItem>
          <NDescriptionsItem v-if="task.blockReason" label="阻塞原因" :span="2">
            <NTag type="error" :bordered="false">{{ task.blockReason }}</NTag>
          </NDescriptionsItem>
          <NDescriptionsItem label="验收标准" :span="2">
            <NTag
              v-for="c in task.acceptanceCriteria || []"
              :key="c"
              size="small"
              :bordered="false"
              style="margin-right: 6px"
            >
              {{ c }}
            </NTag>
          </NDescriptionsItem>
        </NDescriptions>
      </NTabPane>

      <!-- 子任务 -->
      <NTabPane name="sub" tab="子任务">
        <NEmpty v-if="!subtasks.length" description="暂无子任务" />
        <div
          v-for="s in subtasks"
          :key="s.id"
          style="display: flex; align-items: center; gap: 8px; padding: 8px 0; border-bottom: 1px dashed #f0f0f0"
        >
          <TaskStatusTag :status="s.status" />
          <NText depth="2">{{ s.title }}</NText>
          <NText depth="3" style="font-size: 12px; margin-left: auto">
            {{ s.assigneeName || '未分配' }} ｜ {{ s.progress }}%
          </NText>
        </div>
      </NTabPane>

      <!-- 检查事项 -->
      <NTabPane name="items" tab="检查事项">
        <div
          v-for="c in items"
          :key="c.id"
          style="display: flex; align-items: center; gap: 8px; padding: 6px 0; border-bottom: 1px dashed #f0f0f0"
        >
          <NCheckbox :checked="c.done" @update:checked="toggleItem(c)">{{ c.title }}</NCheckbox>
          <NTag v-if="c.needAccept" size="tiny" :bordered="false" :type="c.accepted ? 'success' : 'warning'">
            {{ c.accepted ? '已验收' : '待验收' }}
          </NTag>
          <NText v-if="c.doneTime" depth="3" style="font-size: 12px; margin-left: auto">
            {{ c.doneBy }} {{ c.doneTime }}
          </NText>
        </div>
      </NTabPane>

      <!-- 工时成本 -->
      <NTabPane name="cost" tab="工时成本">
        <NDescriptions :column="3" bordered size="small" style="margin-bottom: 12px">
          <NDescriptionsItem label="预估成本">¥{{ costTotal.est.toLocaleString(getLocale()) }}</NDescriptionsItem>
          <NDescriptionsItem label="实际成本">¥{{ costTotal.act.toLocaleString(getLocale()) }}</NDescriptionsItem>
          <NDescriptionsItem label="状态">
            <NTag v-if="costTotal.over" type="error" size="small" :bordered="false">超支预警</NTag>
            <NTag v-else type="success" size="small" :bordered="false">正常</NTag>
          </NDescriptionsItem>
        </NDescriptions>
        <div v-for="c in costs" :key="c.id" style="display: flex; gap: 12px; font-size: 13px; padding: 4px 0">
          <NTag size="small" :bordered="false">
            {{ { LABOR: '人工', MATERIAL: '物资', OUTSOURCE: '外包' }[c.type] }}
          </NTag>
          <span>{{ c.name }}</span>
          <NText depth="3">预估 ¥{{ c.estCost }} / 实际 ¥{{ c.actualCost }}</NText>
        </div>
        <NDivider />
        <div v-for="w in worklogs" :key="w.id" style="display: flex; gap: 12px; font-size: 13px; padding: 4px 0">
          <NTag size="small" :bordered="false" :color="{ color: '#f0f0f0' }">{{ w.workDate }}</NTag>
          <span>{{ w.userName }}</span>
          <span style="color: #666">{{ w.hours }}h</span>
          <NText depth="3" ellipsis style="max-width: 300px">{{ w.note }}</NText>
          <NTag
            size="tiny"
            :bordered="false"
            :type="w.status === 'APPROVED' ? 'success' : w.status === 'REJECTED' ? 'error' : 'warning'"
            style="margin-left: auto"
          >
            {{ w.status === 'APPROVED' ? '已审批' : w.status === 'REJECTED' ? '已驳回' : '待审批' }}
          </NTag>
        </div>
      </NTabPane>

      <!-- 附件文档 -->
      <NTabPane name="files" tab="附件文档">
        <NEmpty description="暂无附件（演示环境，对接后接入 file-library）" />
      </NTabPane>

      <!-- 评论协作 -->
      <NTabPane name="comment" tab="评论协作">
        <CommentList :comments="comments" @add="onAddComment" />
      </NTabPane>

      <!-- 操作日志 -->
      <NTabPane name="logs" tab="操作日志">
        <div
          v-for="l in logs"
          :key="l.id"
          style="display: flex; gap: 8px; padding: 6px 0; font-size: 13px; border-bottom: 1px dashed #f0f0f0"
        >
          <NTag size="small" :bordered="false" :color="{ color: '#f0f0f0' }">{{ l.action }}</NTag>
          <span style="color: #666">{{ l.operatorName }} {{ l.createTime }}</span>
          <span v-if="l.before || l.after" style="color: #999; margin-left: auto">
            {{ l.before || '' }} → {{ l.after || '' }}{{ l.reason ? `（${l.reason}）` : '' }}
          </span>
        </div>
      </NTabPane>

      <!-- 关联关系 -->
      <NTabPane name="relation" tab="关联关系">
        <div
          v-for="r in relations"
          :key="r.id"
          style="
            display: flex;
            gap: 8px;
            align-items: center;
            padding: 6px 0;
            font-size: 13px;
            border-bottom: 1px dashed #f0f0f0;
          "
        >
          <NTag size="small" :bordered="false" type="info">
            {{ { PREDECESSOR: '前置', SUCCESSOR: '后置', BLOCK: '阻塞', REFERENCE: '引用', SAME: '同类' }[r.type] }}
          </NTag>
          <span>{{ r.targetId ? `任务 ${r.targetId}` : '' }}</span>
          <NText v-if="r.refNo" depth="3" style="margin-left: auto">外部单据：{{ r.refType }} #{{ r.refNo }}</NText>
        </div>
        <NEmpty v-if="!relations.length" description="暂无关联" />
      </NTabPane>
    </NTabs>
  </div>
  <NEmpty v-else description="任务不存在或已删除" style="margin-top: 80px" />
</template>
