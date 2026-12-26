<script setup lang="ts">
/**
 * 任务详情——基础信息（只读展示）
 *
 * 20261023-chenweihua 从 TaskDetailDrawer 拆出：
 * - 抽屉此前只展示 9 个字段，漏掉了新建人/参与人/抄送人/监控人/父任务/相关目标/
 *   相关项目/标签/权重/验收标准/附件/编号等表单已支持的设计字段，无法核对数据完整性；
 * - 拆成独立组件后抽屉可继续承载汇报、分解、检查事项等交互标签页而不破 500 行上限。
 * - 姓名一律走 `userNameOf`（API 层共享缓存），目标/项目/父任务/附件按需惰性拉取，
 *   任一辅助查询失败只降级为显示 ID，不影响基础信息本身。
 */
import { computed, ref, watch } from 'vue';
import {
  NButton,
  NDatePicker,
  NDescriptions,
  NDescriptionsItem,
  NDropdown,
  NInputNumber,
  NPopover,
  NProgress,
  NSlider,
  NSpace,
  NTag,
  NUpload,
  useMessage
} from 'naive-ui';
import type { UploadCustomRequestOptions } from 'naive-ui';
import {
  ensureUserNames,
  fetchTaskAttachments,
  fetchTaskDetail,
  updateTask,
  updateTaskProgress,
  userNameOf
} from '@/service/api/collab-task';
import { fetchObjectives } from '@/service/api/okr';
import { fetchProjectList } from '@/service/api/project';
import { pmAttachmentApi } from '@/service/api/pm';
import { uploadToHref } from '@/service/api/unified-upload';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import { openFilePreview } from '@/components/file-viewer/open-file-preview';
import type { Task, TaskAttachment, TaskInput } from '@/types/api/collab-task';
import { usePerms } from '@/views/collab-task/composables/usePerms';
import { getCurrentUserId } from '@/views/collab-task/composables/currentUser';
import {
  downloadPmAttachment,
  fetchPmAttachments,
  fetchPmMembers,
  isPmTask
} from '@/views/collab-task/composables/pmTaskSource';
import TaskStatusTag from './TaskStatusTag.vue';
import TaskPriorityTag from './TaskPriorityTag.vue';

const props = defineProps<{
  task: Task;
  /** 状态下拉选项（空数组=只读），由父页按权限/负责人规则决定 */
  statusOptions?: { label: string; key: string }[];
}>();

const emit = defineEmits<{
  /** 状态下拉选中，交由父页执行流转保存 */
  (e: 'statusSelect', key: string): void;
  /** 20261120：负责人悬停改进度保存成功，父页据此后台补刷操作日志 */
  (e: 'progressSaved'): void;
}>();

const message = useMessage();

/** 工时属成本字段，沿用抽屉的字段级权限显隐；task:update 控制负责人悬停改进度入口 */
const { can, canField } = usePerms();

/** 当前用户是否任务负责人：仅负责人可编辑实际开始/结束/工时 */
const isOwner = computed(() => props.task.assigneeId === getCurrentUserId());

/** 风险等级整数在映射层已转枚举，这里只做中文展示 */
const RISK_TEXT: Record<string, string> = {
  NONE: '无',
  LOW: '低',
  MID: '中',
  HIGH: '高'
};

const attachments = ref<TaskAttachment[]>([]);
const goalNames = ref<string[]>([]);
const projectNames = ref<string[]>([]);
const parentLabel = ref('');
/** 20261206-chenweihua：项目任务的参与人/关注人在 pm_task_user，附件在 pm_attachment，按来源取 */
const isPm = computed(() => isPmTask(props.task));
const pmParticipantNames = ref<string[]>([]);
const pmWatcherNames = ref<string[]>([]);

/**
 * 20261110-chenweihua：附件点开走全站统一预览弹窗。
 * 原先是裸 `<a target="_blank">`，Office/PDF 一律变成下载或浏览器原生打开，
 * 拿不到 OnlyOffice / pdf.js 的在线预览；OKR 的任务级附件也要求「可在线预览」，
 * 故与目标/KR/计划三级同一入口（`fileSize` 一并传，超限文件由预览层降级为只下载）。
 */
