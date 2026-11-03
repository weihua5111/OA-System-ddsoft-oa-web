<script setup lang="ts">
/**
 * 普通任务详情（结构级 1:1 对齐原型《普通任务详情》六张状态变体）
 *
 * 20261027-chenweihua：原型的六张详情图是同一套骨架、按状态换动作区：
 * - 未开始：编辑任务 / 取消任务 / 删除任务；
 * - 进行中：处理任务 / 上传附件 / 未能完成 / 取消任务 / 编辑任务 / 删除任务；
 * - 已超时：处理任务 / 编辑任务 / 取消任务 / 删除任务；
 * - 未完成 / 已完成 / 已取消：只剩删除任务。
 *
 * <p>页面从上到下逐块对齐原型：
 * 标题 + 状态 + 动作区 → 基本信息 → 相关附件 → 评论记录 → 任务动态。
 *
 * <p>20261027-chenweihua：**后端没有任务的附件 / 评论 / 流水接口**，
 * 这三块渲染说明卡而不是画一张永远为空的表。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useDialog, useMessage } from 'naive-ui';
import { cancelCrmTask, crmTaskApi, finishCrmTask, getCrmTaskDetail, startCrmTask, unfinishCrmTask } from '@/service/api/crms';
import { useAuth } from '@/hooks/business/auth';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmStatusTag from '@/views/crms/components/CrmStatusTag.vue';
import { CRM_TASK_STATUS_LABEL, CRM_TASK_TYPE_LABEL } from '@/types/api/crms';
import { crmLabel } from '@/views/crms/utils/dict';
import { formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import type { CrmApprovalFlow, CrmDocAction, CrmTask, CrmTaskCmd } from '@/types/api/crms';
import { fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import { TASK_PERMS } from '@/views/crms/office/perms';
import TaskFinishModal from '@/views/crms/office/components/TaskFinishModal.vue';
import TaskFormModal from '@/views/crms/office/components/TaskFormModal.vue';

defineOptions({ name: 'CrmOfficeTaskDetail' });

const route = useRoute();
const router = useRouter();
const message = useMessage();
const dialog = useDialog();
const { hasAuth } = useAuth();

const id = computed(() => {
  const raw = route.query.id;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === 'string' ? value : '';
});

const task = ref<CrmTask | null>(null);
const loading = ref(false);
const submitting = ref(false);

/**
 * 20261104-chenweihua（BP-04）：服务端算出来的可执行动作。
 *
 * 此前按钮显隐是本页按 status 硬编码的（isDoing / isTimeout / isFinal），
 * 服务端另有一套状态机判定 —— 两边走偏就出现「按钮能点、点了报状态不允许」。
 */
const actions = ref<CrmDocAction[]>([]);

/** 20261104-chenweihua（BP-04）：任务操作流水（动态区的数据源） */
const flow = ref<CrmApprovalFlow[]>([]);

const status = computed(() => task.value?.status ?? 'not_started');
const isDoing = computed(() => status.value === 'doing');

/** 服务端是否放行这个动作 */
function allowed(action: CrmDocAction): boolean {
  return actions.value.includes(action);
}

async function loadDetail(): Promise<void> {
  if (!id.value) return;
  loading.value = true;
  try {
    // 20261104-chenweihua（BP-04）：改走统一详情端点 ——
    // 一次给全「任务 + 可执行动作 + 操作流水」。
    const detail = await getCrmTaskDetail(id.value);
    task.value = detail.doc as CrmTask;
    actions.value = detail.actions ?? [];
    flow.value = detail.flow ?? [];
  } catch {
    // 20261026-chenweihua：请求层已把失败冒到全局提示；这里保留上一次的数据不置空。
  } finally {
    loading.value = false;
  }
}

function goBack(): void {
  router.push({ path: '/crms/office/task' });
}

/* ---------------- 处理任务 / 未能完成 ---------------- */
const finishShow = ref(false);
const finishMode = ref<'finish' | 'unfinished'>('finish');

/**
 * 开始处理（未开始 → 进行中）。
 *
 * 20261104-chenweihua（BP-04）：状态机里 not_started → doing 是唯一一条正路，
 * 此前后端没有这条路径的端点，「未开始」的任务只能取消或删除。
 */
