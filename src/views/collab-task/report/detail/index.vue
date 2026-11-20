<script setup lang="ts">
/**
 * 任务详情页（§6.6.4 / §6.6.5⑥ 标签页式布局 + 固定快捷操作栏）
 *
 * 20261107-chenweihua：任务详情唯一实现。原先列表/看板打开的 TaskDetailDrawer 与此页
 * 各维护一套详情，功能不一致（抽屉有状态流转/转派/实际投入/汇报，页面只有只读信息），
 * 现已合并到本页，列表与看板的「打开详情」统一在新浏览器窗口打开本页。
 *
 * 页头：快捷操作栏（进度、提交验收）+ 状态标签悬停下拉直改（自动保存）+ 基础信息 + 实际投入；
 * 标签页：汇报 / 检查事项 / 子任务 / 工时成本 / 评论协作 / 操作日志 / 关联关系。
 *
 * 依赖：@/service/api/collab-task、@/views/collab-task/components/*
 * 被依赖：src/router/routes/index.ts（path: /collab-task/report/detail/:id）
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import {
  NButton,
  NCard,
  NDatePicker,
  NDescriptions,
  NDescriptionsItem,
  NDivider,
  NDropdown,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NInputNumber,
  NModal,
  NSelect,
  NSlider,
  NSpace,
  NSpin,
  NTabPane,
  NTabs,
  NTag,
  NText,
  useMessage
} from 'naive-ui';
import {
  addComment,
  approveWorklog,
  fetchComments,
  fetchCosts,
  fetchNextStatuses,
  fetchRelations,
  fetchSubTasks,
  fetchTaskDetail,
  fetchTaskLogs,
  fetchWorklogs,
  likeComment,
  rejectWorklog,
  submitAcceptance,
  updateTask,
  updateTaskProgress,
  updateTaskStatus
} from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import { useAuth } from '@/hooks/business/auth';
import { getLocale } from '@/utils/format';
import { TASK_PERMS } from '@/views/collab-task/perms';
import type {
  AcceptMethod,
  CostItem,
  Task,
  TaskComment,
  TaskInput,
  TaskLog,
  TaskRelation,
  Worklog
} from '@/types/api/collab-task';
import { ACCEPT_METHOD_LABEL, TASK_STATUS_LABEL } from '@/types/api/collab-task';
import { usePerms } from '@/views/collab-task/composables/usePerms';
import CommentList from '@/views/collab-task/components/CommentList.vue';
import TaskBasicInfo from '@/views/collab-task/components/TaskBasicInfo.vue';
import TaskChecklistPanel from '@/views/collab-task/components/TaskChecklistPanel.vue';
import TaskPriorityTag from '@/views/collab-task/components/TaskPriorityTag.vue';
import TaskReportPanel from '@/views/collab-task/components/TaskReportPanel.vue';
import TaskStatusTag from '@/views/collab-task/components/TaskStatusTag.vue';
import TaskSubtaskPanel from '@/views/collab-task/components/TaskSubtaskPanel.vue';
import ReportTaskDetail from '@/views/collab-task/components/ReportTaskDetail.vue';

defineOptions({ name: 'CollabTaskReportDetail' });

const route = useRoute();
const store = useCollabTaskStore();
const message = useMessage();
/** 快捷操作按操作位权限显隐 */
const { can } = usePerms();
const { hasAuth } = useAuth();
const canApproveWorklog = computed(() => hasAuth(TASK_PERMS.worklogApprove.code));

const taskId = computed(() => (route.params.id as string) || '');

const task = ref<Task | null>(null);
/**
 * 报告提交类任务（如「月度报告提交」）走整页报告布局 ReportTaskDetail，
 * 其余任务保持原通用详情不动。识别口径：类型文案 / category / 报告自定义字段三者命中其一。
 */
