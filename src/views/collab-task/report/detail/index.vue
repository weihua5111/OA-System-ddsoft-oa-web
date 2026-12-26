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
  NDescriptions,
  NDescriptionsItem,
  NDivider,
  NDropdown,
  NEmpty,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NModal,
  NSelect,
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
  TaskLog,
  TaskRelation,
  Worklog
} from '@/types/api/collab-task';
import { ACCEPT_METHOD_LABEL, TASK_STATUS_LABEL, TASK_STATUS_NEXT } from '@/types/api/collab-task';
import { usePerms } from '@/views/collab-task/composables/usePerms';
import { getCurrentUserId } from '@/views/collab-task/composables/currentUser';
import {
  addPmComment,
  addPmDependency,
  fetchPmComments,
  fetchPmDependencyOptions,
  fetchPmLogs,
  fetchPmRelations,
  fetchPmWorklogs,
  isPmTask,
  removePmDependency
} from '@/views/collab-task/composables/pmTaskSource';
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
/** 当前用户是否任务负责人：负责人可直接改任意状态（与后端负责人绕过规则一致） */
const isOwner = computed(() => {
  const t = task.value;
  return t !== null && t.assigneeId === getCurrentUserId();
});
/**
 * 20261206-chenweihua：项目任务（source=PM）的评论/附件/工时/依赖/日志仍在 PM 侧表里，
 * 详情统一后必须按来源取数，否则这些标签页对项目任务永远空白（合并去重不能丢功能）。
 * 参与人/附件由 TaskBasicInfo 内部按同一判据取数。
 */
const pmTask = computed(() => isPmTask(task.value));

/**
 * 项目任务依赖维护（20261206-chenweihua）：原先入口在 PM 任务详情抽屉的「依赖」面板，
 * 抽屉合并到本页后入口消失，而依赖是项目甘特/排程（FS/SS/FF/SF + 滞后天数）的输入，
 * 因此在本页「关联关系」标签内补回最小维护能力（添加前置 / 移除）。
 */
const depForm = ref<{ predId: string | null; depType: string; lagDays: number }>({
  predId: null,
  depType: 'FS',
  lagDays: 0
});
const depOptions = ref<{ label: string; value: string }[]>([]);
const depSaving = ref(false);
const depTypeOptions = [
  { label: 'FS 完成-开始', value: 'FS' },
  { label: 'SS 开始-开始', value: 'SS' },
  { label: 'FF 完成-完成', value: 'FF' },
  { label: 'SF 开始-完成', value: 'SF' }
];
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
  // 负责人可直接改任意状态（与后端负责人绕过规则一致）
  if (isOwner.value) return statusOptions.filter(o => o.key !== task.value?.status);
  if (nextStatusCodes.value === null) {
    // 目标态还没取回：先按默认状态机收窄兜底，避免把非法目标态给用户点到
    const fallback = task.value ? TASK_STATUS_NEXT[task.value.status] : [];
    return statusOptions.filter(o => fallback.includes(o.key as Task['status']));
  }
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
    if (task.value) store.visit(task.value);

    // 状态菜单的合法目标态随任务本体一起刷新（状态变更后 load 会重取）
    const statusCode = STATUS_CODE[data.status];
    // 项目任务按来源分流的四份数据：评论/日志/工时/依赖；子任务与父任务同表（parent_id 同列）不分流
    const pm = isPmTask(data);
    const [subRes, parentRes, nextRes, logsData, worklogsData, costsData, relationsData, commentsData] =
      await Promise.all([
        fetchSubTasks(taskId.value),
        // 父任务单独失败不拖垮整页（catch 收敛为 null，面板不显示父任务行）
        data.parentId ? fetchTaskDetail(data.parentId).catch(() => null) : Promise.resolve(null),
        // 目标态接口失败同样不拖垮整页：收敛为 null 后菜单回退全量，非法流转仍由后端拒绝
        statusCode === undefined
          ? Promise.resolve(null)
          : fetchNextStatuses(data.projectId, statusCode).catch(() => null),
        // PM 侧接口是跨模块调用（用户可能没有对应 PM 权限）：失败按空处理，不能拖垮整个详情页
        pm ? fetchPmLogs(data.id).catch(() => [] as TaskLog[]) : fetchTaskLogs(taskId.value).then(r => r.data),
        pm ? fetchPmWorklogs(data.id).catch(() => [] as Worklog[]) : fetchWorklogs(taskId.value).then(r => r.data),
        // 项目任务无成本明细（成本在项目预算页），直接给空数组，避免无谓请求
        pm ? Promise.resolve([] as CostItem[]) : fetchCosts(taskId.value).then(r => r.data),
        pm
          ? fetchPmRelations(data.id).catch(() => [] as TaskRelation[])
          : fetchRelations(taskId.value).then(r => r.data),
        pm ? fetchPmComments(data.id).catch(() => [] as TaskComment[]) : fetchComments(taskId.value).then(r => r.data)
      ]);
    nextStatusCodes.value = nextRes ? nextRes.data : null;
    parentTask.value = parentRes ? parentRes.data : null;
    // 子任务一次取回，子任务面板与检查事项面板（关联子任务必选）共用
    subtasks.value = subRes.data;
    logs.value = logsData;
    worklogs.value = worklogsData;
    costs.value = costsData;
    relations.value = relationsData;
    comments.value = commentsData;
    // 项目任务预热「添加前置」下拉：同项目其它任务；接口失败不影响详情
    if (pm) loadDepOptions();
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

/** 日志后台刷新的请求序号：连续切换状态/改进度时丢弃过期响应，避免旧日志覆盖新日志 */
let logRefreshSeq = 0;