async function handleStart(): Promise<void> {
  if (!id.value) return;
  submitting.value = true;
  try {
    await startCrmTask(id.value);
    message.success('任务已开始处理');
    await loadDetail();
  } catch {
    // 20261104-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

function openFinish(mode: 'finish' | 'unfinished'): void {
  finishMode.value = mode;
  finishShow.value = true;
}

async function submitFinish(result: string): Promise<void> {
  if (!id.value) return;
  submitting.value = true;
  try {
    // 20261104-chenweihua（BP-04）：「未能完成」此前调的是 finish 接口 ——
    // finish 只会把状态写成 finished，于是用户点「未能完成」、
    // 页面提示「已标记为未完成」，库里记的却是**已完成**。
    // 后端补了独立的 unfinish 端点，这里按模式分别调。
    if (finishMode.value === 'unfinished') {
      await unfinishCrmTask(id.value, result);
    } else {
      await finishCrmTask(id.value, result);
    }
    message.success(finishMode.value === 'finish' ? '任务已完成' : '任务已标记为未完成');
    finishShow.value = false;
    await loadDetail();
  } catch {
    // 20261026-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

/* ---------------- 取消任务 ---------------- */

function handleCancel(): void {
  const target = task.value;
  if (!target) return;
  dialog.warning({
    title: '取消任务',
    content: `确认取消任务「${target.title}」？取消后任务不可再处理。`,
    positiveText: '确认取消',
    negativeText: '返回',
    onPositiveClick: async () => {
      try {
        await cancelCrmTask(target.id);
        message.success('任务已取消');
        await loadDetail();
      } catch {
        // 20261026-chenweihua：请求层已冒泡。
      }
    }
  });
}

/* ---------------- 编辑任务 ---------------- */

const formShow = ref(false);
const userOptions = ref<CrmPickerOption[]>([]);

async function submitForm(payload: CrmTaskCmd): Promise<void> {
  submitting.value = true;
  try {
    await crmTaskApi.update(payload);
    message.success('任务已更新');
    formShow.value = false;
    await loadDetail();
  } catch {
    // 20261026-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

/* ---------------- 删除任务 ---------------- */

function handleRemove(): void {
  const target = task.value;
  if (!target) return;
  dialog.warning({
    title: '删除任务',
    content: '是否确定删除对应的记录？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await crmTaskApi.remove(target.id);
        message.success('任务已删除');
        goBack();
      } catch {
        // 20261026-chenweihua：请求层已冒泡。
      }
    }
  });
}

/**
 * 各状态的页面名。
 *
 * 20261030-chenweihua：原型给六种状态各画了一张详情图，页面上各写了一个页面名
 * （普通任务详情(未开始) / (进行中) / (未完成) / (已完成) / (已取消) / (已超时)），
 * 这里用字面量表一一对应，不用模板串拼 —— 拼出来的名字在代码里搜不到。
 */
const TASK_DETAIL_TITLES: Record<string, string> = {
  not_started: '普通任务详情(未开始)',
  doing: '普通任务详情(进行中)',
  unfinished: '普通任务详情(未完成)',
  finished: '普通任务详情(已完成)',
  cancelled: '普通任务详情(已取消)',
  timeout: '普通任务详情(已超时)'
};

/** 任务动态里的两条固定文案（原型原文，原因备注为空时写「无」） */
const TIMELINE_UNFINISHED_TEXT = '任务未完成 原因备注：无';
const TIMELINE_CANCELLED_TEXT = '取消了任务 原因备注：无';

/**
 * 流水条目文案（BP-04）。
 *
 * 原型的写法：任务进度：0%，任务未开始 原因备注：… / 任务进度：100%，任务已完成 原因备注：… /
 * 任务未完成 原因备注：… / 取消了任务 原因备注：…。
 */
function flowText(row: CrmApprovalFlow): string {
  const remark = formatCrmText(row.remark);
  if (row.action === 'task_finish') return `任务进度：100%，任务已完成 原因备注：${remark}`;
  if (row.action === 'task_unfinish') return `任务未完成 原因备注：${remark}`;
  if (row.action === 'task_cancel') return `取消了任务 原因备注：${remark}`;
  const step = row.stepName ?? row.action;
  return remark === '—' ? step : `${step} 原因备注：${remark}`;
}

/** 页面标题（原型按状态给了六个页面名） */
const detailTitle = computed(() => TASK_DETAIL_TITLES[status.value ?? ''] ?? '普通任务详情');

/* ---------------- 任务动态 ---------------- */

/**
 * 动态条目（BP-04：改由后端的任务操作流水驱动）。
 *
 * 20261104-chenweihua：此前这一区是从任务本身反推的（未开始 / 已完成 / 未完成 / 已取消），
 * 「处理中 / 未能完成 / 取消」这些真实发生过的动作还原不出来。
 * 后端补了流水表后，这里直接渲染真实流水。
 */
const timeline = computed(() => {
  const item = task.value;
  if (!item) return [];
  if (flow.value.length) {
    return flow.value.map(row => ({
      text: flowText(row),
      operator: formatCrmText(row.operatorName),
      time: formatCrmDateTime(row.operateTime)
    }));
  }
  // 历史任务（补流水表之前建的）：仍按任务本身反推
  const entries: { text: string; operator: string; time: string }[] = [];
  if (item.createTime) {
    entries.push({
      text: `任务进度：0%，任务未开始 原因备注：${formatCrmText(item.remark)}`,
      operator: formatCrmText(item.creatorName),
      time: formatCrmDateTime(item.createTime)
    });
  }
  if (item.finishTime) {
    entries.push({
      text: `任务进度：100%，任务已完成 原因备注：${formatCrmText(item.result)}`,
      operator: formatCrmText(item.ownerName),
      time: formatCrmDateTime(item.finishTime)
    });
  }
  if (item.status === 'unfinished') {
    entries.push({
      text: item.remark ? `任务未完成 原因备注：${item.remark}` : TIMELINE_UNFINISHED_TEXT,
      operator: formatCrmText(item.ownerName),
      time: formatCrmDateTime(item.finishTime ?? item.updateTime)
    });
  }
  if (item.status === 'cancelled') {
    entries.push({
      text: item.remark ? `取消了任务 原因备注：${item.remark}` : TIMELINE_CANCELLED_TEXT,
      operator: formatCrmText(item.ownerName),
      time: formatCrmDateTime(item.finishTime ?? item.updateTime)
    });
  }
  return entries;
});

watch(id, () => {
  loadDetail().catch(() => undefined);
});

onMounted(() => {
  loadDetail().catch(() => undefined);
  fetchCrmUserOptions()
    .then(options => {
      userOptions.value = options;
    })
    .catch(() => {
      // 20261026-chenweihua：失败已冒泡，编辑表单的人员下拉暂时没有选项。
    });
});
</script>

<template>
  <CrmPageShell :title="detailTitle" :description="task ? `任务编号 ${task.taskNo}` : ''">
    <template #extra>
      <NButton size="small" @click="goBack">返回列表</NButton>
    </template>

    <NSpin :show="loading">
      <div class="crm-task-detail">
        <!-- 标题 + 状态 + 动作区 -->
        <div class="crm-task-detail__head">
          <div class="crm-task-detail__title">
            <span class="crm-task-detail__name">{{ detailTitle }}</span>
            <CrmStatusTag :code="status" :label="crmLabel(CRM_TASK_STATUS_LABEL, status)" />
          </div>
          <NSpace :size="8" align="center">
            <NButton
              v-if="allowed('task_start') && hasAuth(TASK_PERMS.edit.code)"
              size="small"
              type="primary"
              @click="handleStart"
            >
              开始处理
            </NButton>
            <NButton
              v-if="allowed('finish') && hasAuth(TASK_PERMS.edit.code)"
              size="small"
              type="primary"
              @click="openFinish('finish')"
            >
              处理任务
            </NButton>
            <NButton
              v-if="isDoing"
              size="small"
              @click="message.info('后端暂未提供「上传附件」接口，附件随新建任务时上传')"
            >
              上传附件
            </NButton>
            <NButton v-if="allowed('unfinish') && hasAuth(TASK_PERMS.edit.code)" size="small" @click="openFinish('unfinished')">
              未能完成
            </NButton>
            <NButton v-if="allowed('cancel') && hasAuth(TASK_PERMS.edit.code)" size="small" @click="handleCancel">
              取消任务
            </NButton>
            <NButton v-if="allowed('edit') && hasAuth(TASK_PERMS.edit.code)" size="small" @click="formShow = true">
              编辑任务
            </NButton>
            <NButton v-if="allowed('remove') && hasAuth(TASK_PERMS.remove.code)" size="small" type="error" @click="handleRemove">
              删除任务
            </NButton>
          </NSpace>
        </div>

        <!-- 基本信息 -->
        <section class="crm-task-detail__section">
          <h3 class="crm-task-detail__section-title">基本信息</h3>
          <NDescriptions :column="2" label-placement="left" bordered size="small">
            <NDescriptionsItem label="任务类型">
              {{ crmLabel(CRM_TASK_TYPE_LABEL, task?.taskType) }}
            </NDescriptionsItem>
            <NDescriptionsItem label="任务标题">{{ formatCrmText(task?.title) }}</NDescriptionsItem>
            <NDescriptionsItem label="完成状态：">{{ crmLabel(CRM_TASK_STATUS_LABEL, status) }}</NDescriptionsItem>
            <NDescriptionsItem label="开始时间">{{ formatCrmDateTime(task?.startTime) }}</NDescriptionsItem>
            <NDescriptionsItem label="结束时间">{{ formatCrmDateTime(task?.deadline) }}</NDescriptionsItem>
            <NDescriptionsItem label="紧要程度">—</NDescriptionsItem>
            <NDescriptionsItem label="关联业务">{{ formatCrmText(task?.bizName) }}</NDescriptionsItem>
            <NDescriptionsItem label="任务描述" :span="2">{{ formatCrmText(task?.content) }}</NDescriptionsItem>
            <NDescriptionsItem label="负责人员">{{ formatCrmText(task?.ownerName) }}</NDescriptionsItem>
            <NDescriptionsItem label="参与人员">—</NDescriptionsItem>
            <NDescriptionsItem label="任务提醒">准时</NDescriptionsItem>
            <NDescriptionsItem label="提醒方式">系统消息</NDescriptionsItem>
            <NDescriptionsItem label="创建时间">{{ formatCrmDateTime(task?.createTime) }}</NDescriptionsItem>
          </NDescriptions>
        </section>

        <!-- 相关附件 -->
        <section class="crm-task-detail__section">
          <h3 class="crm-task-detail__section-title">相关附件</h3>
          <NAlert type="info" :bordered="false" title="附件暂未接入">
            后端暂未提供「按任务查询附件」的接口，接入后在此展示附件表格。
          </NAlert>
        </section>

        <!-- 评论记录 -->
        <section class="crm-task-detail__section">
          <h3 class="crm-task-detail__section-title">评论记录</h3>
          <NAlert type="info" :bordered="false" title="评论暂未接入">
            后端暂未提供任务评论接口，接入后这里展示评论列表与评论输入框。
          </NAlert>
          <NSpace :size="8" class="crm-task-detail__comment">
            <NInput placeholder="请输入评论内容" disabled />
            <NButton type="primary" disabled>评论</NButton>
          </NSpace>
        </section>

        <!-- 任务动态 -->
        <section class="crm-task-detail__section">
          <h3 class="crm-task-detail__section-title">任务动态</h3>
          <NTimeline v-if="timeline.length">
            <NTimelineItem
              v-for="(entry, index) in timeline"
              :key="index"
              :title="entry.operator"
              :time="entry.time"
              type="info"
            >
              <div class="crm-task-detail__timeline-text">{{ entry.text }}</div>
            </NTimelineItem>
          </NTimeline>
          <NAlert v-else type="info" :bordered="false" title="暂无动态">任务还没有产生处理记录。</NAlert>
        </section>
      </div>
    </NSpin>

    <TaskFinishModal
      :show="finishShow"
      :submitting="submitting"
      @update:show="v => (finishShow = v)"
      @submit="submitFinish"
    />

    <TaskFormModal
      :show="formShow"
      :task="task"
      :user-options="userOptions"
      :submitting="submitting"
      @update:show="v => (formShow = v)"
      @submit="submitForm"
    />
  </CrmPageShell>
</template>

<style scoped>
.crm-task-detail__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 4px 0 14px;
  flex-wrap: wrap;
}

.crm-task-detail__title {
  display: flex;
  align-items: center;
  gap: 8px;
}

.crm-task-detail__name {
  font-size: 15px;
  font-weight: 600;
}

.crm-task-detail__section {
  padding-bottom: 20px;
}

.crm-task-detail__section-title {
  margin: 0 0 10px;
  font-size: 14px;
  font-weight: 600;
}

.crm-task-detail__timeline-text {
  font-size: 13px;
}

.crm-task-detail__comment {
  margin-top: 10px;
}

.crm-task-detail__tip {
  margin-top: 12px;
}
</style>