const isReportTask = computed(() => {
  const t = task.value;
  if (!t) return false;
  const cf = (t.customFields || {}) as Record<string, unknown>;
  return (
    t.category === 'REPORT' ||
    /月度报告|报告提交|报告任务/.test(t.type || '') ||
    Boolean(cf.reportPeriod || cf.templateUrl)
  );
});
/** 加载态与错误态分离：慢网下不能先闪「任务不存在」，失败要能重试 */
const loading = ref(true);
const loadError = ref('');
const logs = ref<TaskLog[]>([]);
const subtasks = ref<Task[]>([]);
/** 父任务：parentId 存在时拉取，父子任务面板「有才显示」 */
const parentTask = ref<Task | null>(null);
const worklogs = ref<Worklog[]>([]);
const costs = ref<CostItem[]>([]);
const relations = ref<TaskRelation[]>([]);
const comments = ref<TaskComment[]>([]);
/** 当前标签页：基础信息在页头，默认停在「子任务」 */
const activeTab = ref('sub');

/** 快捷操作状态 */
const quickProgress = ref(0);
/** 基础信息下方可编辑的实际投入（仅 task:update 可见） */
const actualForm = ref<{ actualStart?: string; actualEnd?: string; actualHours?: number }>({});
const showAccept = ref(false);
const acceptForm = ref({
  method: 'SINGLE' as AcceptMethod,
  result: 'PASS' as 'PASS' | 'REJECT',
  rejectReason: '',
  scores: { quality: 90, timeliness: 90, cost: 90 },
  items: [{ name: '功能完整性', passed: true }]
});

/** 状态标签下拉的全量选项（key 即状态枚举，NDropdown @select 直接回传） */
const statusOptions = Object.entries(TASK_STATUS_LABEL).map(([v, l]) => ({ label: l, key: v }));

/** 前端状态串 → 后端状态码（与后端 OaTaskStatus 九态一一对应，同编辑抽屉口径） */
const STATUS_CODE: Record<string, number> = {
  DRAFT: 1,
  TODO: 2,
  DOING: 3,
  SUBMITTED: 4,
  AUDITING: 5,
  DONE: 6,
  PAUSED: 7,
  CANCELLED: 8,
  VOID: 9
};

/** 当前状态的合法目标态码表：null=尚未取到（回退全量选项，后端状态机兜底）；[]=终态，无可流转目标 */
const nextStatusCodes = ref<number[] | null>(null);

/**
 * 状态菜单只列「合法目标态」：后端状态机禁止跳跃流转（如 待开始 只能→进行中/已取消/已结束），
 * 全量列出会让用户选到被拒绝的选项（表现为"选择不生效"）。与编辑抽屉共用 next 接口，
 * 无项目工作流配置时后端自动回退默认状态机。
 */
const nextStatusOptions = computed(() => {
  if (nextStatusCodes.value === null) return statusOptions;
  const allowed = new Set(nextStatusCodes.value.map(String));
  return statusOptions.filter(o => allowed.has(String(STATUS_CODE[String(o.key)])));
});

/** 拉取任务本体与各标签页数据；任务本体失败时其余接口不再请求 */
async function load() {
  if (!taskId.value) return;
  loading.value = true;
  loadError.value = '';
  try {
    const res = await fetchTaskDetail(taskId.value);
    const data = res.data;
    // 后端数值字段（progress/priority/actualHours）经序列化后是字符串，
    // Naive UI 的 Slider/Progress/Tag/InputNumber 要求 number，统一在此收敛
    data.progress = Number(data.progress) || 0;
    data.priority = Number(data.priority) as Task['priority'];
    data.actualHours = Number(data.actualHours) || 0;
    task.value = data;
    quickProgress.value = data.progress;
    actualForm.value = {
      actualStart: data.actualStart,
      actualEnd: data.actualEnd,
      actualHours: data.actualHours
    };
    if (task.value) store.visit(task.value);

    // 状态菜单的合法目标态随任务本体一起刷新（状态变更后 load 会重取）
    const statusCode = STATUS_CODE[data.status];
    const [logRes, subRes, worklogRes, costRes, relationRes, commentRes, parentRes, nextRes] = await Promise.all([
      fetchTaskLogs(taskId.value),
      fetchSubTasks(taskId.value),
      fetchWorklogs(taskId.value),
      fetchCosts(taskId.value),
      fetchRelations(taskId.value),
      fetchComments(taskId.value),
      // 父任务单独失败不拖垮整页（catch 收敛为 null，面板不显示父任务行）
      data.parentId ? fetchTaskDetail(data.parentId).catch(() => null) : Promise.resolve(null),
      // 目标态接口失败同样不拖垮整页：收敛为 null 后菜单回退全量，非法流转仍由后端拒绝
      statusCode === undefined ? Promise.resolve(null) : fetchNextStatuses(data.projectId, statusCode).catch(() => null)
    ]);
    nextStatusCodes.value = nextRes ? nextRes.data : null;
    parentTask.value = parentRes ? parentRes.data : null;
    logs.value = logRes.data;
    // 子任务一次取回，子任务面板与检查事项面板（关联子任务必选）共用
    subtasks.value = subRes.data;
    worklogs.value = worklogRes.data;
    costs.value = costRes.data;
    relations.value = relationRes.data;
    comments.value = commentRes.data;
  } catch (e) {
    task.value = null;
    parentTask.value = null;
    loadError.value = e instanceof Error ? e.message : '任务加载失败，请稍后重试';
  } finally {
    loading.value = false;
  }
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
  await updateTaskProgress(taskId.value, quickProgress.value, '详情页快捷更新');
  message.success('进度已更新');
  load();
}