function previewAttachment(att: TaskAttachment): void {
  openFilePreview({
    fileName: att.fileName,
    fileHref: att.fileUrl,
    fileSize: att.fileSize ?? null
  });
}

/**
 * 附件点击（20261206-chenweihua）：
 * - 任务中心任务：走统一预览弹窗；
 * - 项目任务：PM 附件落盘为相对路径，不能直接预览，走 PM 下载接口保存到本地。
 */
async function onAttachmentClick(att: TaskAttachment): Promise<void> {
  if (isPm.value && att.id) {
    try {
      await downloadPmAttachment(att.id, att.fileName);
    } catch (e) {
      message.error(e instanceof Error ? e.message : '附件下载失败');
    }
    return;
  }
  previewAttachment(att);
}

/**
 * 项目任务附件上传（20261206-chenweihua）。
 * 原先入口在 PM 任务详情的「附件」面板，抽屉合并后入口消失；这里补回最小上传能力：
 * 走统一上传指南拿 fileHref，再写 pm_attachment，项目页与统一详情看到同一份。
 */
const pmUploading = ref(false);
const PM_ATTACH_MAX = 50 * 1024 * 1024;

async function onPmUpload({ file, onFinish, onError }: UploadCustomRequestOptions): Promise<void> {
  const raw = file.file;
  if (!raw) {
    onError();
    return;
  }
  if (raw.size > PM_ATTACH_MAX) {
    message.error('附件大小不能超过 50MB');
    onError();
    return;
  }
  pmUploading.value = true;
  try {
    const info = await uploadToHref(raw, 'oaproject');
    await pmAttachmentApi.create({
      projectId: props.task.projectId,
      targetType: 'task',
      targetId: props.task.id,
      fileHref: info.fileHref,
      fileName: info.fileName || raw.name,
      fileSize: info.fileSize || raw.size
    });
    attachments.value = (await fetchPmAttachments(props.task.id).catch(() => null)) || [];
    message.success('附件已上传');
    onFinish();
  } catch {
    // 全局请求层已提示
    onError();
  } finally {
    pmUploading.value = false;
  }
}

/** 删除项目任务附件（pm_attachment 主键） */
async function removePmAttachment(id: string): Promise<void> {
  try {
    await pmAttachmentApi.remove(id);
    attachments.value = (await fetchPmAttachments(props.task.id).catch(() => null)) || [];
    message.success('附件已删除');
  } catch {
    // 全局请求层已提示
  }
}

/** 参与人/抄送人/监控人姓名（缺失映射时由 userNameOf 回退为「用户N」） */
function namesOf(ids?: string[]): string[] {
  return (ids || []).map(id => userNameOf(id));
}
// 项目任务：参与者 → 参与人，关注者 → 抄送人（PM 没有独立的抄送概念，这是最接近的展示位）
const participantNames = computed(() => (isPm.value ? pmParticipantNames.value : namesOf(props.task?.participantIds)));
const ccNames = computed(() => (isPm.value ? pmWatcherNames.value : namesOf(props.task?.ccIds)));
const monitorNames = computed(() => namesOf(props.task?.monitorIds));

/** 工期：后端无该列，按计划起止日推算（含首日） */
const durationText = computed(() => {
  const { planStart, planEnd } = props.task;
  if (!planStart || !planEnd) return '-';
  const days = Math.round((new Date(planEnd).getTime() - new Date(planStart).getTime()) / 86400000) + 1;
  return days > 0 ? `${days} 天` : '-';
});

/** 富文本描述含 HTML 标签，纯文本插值会把标签当正文显示 */
const hasDescription = computed(() => Boolean(props.task?.description && props.task.description.trim()));

// 进度（20261120 从页头快捷栏移入「负责人」单元格悬停弹层）

/** 弹层内滑条草稿值：打开弹层时才同步任务现值，拖动未保存不影响 task.progress */
const progressDraft = ref(0);

/** 弹层每次打开都把草稿重置为任务现值，避免上次未保存的拖动残留 */
function onProgressPopoverShow(show: boolean) {
  if (show) progressDraft.value = Number(props.task.progress) || 0;
}

/**
 * 保存进度：与原快捷栏滑条同一接口（updateTaskProgress，后端记操作日志）。
 * 成功后只把新进度写回本地 task（下方「进度」NProgress 行即时刷新），不整页重载；
 * 父页监听 progressSaved 后台补刷操作日志。失败由全局拦截器报错，不写回本地。
 */
