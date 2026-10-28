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
import { cancelCrmTask, crmTaskApi, finishCrmTask } from '@/service/api/cmrs';
import { useAuth } from '@/hooks/business/auth';
import CrmPageShell from '@/views/cmrs/components/CrmPageShell.vue';
import CrmStatusTag from '@/views/cmrs/components/CrmStatusTag.vue';
import { CRM_TASK_STATUS_LABEL, CRM_TASK_TYPE_LABEL } from '@/types/api/cmrs';
import { crmLabel } from '@/views/cmrs/utils/dict';
import { formatCrmDateTime, formatCrmText } from '@/views/cmrs/utils/format';
import type { CrmTask, CrmTaskCmd } from '@/types/api/cmrs';
import { fetchCrmUserOptions } from '@/views/cmrs/utils/crm-picker';
import type { CrmPickerOption } from '@/views/cmrs/utils/crm-picker';
import { TASK_PERMS } from '@/views/cmrs/office/perms';
import TaskFinishModal from '@/views/cmrs/office/components/TaskFinishModal.vue';
import TaskFormModal from '@/views/cmrs/office/components/TaskFormModal.vue';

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

const status = computed(() => task.value?.status ?? 'not_started');
const isDoing = computed(() => status.value === 'doing');
const isTimeout = computed(() => status.value === 'timeout');
const isFinal = computed(() => ['finished', 'unfinished', 'cancelled'].includes(status.value));

async function loadDetail(): Promise<void> {
  if (!id.value) return;
  loading.value = true;
  try {
    task.value = await crmTaskApi.detail(id.value);
  } catch {
    // 20261026-chenweihua：请求层已把失败冒到全局提示；这里保留上一次的数据不置空。
  } finally {
    loading.value = false;
  }
}

function goBack(): void {
  router.push({ path: '/cmrs/office/task' });
}

/* ---------------- 处理任务 / 未能完成 ---------------- */

const finishShow = ref(false);
const finishMode = ref<'finish' | 'unfinished'>('finish');

function openFinish(mode: 'finish' | 'unfinished'): void {
  finishMode.value = mode;
  finishShow.value = true;
}

async function submitFinish(result: string): Promise<void> {
  if (!id.value) return;
  submitting.value = true;
  try {
    await finishCrmTask(id.value, result);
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

/* ---------------- 任务动态 ---------------- */

/** 动态条目（后端无流水表，只能还原状态变化留下的痕迹） */
const timeline = computed(() => {
  const item = task.value;
  if (!item) return [];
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
  <CrmPageShell :title="task?.title ?? '普通任务详情'" :description="task ? `任务编号 ${task.taskNo}` : ''">
    <template #extra>
      <NButton size="small" @click="goBack">返回列表</NButton>
    </template>

    <NSpin :show="loading">
      <div class="crm-task-detail">
        <!-- 标题 + 状态 + 动作区 -->
        <div class="crm-task-detail__head">
          <div class="crm-task-detail__title">
            <span class="crm-task-detail__name">普通任务详情</span>
            <CrmStatusTag :code="status" :label="crmLabel(CRM_TASK_STATUS_LABEL, status)" />
          </div>
          <NSpace :size="8" align="center">
            <NButton
              v-if="(isDoing || isTimeout) && hasAuth(TASK_PERMS.edit.code)"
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
            <NButton v-if="isDoing && hasAuth(TASK_PERMS.edit.code)" size="small" @click="openFinish('unfinished')">
              未能完成
            </NButton>
            <NButton v-if="!isFinal && hasAuth(TASK_PERMS.edit.code)" size="small" @click="handleCancel">
              取消任务
            </NButton>
            <NButton v-if="!isFinal && hasAuth(TASK_PERMS.edit.code)" size="small" @click="formShow = true">
              编辑任务
            </NButton>
            <NButton v-if="hasAuth(TASK_PERMS.remove.code)" size="small" type="error" @click="handleRemove">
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
          <NAlert type="info" :bordered="false" size="small" class="crm-task-detail__tip">
            后端目前没有任务流水表，动态区只还原「未开始 / 已完成」两类痕迹；「处理中 / 未能完成 /
            取消」的流水待后端补表后展示（BP 包）。
          </NAlert>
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