/** 日志后台刷新的请求序号：连续切换状态时丢弃过期响应，避免旧日志覆盖新日志 */
let logRefreshSeq = 0;

/**
 * 20261120：状态标签点击下拉选中即自动保存（替代原快捷栏「状态 select + 流转按钮 + 原因输入」）。
 * 后端 reason 为可选参数（空时日志记「状态变更」），此处传固定说明留痕；
 * 非法流转由服务端状态机裁决，失败经全局拦截器报错，标签保持原状态。
 *
 * 时效性：保存成功后立即把新状态写回本地 task（标签即时变色），不再走整页 load()
 * （任务本体 + 8 个标签页接口 + 全屏 spin，标签要等全部回来才更新，体感慢）；
 * 仅后台静默刷新「新状态的合法目标态」与「操作日志」两份轻量数据。
 */
async function onStatusSelect(key: string | number) {
  const status = String(key) as Task['status'];
  if (!task.value || status === task.value.status) return;
  await updateTaskStatus(taskId.value, status, '详情页状态标签快捷变更');
  // 本地立即写回：状态标签/相关展示即时刷新；失败时上面已抛错，不会执行到这里
  task.value.status = status;
  message.success('状态已更新');

  // 菜单先置空（暂时禁用），等新状态的合法目标态取回再启用，避免旧选项造成非法流转
  nextStatusCodes.value = [];
  const code = STATUS_CODE[status];
  if (code !== undefined) {
    fetchNextStatuses(task.value.projectId, code)
      .then(res => {
        // 过期响应丢弃：期间又切了状态时，以最新状态的目标态为准
        if (task.value?.status === status) nextStatusCodes.value = res.data;
      })
      .catch(() => {
        if (task.value?.status === status) nextStatusCodes.value = null;
      });
  }

  // 状态变更会新增一条操作日志，后台补刷动态列表；失败静默，不影响已生效的状态
  logRefreshSeq += 1;
  const seq = logRefreshSeq;
  fetchTaskLogs(taskId.value)
    .then(res => {
      if (seq === logRefreshSeq) logs.value = res.data;
    })
    .catch(() => undefined);
}

/**
 * 实际投入自动保存（20261120 去掉手动保存按钮）：输入变化后延时 1 秒提交，仅传变更项。
 * 保存后只把变更写回 task 本地，不走 load()：整页重载会重置表单、打断连续输入。
 * load() 重置 actualForm 同样触发 watch，但此时与 task 现值一致，比对后跳过，不会误保存。
 */
let actualSaveTimer: ReturnType<typeof setTimeout> | undefined;
watch(
  actualForm,
  () => {
    clearTimeout(actualSaveTimer);
    actualSaveTimer = setTimeout(saveActual, 1000);
  },
  { deep: true }
);

async function saveActual() {
  const t = task.value;
  if (!t) return;
  const f = actualForm.value;
  // 与 task 现值逐项比对，无变化不发请求，避免覆盖无关字段
  const patch: TaskInput = {};
  if (f.actualStart !== t.actualStart) patch.actualStart = f.actualStart;
  if (f.actualEnd !== t.actualEnd) patch.actualEnd = f.actualEnd;
  if (f.actualHours !== t.actualHours) patch.actualHours = f.actualHours;
  if (!Object.keys(patch).length) return;
  await updateTask(taskId.value, patch);
  Object.assign(t, patch);
  message.success('实际信息已自动保存');
}