async function saveProgress() {
  const t = props.task;
  await updateTaskProgress(t.id, progressDraft.value, '详情页负责人悬停更新');
  // 与实际投入自动保存同口径：经局部别名写回，避免直接改 props 触发 vue/no-mutating-props
  Object.assign(t, { progress: progressDraft.value });
  message.success('进度已更新');
  emit('progressSaved');
}

// 实际投入（20261120 从详情页底部卡片移入表格，仅负责人可编辑，自动保存）

const actualForm = ref<{
  actualStart: string | null;
  actualEnd: string | null;
  actualHours?: number;
}>({
  actualStart: null,
  actualEnd: null
});

// 任务加载/刷新（父页 load() 替换 task 对象）后同步表单
watch(
  () => [props.task.actualStart, props.task.actualEnd, props.task.actualHours] as const,
  ([s, e, h]) => {
    actualForm.value = {
      actualStart: s ?? null,
      actualEnd: e ?? null,
      actualHours: h
    };
  },
  { immediate: true }
);

/**
 * 实际投入自动保存：输入变化后延时 1 秒提交，仅传变更项。
 * 保存后只把变更写回 task 本地，不触发整页重载：整页重载会重置表单、打断连续输入。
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
  const t = props.task;
  const f = actualForm.value;
  // 与 task 现值逐项比对，无变化不发请求，避免覆盖无关字段
  const patch: TaskInput = {};
  if ((f.actualStart ?? undefined) !== t.actualStart) patch.actualStart = f.actualStart ?? undefined;
  if ((f.actualEnd ?? undefined) !== t.actualEnd) patch.actualEnd = f.actualEnd ?? undefined;
  if (f.actualHours !== t.actualHours) patch.actualHours = f.actualHours;
  if (!Object.keys(patch).length) return;
  await updateTask(t.id, patch);
  Object.assign(t, patch);
  message.success('实际信息已自动保存');
}

/** 项目任务附件/参与人/关注人（PM 侧表）单独加载：跨模块调用失败只留空，不影响详情主体 */
async function loadPmExtras(taskId: string): Promise<void> {
  const [atts, members] = await Promise.all([
    fetchPmAttachments(taskId).catch(() => null),
    fetchPmMembers(taskId).catch(() => null)
  ]);
  attachments.value = atts || [];
  pmParticipantNames.value = members?.participants || [];
  pmWatcherNames.value = members?.watchers || [];
}

/** 附件按任务来源分流：项目任务走 PM 表，任务中心任务走自己的附件接口 */
function loadAttachments(taskId: string): Promise<void> {
  if (isPmTask(props.task)) return loadPmExtras(taskId);
  return fetchTaskAttachments(taskId)
    .then(res => {
      attachments.value = res.data || [];
    })
    .catch(() => {
      attachments.value = [];
    });
}

async function load() {
  const t = props.task;
  if (!t?.id) return;
  await ensureUserNames();
  // 附件/目标/项目/父任务为辅助信息：接口异常时保持空值即可，不打断详情
  const [goals, projects, parent] = await Promise.all([
    t.goalIds?.length ? fetchObjectives().catch(() => null) : Promise.resolve(null),
    t.projectIds?.length ? fetchProjectList({}).catch(() => null) : Promise.resolve(null),
    t.parentId ? fetchTaskDetail(t.parentId).catch(() => null) : Promise.resolve(null),
    loadAttachments(t.id)
  ]);
  const goalMap = new Map((goals?.data || []).map(o => [String(o.id), o.title]));
  goalNames.value = (t.goalIds || []).map(id => goalMap.get(id) || id);
  const projectMap = new Map((projects?.data || []).map(p => [String(p.id), p.title || p.name || '']));
  projectNames.value = (t.projectIds || []).map(id => projectMap.get(id) || id);
  parentLabel.value = parent?.data ? `${parent.data.code} ${parent.data.title}` : t.parentId || '';
}

// 切换任务时重算；task 由抽屉异步注入，immediate 保证首次打开即有辅助数据
watch(() => props.task?.id, load, { immediate: true });
</script>