/**
 * 20261120：后台静默补刷操作日志（状态直改、负责人悬停改进度后都会新增一条日志）。
 * 失败静默：日志只是留痕展示，取不到不影响已生效的业务变更。
 */
function refreshLogs() {
  logRefreshSeq += 1;
  const seq = logRefreshSeq;
  const loadLogs = pmTask.value ? fetchPmLogs(taskId.value) : fetchTaskLogs(taskId.value).then(r => r.data);
  loadLogs
    .then(list => {
      if (seq === logRefreshSeq) logs.value = list;
    })
    .catch(() => undefined);
}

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
  refreshLogs();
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
  // 项目任务评论落 pm_comment（项目页与统一详情同一条），普通任务走任务中心评论表
  if (pmTask.value) {
    await addPmComment(task.value.id, task.value.projectId as string, payload.content);
    comments.value = await fetchPmComments(task.value.id);
    return;
  }
  await addComment(task.value.id, payload.content, payload);
  comments.value = (await fetchComments(task.value.id)).data;
  store.bump();
}

/** 评论点赞：此前详情页只绑了 @add，@like 事件悬空（点了没反应） */
async function onLikeComment(id: string) {
  if (!task.value) return;
  // PM 评论没有点赞能力（pm_comment 无点赞列），按钮已隐藏，这里再兜一层防止误调
  if (pmTask.value) return;
  await likeComment(id);
  comments.value = (await fetchComments(task.value.id)).data;
}

/** 项目任务依赖候选：同项目其它任务（PM 接口）；失败静默，下拉为空即可 */
function loadDepOptions() {
  const t = task.value;
  if (!t || !isPmTask(t)) return;
  fetchPmDependencyOptions(t.projectId as string, t.id)
    .then(list => {
      depOptions.value = list;
    })
    .catch(() => undefined);
}

/** 添加前置依赖：当前任务为后继，落 pm_task_dep 后重取列表 */
async function addPmDep() {
  const t = task.value;
  if (!t || !depForm.value.predId) {
    message.warning('请选择前置任务');
    return;
  }
  depSaving.value = true;
  try {
    await addPmDependency({
      projectId: t.projectId as string,
      predId: depForm.value.predId,
      succId: t.id,
      depType: depForm.value.depType,
      lagDays: depForm.value.lagDays || 0
    });
    relations.value = await fetchPmRelations(t.id);
    depForm.value.predId = null;
    depForm.value.lagDays = 0;
    message.success('依赖已添加');
  } catch {
    // 全局请求层已提示
  } finally {
    depSaving.value = false;
  }
}

/** 移除依赖（pm_task_dep 主键） */
async function removePmDep(id: string) {
  const t = task.value;
  if (!t) return;
  try {
    await removePmDependency(id);
    relations.value = await fetchPmRelations(t.id);
    message.success('依赖已移除');
  } catch {
    // 全局请求层已提示
  }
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
          <span style="font-weight: 600">{{ task.title }}</span>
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
          <!-- 20261120：页头编号已删除（基础信息表已有「编号」行，页头不再重复展示） -->
        </NSpace>
        <NSpace align="center" wrap>
          <!-- 20261120：快捷栏「进度」滑条已移入基础信息表「负责人」单元格悬停弹层，此处不再展示 -->
          <!-- 20261120：状态 select/流转/转派/操作原因/确认已删除，状态改为页头标签悬停下拉直改 -->
          <NButton v-if="can('task:accept')" size="small" type="success" secondary @click="showAccept = true">
            提交验收
          </NButton>
        </NSpace>
      </NSpace>
    </NCard>

    <!-- 基础信息：直接展示在顶部快捷操作栏下方；状态下拉与实际投入（仅负责人）在表格内编辑 -->
    <TaskBasicInfo
      :task="task"
      :status-options="can('task:update') ? nextStatusOptions : []"
      @status-select="onStatusSelect"
      @progress-saved="refreshLogs"
    />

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
            :task="task"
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
              v-if="!pmTask && canApproveWorklog && w.status !== 'APPROVED' && w.status !== 'REJECTED'"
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
          <CommentList :comments="comments" :allow-like="!pmTask" @add="onAddComment" @like="onLikeComment" />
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
          <!-- 项目任务依赖维护（20261206-chenweihua）：还原 PM 依赖面板入口，依赖是甘特/排程的输入 -->
          <NSpace v-if="pmTask" :size="6" align="center" style="padding-bottom: 8px">
            <NSelect
              v-model:value="depForm.predId"
              :options="depOptions"
              filterable
              size="small"
              placeholder="选择前置任务"
              style="width: 240px"
            />
            <NSelect v-model:value="depForm.depType" :options="depTypeOptions" size="small" style="width: 130px" />
            <NInputNumber v-model:value="depForm.lagDays" size="small" style="width: 110px" :min="-365" :max="365">
              <template #suffix>天</template>
            </NInputNumber>
            <NButton size="small" type="primary" :loading="depSaving" @click="addPmDep">添加前置</NButton>
          </NSpace>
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
            <!-- 20261206-chenweihua：项目任务依赖在 PM 侧是 FS/SS/FF/SF + 滞后天数，用 targetTitle 承载 -->
            <NTag v-if="r.targetTitle" size="small" :bordered="false" type="warning">{{ r.targetTitle }}</NTag>
            <NText v-if="r.refNo" depth="3" style="margin-left: auto">外部单据：{{ r.refType }} #{{ r.refNo }}</NText>
            <NButton v-if="pmTask" size="tiny" text type="error" style="margin-left: auto" @click="removePmDep(r.id)">
              移除
            </NButton>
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