/** 子任务面板内变更（增删改）后刷新详情 */
function onPanelChanged() {
  load();
}

/** 父/子任务点标题：新浏览器标签页打开详情（与列表页同口径，不覆盖当前页） */
function openSubtask(id: string) {
  window.open(`${window.location.origin}/collab-task/report/detail/${id}`, '_blank');
}

async function submitAccept() {
  const { quality, timeliness, cost } = acceptForm.value.scores;
  await submitAcceptance(taskId.value, {
    method: acceptForm.value.method,
    result: acceptForm.value.result,
    rejectReason: acceptForm.value.result === 'REJECT' ? acceptForm.value.rejectReason : undefined,
    items: acceptForm.value.items,
    // 总分由三项均值得出，随请求体一起提交
    scores: { quality, timeliness, cost, total: Math.round((quality + timeliness + cost) / 3) }
  });
  message.success(acceptForm.value.result === 'PASS' ? '验收通过' : '已驳回');
  showAccept.value = false;
  load();
}

async function onAddComment(payload: { content: string; parentId?: string; scope: TaskComment['scope'] }) {
  if (!task.value) return;
  await addComment(task.value.id, payload.content, payload);
  comments.value = (await fetchComments(task.value.id)).data;
  store.bump();
}

/** 评论点赞：此前详情页只绑了 @add，@like 事件悬空（点了没反应） */
async function onLikeComment(id: string) {
  if (!task.value) return;
  await likeComment(id);
  comments.value = (await fetchComments(task.value.id)).data;
}

/** 工时审批（P1-07）：通过直接落库，驳回需填原因 */
const showRejectWorklog = ref(false);
const rejectWorklogId = ref('');
const worklogRejectReason = ref('');

async function onApproveWorklog(id: string) {
  await approveWorklog(id);
  worklogs.value = (await fetchWorklogs(taskId.value)).data;
}

function openRejectWorklog(id: string) {
  rejectWorklogId.value = id;
  worklogRejectReason.value = '';
  showRejectWorklog.value = true;
}

async function confirmRejectWorklog() {
  if (!worklogRejectReason.value.trim()) {
    message.warning('驳回需填写原因');
    return;
  }
  await rejectWorklog(rejectWorklogId.value, worklogRejectReason.value.trim());
  showRejectWorklog.value = false;
  worklogs.value = (await fetchWorklogs(taskId.value)).data;
}
</script>

<template>
  <div v-if="loading" style="display: flex; justify-content: center; margin-top: 80px">
    <NSpin size="large" />
  </div>
  <div v-else-if="loadError" style="margin-top: 80px">
    <NEmpty :description="loadError">
      <template #extra>
        <NButton size="small" type="primary" secondary @click="load">重试</NButton>
      </template>
    </NEmpty>
  </div>
  <!-- 报告提交类任务：整页报告布局（页头/概览/双栏信息/提交与审批） -->
  <ReportTaskDetail v-else-if="task && isReportTask" :task="task" @changed="load" />
  <div v-else-if="task" style="display: flex; flex-direction: column; gap: 12px">
    <!-- 固定快捷操作栏：紧凑内边距，标题与操作同一行，高度贴合内容，不留多余空白 -->
    <!--
 flex:0 0 auto：全局 .page-host 规则(B)会把页级卡片 flex:1 撑满剩余高度，
         本卡后面紧跟的不是 .n-card，豁免规则(C)不命中，须显式按内容收缩，
         否则操作行下方被撑出大片空白 