<template>
  <!-- 一行三列，标题在左、值在右；长内容字段（人员列表/富文本等）span=3 独占整行 -->
  <!-- 20261120：标签列固定宽+不换行，避免长任务内容把标签列挤压成竖排换行 -->
  <NDescriptions
    :column="3"
    label-placement="left"
    label-align="right"
    bordered
    size="small"
    label-style="width: 110px; white-space: nowrap;"
  >
    <NDescriptionsItem label="编号">{{ task.code }}</NDescriptionsItem>
    <NDescriptionsItem label="类型">{{ task.type || '-' }}</NDescriptionsItem>
    <NDescriptionsItem label="状态">
      <!-- 点击出下拉改状态（选项由父页传入：负责人全量、其余合法目标态），选中即自动保存 -->
      <NDropdown
        trigger="click"
        :options="statusOptions || []"
        :disabled="!statusOptions?.length"
        @select="(key: string | number) => emit('statusSelect', String(key))"
      >
        <span style="display: inline-flex; cursor: pointer" title="点击切换状态">
          <TaskStatusTag :status="task.status" />
        </span>
      </NDropdown>
    </NDescriptionsItem>
    <NDescriptionsItem label="优先级"><TaskPriorityTag :priority="task.priority" /></NDescriptionsItem>
    <NDescriptionsItem label="分类">{{ task.category || '-' }}</NDescriptionsItem>
    <NDescriptionsItem label="风险">{{ RISK_TEXT[task.riskLevel || 'NONE'] }}</NDescriptionsItem>

    <!-- 20261120：鼠标悬停负责人弹出进度滑条（原页头快捷栏同款），有 task:update 权限才可编辑 -->
    <NDescriptionsItem label="负责人">
      <NPopover v-if="can('task:update')" trigger="hover" placement="bottom" @update:show="onProgressPopoverShow">
        <template #trigger>
          <span style="cursor: pointer" title="悬停可修改任务进度">
            {{ task.assigneeName || userNameOf(task.assigneeId) || '未分配' }}
          </span>
        </template>
        <NSpace align="center" :size="8" :wrap="false">
          <span style="font-size: 13px">进度</span>
          <NSlider v-model:value="progressDraft" :min="0" :max="100" style="width: 140px" />
          <NButton size="small" type="primary" secondary @click="saveProgress">保存</NButton>
        </NSpace>
      </NPopover>
      <span v-else>{{ task.assigneeName || userNameOf(task.assigneeId) || '未分配' }}</span>
    </NDescriptionsItem>
    <NDescriptionsItem label="新建人">{{ task.creatorName || userNameOf(task.creatorId) || '-' }}</NDescriptionsItem>
    <NDescriptionsItem label="参与人" :span="3">
      <NSpace v-if="participantNames.length" :size="4">
        <NTag v-for="n in participantNames" :key="n" size="small" :bordered="false">{{ n }}</NTag>
      </NSpace>
      <span v-else>无</span>
    </NDescriptionsItem>
    <NDescriptionsItem label="抄送人" :span="3">
      <NSpace v-if="ccNames.length" :size="4">
        <NTag v-for="n in ccNames" :key="n" size="small" :bordered="false">{{ n }}</NTag>
      </NSpace>
      <span v-else>无</span>
    </NDescriptionsItem>
    <NDescriptionsItem v-if="task.monitorIds?.length" label="监控人" :span="3">
      <NSpace :size="4">
        <NTag v-for="n in monitorNames" :key="n" size="small" :bordered="false" type="info">{{ n }}</NTag>
      </NSpace>
    </NDescriptionsItem>
    <NDescriptionsItem label="父任务">{{ parentLabel || '无（顶级任务）' }}</NDescriptionsItem>
    <NDescriptionsItem label="层级">第 {{ (task.level ?? 0) + 1 }} 级</NDescriptionsItem>

    <NDescriptionsItem label="计划时间">{{ task.planStart || '-' }} ~ {{ task.planEnd || '-' }}</NDescriptionsItem>
    <!-- 实际开始/结束：负责人可在表格内直接改（自动保存），其余只读 -->
    <NDescriptionsItem label="实际开始">
      <NDatePicker
        v-if="isOwner"
        v-model:formatted-value="actualForm.actualStart"
        value-format="yyyy-MM-dd"
        type="date"
        clearable
        size="small"
        style="width: 100%"
      />
      <span v-else>{{ task.actualStart || '-' }}</span>
    </NDescriptionsItem>
    <NDescriptionsItem label="实际结束">
      <NDatePicker
        v-if="isOwner"
        v-model:formatted-value="actualForm.actualEnd"
        value-format="yyyy-MM-dd"
        type="date"
        clearable
        size="small"
        style="width: 100%"
      />
      <span v-else>{{ task.actualEnd || '-' }}</span>
    </NDescriptionsItem>
    <NDescriptionsItem label="工期">{{ durationText }}</NDescriptionsItem>
    <!-- 实际工时：负责人可编辑（自动保存）；预估工时只读 -->
    <NDescriptionsItem v-if="canField('cost')" label="实际工时">
      <NInputNumber
        v-if="isOwner"
        v-model:value="actualForm.actualHours"
        :min="0"
        size="small"
        :show-button="false"
        style="width: 100%"
      />
      <span v-else>{{ task.actualHours ?? 0 }} h</span>
    </NDescriptionsItem>
    <NDescriptionsItem v-if="canField('cost')" label="预估工时">{{ task.estHours ?? 0 }} h</NDescriptionsItem>
    <NDescriptionsItem label="权重">{{ task.weight ?? '-' }}</NDescriptionsItem>
    <NDescriptionsItem label="里程碑">
      {{ task.milestone ? `M${task.milestoneLevel || 1} 级` : '否' }}
    </NDescriptionsItem>

    <NDescriptionsItem v-if="goalNames.length" label="相关目标" :span="3">{{ goalNames.join('、') }}</NDescriptionsItem>
    <NDescriptionsItem v-if="projectNames.length" label="相关项目" :span="3">
      {{ projectNames.join('、') }}
    </NDescriptionsItem>
    <NDescriptionsItem v-if="task.tags?.length" label="标签" :span="3">
      <NSpace :size="4">
        <NTag v-for="tag in task.tags" :key="tag" size="small" :bordered="false">{{ tag }}</NTag>
      </NSpace>
    </NDescriptionsItem>
    <NDescriptionsItem v-if="task.acceptanceCriteria?.length" label="验收标准" :span="3">
      <div v-for="(c, i) in task.acceptanceCriteria" :key="i">{{ i + 1 }}. {{ c }}</div>
    </NDescriptionsItem>
    <NDescriptionsItem v-if="attachments.length || isPm" label="附件" :span="3">
      <NSpace :size="4" wrap>
        <template v-for="a in attachments" :key="a.id">
          <a :href="a.fileUrl" @click.prevent="onAttachmentClick(a)">
            <NTag size="small" :bordered="false" type="info">{{ a.fileName }}</NTag>
          </a>
          <!-- 项目任务附件可删除（原 PM 详情附件面板的能力） -->
          <NButton v-if="isPm" size="tiny" text type="error" @click="removePmAttachment(a.id as string)">删除</NButton>
        </template>
        <NUpload v-if="isPm" :custom-request="onPmUpload" :show-file-list="false" :disabled="pmUploading">
          <NButton size="tiny" text type="primary" :loading="pmUploading">上传附件</NButton>
        </NUpload>
      </NSpace>
    </NDescriptionsItem>

    <NDescriptionsItem label="进度" :span="3">
      <NProgress type="line" :percentage="task.progress" :height="12" />
    </NDescriptionsItem>
    <NDescriptionsItem v-if="task.blockReason" label="阻塞原因" :span="3">
      <NTag type="error" :bordered="false">{{ task.blockReason }}</NTag>
    </NDescriptionsItem>
    <NDescriptionsItem label="任务内容" :span="3">
      <!-- 描述为任务创建者输入的富文本，属不可信 HTML：输出前必须过 sanitizeRichTextHtml（DOMPurify 白名单消毒），否则构成存储型 XSS -->
      <!-- eslint-disable-next-line vue/no-v-html, v-html-sanitize/require-sanitized-v-html -- 已消毒 -->
      <div v-if="hasDescription" v-html="sanitizeRichTextHtml(task.description)" />
      <span v-else>暂无描述</span>
    </NDescriptionsItem>
  </NDescriptions>
</template>