-->
    <NCard size="small" style="flex: 0 0 auto" content-style="padding: 8px 12px">
      <!-- 20261120：标题信息居左、快捷操作居右，同一行展示（窄屏自动换行） -->
      <NSpace align="center" justify="space-between" wrap>
        <NSpace align="center" wrap>
          <span style="font-weight: 600">{{ task.code }}</span>
          <!--
            20261120：状态标签点击出下拉（hover 触发不符合"点击选择"直觉），只列合法目标态，
            选中即自动保存；无 task:update 权限或终态无可选目标时下拉禁用，仅展示
          -->
          <NDropdown
            trigger="click"
            :options="nextStatusOptions"
            :disabled="!can('task:update') || !nextStatusOptions.length"
            @select="onStatusSelect"
          >
            <span style="display: inline-flex; cursor: pointer" title="点击切换状态">
              <TaskStatusTag :status="task.status" />
            </span>
          </NDropdown>
          <TaskPriorityTag :priority="task.priority" />
          <NText depth="3">{{ task.title }}</NText>
        </NSpace>
        <NSpace align="center" wrap>
          <template v-if="can('task:update')">
            <span style="font-size: 13px">进度</span>
            <NSlider v-model:value="quickProgress" :min="0" :max="100" style="width: 140px" />
            <NButton size="small" type="primary" secondary @click="saveProgress">保存</NButton>
          </template>
          <!-- 20261120：状态 select/流转/转派/操作原因/确认已删除，状态改为页头标签悬停下拉直改 -->
          <NButton v-if="can('task:accept')" size="small" type="success" secondary @click="showAccept = true">
            提交验收
          </NButton>
        </NSpace>
      </NSpace>
    </NCard>

    <!-- 基础信息：直接展示在顶部快捷操作栏下方 -->
    <TaskBasicInfo :task="task" />

    <!-- 实际投入：可编辑（task:update），输入后延时 1 秒自动保存；更新时间只读，由后端自动维护 -->
    <!-- 白色卡片承载，与快捷操作栏/基础信息表视觉统一 -->
    <!-- flex:0 0 auto：同快捷操作栏，豁免全局页级卡片 flex:1 撑满，按内容收缩 -->
    <NCard v-if="can('task:update')" size="small" style="flex: 0 0 auto" content-style="padding: 8px 12px">
      <NDivider style="margin: 0 0 8px">实际投入</NDivider>
      <!-- 一行三列，标题在左、输入在右（label-width 固定 90px，保证三列输入框起点对齐） -->
      <NGrid :cols="3" :x-gap="16" responsive="screen">
        <NGi>
          <NFormItem label="实际开始" label-placement="left" label-width="90">
            <NDatePicker
              v-model:formatted-value="actualForm.actualStart"
              value-format="yyyy-MM-dd"
              type="date"
              clearable
              style="width: 100%"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="实际结束" label-placement="left" label-width="90">
            <NDatePicker
              v-model:formatted-value="actualForm.actualEnd"
              value-format="yyyy-MM-dd"
              type="date"
              clearable
              style="width: 100%"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="实际工时(h)" label-placement="left" label-width="90">
            <NInputNumber v-model:value="actualForm.actualHours" :min="0" style="width: 100%" />
          </NFormItem>
        </NGi>
      </NGrid>
    </NCard>
    <NText depth="3" style="display: block; font-size: 12px">更新时间：{{ task.updateTime || '-' }}</NText>

    <!--
 20261120：标签页整体包进白底卡片，汇报/检查事项/子任务/工时成本/评论协作/操作日志/关联关系
         各 pane 不再落在灰色页面底上。flex:0 0 auto 豁免全局 .page-host 规则(B)：
         否则本卡被 flex:1 撑满剩余高度，且 overflow:hidden!important 会裁切长内容 
-->
    <NCard size="small" style="flex: 0 0 auto" content-style="padding: 8px 12px">
      <NTabs v-model:value="activeTab" type="line" animated>
        <!-- 汇报（参与人完成情况 + 负责人结项汇报） -->
        <NTabPane name="report" tab="汇报">
          <TaskReportPanel :task-id="taskId" :task="task" @changed="onPanelChanged" />
        </NTabPane>

        <!-- 检查事项（带周期与检查结果记录，必须关联直接子任务） -->
        <NTabPane name="items" tab="检查事项">
          <TaskChecklistPanel :task-id="taskId" :task="task" :sub-tasks="subtasks" />
        </NTabPane>

        <!-- 父子任务：父任务/子任务有才显示，点标题新标签页打开 -->
        <NTabPane name="sub" tab="父子任务">
          <TaskSubtaskPanel
            :task-id="taskId"
            :sub-tasks="subtasks"
            :parent-task="parentTask"
            @changed="onPanelChanged"
            @open="openSubtask"
          />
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
            <NTag size="small" :bordered="false">{{ w.workDate }}</NTag>
            <span>{{ w.userName }}</span>
            <span style="color: var(--text-2, #666)">{{ w.hours }}h</span>
            <NText depth="3" ellipsis style="max-width: 300px">{{ w.note }}</NText>
            <!-- 20261116-chenweihua：size 需数值绑定，字符串 "4" 不符合 SpaceSize 类型 -->
            <NSpace
              v-if="canApproveWorklog && w.status !== 'APPROVED' && w.status !== 'REJECTED'"
              :size="4"
              style="margin-left: auto"
            >
              <NButton size="tiny" type="success" secondary @click="onApproveWorklog(w.id)">通过</NButton>
              <NButton size="tiny" type="error" secondary @click="openRejectWorklog(w.id)">驳回</NButton>
            </NSpace>
            <NTag
              v-else
              size="tiny"
              :bordered="false"
              :type="w.status === 'APPROVED' ? 'success' : w.status === 'REJECTED' ? 'error' : 'warning'"
              style="margin-left: auto"
            >
              {{ w.status === 'APPROVED' ? '已审批' : w.status === 'REJECTED' ? '已驳回' : '待审批' }}
            </NTag>
          </div>
        </NTabPane>

        <!-- 评论协作 -->
        <NTabPane name="comment" tab="评论协作">
          <CommentList :comments="comments" @add="onAddComment" @like="onLikeComment" />
        </NTabPane>

        <!-- 操作日志 -->
        <NTabPane name="logs" tab="操作日志">
          <div
            v-for="l in logs"
            :key="l.id"
            style="
              display: flex;
              gap: 8px;
              padding: 6px 0;
              font-size: 13px;
              border-bottom: 1px dashed var(--line-color, #f0f0f0);
            "
          >
            <NTag size="small" :bordered="false">{{ l.action }}</NTag>
            <span style="color: var(--text-2, #666)">{{ l.operatorName }} {{ l.createTime }}</span>
            <span v-if="l.before || l.after" style="color: var(--text-3, #999); margin-left: auto">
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
              border-bottom: 1px dashed var(--line-color, #f0f0f0);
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
    </NCard>

    <!-- 工时驳回原因（P1-07） -->
    <NModal
      :show="showRejectWorklog"
      preset="card"
      title="驳回工时"
      style="width: 420px"
      @update:show="(v: boolean) => (showRejectWorklog = v)"
    >
      <NInput
        :value="worklogRejectReason"
        type="textarea"
        :rows="3"
        placeholder="请填写驳回原因（必填）"
        @update:value="(v: string) => (worklogRejectReason = v)"
      />
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showRejectWorklog = false">取消</NButton>
          <NButton type="error" @click="confirmRejectWorklog">确认驳回</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 验收弹窗（§6.2.5） -->
    <NModal v-model:show="showAccept" preset="card" title="提交验收" style="width: 520px">
      <NForm label-placement="left" label-width="90">
        <NFormItem label="验收方式">
          <NSelect
            v-model:value="acceptForm.method"
            :options="Object.entries(ACCEPT_METHOD_LABEL).map(([v, l]) => ({ label: l, value: v }))"
          />
        </NFormItem>
        <NFormItem label="验收结果">
          <NSelect
            v-model:value="acceptForm.result"
            :options="[
              { label: '通过', value: 'PASS' },
              { label: '驳回', value: 'REJECT' }
            ]"
          />
        </NFormItem>
        <NFormItem v-if="acceptForm.result === 'REJECT'" label="驳回原因" required>
          <NInput v-model:value="acceptForm.rejectReason" type="textarea" :rows="2" placeholder="驳回需填写原因" />
        </NFormItem>
        <NFormItem label="质量评分">
          <NInputNumber v-model:value="acceptForm.scores.quality" :min="0" :max="100" />
        </NFormItem>
        <NFormItem label="时效评分">
          <NInputNumber v-model:value="acceptForm.scores.timeliness" :min="0" :max="100" />
        </NFormItem>
        <NFormItem label="成本评分">
          <NInputNumber v-model:value="acceptForm.scores.cost" :min="0" :max="100" />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showAccept = false">取消</NButton>
          <NButton type="primary" @click="submitAccept">确认提交</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
  <NEmpty v-else description="任务不存在或已删除" style="margin-top: 80px" />
</template>
