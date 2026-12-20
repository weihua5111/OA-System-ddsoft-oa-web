<script setup lang="ts">
/**
 * 任务表单（§6.2.1 任务新建/编辑）—— 20261022-chenweihua 重构
 * - 抽屉改弹框（NModal），一行三列栅格布局；
 * - 【描述】改【任务内容】，用项目现成富文本 RichTextEditor；
 * - 【负责人/参与人/抄送人】改用 design 用户选择器（UserSelector，limit 控制单/多选），
 *   【新建人】只读=当前登录用户；负责人未手选时后端回退为新建人；
 * - 新增【相关目标】（OKR 可见目标多选）/【相关项目】（有权限项目多选）/【附件】；
 * - 【父任务】仅可挑选「自己是负责人/参与人/抄送人」的任务，且排除自身；
 * - 附件：新建时先暂存本地，落库拿到 taskId 后逐个上传；编辑时对已有附件即时增删。
 * - 编辑时关键截止/负责人/优先级变更仍需填写原因（§6.6.5②）。
 */
import { computed, ref, watch } from 'vue';
import {
  NButton,
  NDatePicker,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NInputNumber,
  NModal,
  NSelect,
  NSpace,
  NSwitch,
  NTreeSelect,
  useMessage
} from 'naive-ui';
import type { TreeSelectOption } from 'naive-ui';
import {
  createTask,
  createTaskRelation,
  deleteTaskAttachment,
  deleteTaskRelation,
  fetchFieldDefs,
  fetchNextStatuses,
  fetchRelations,
  fetchTags,
  fetchTaskAttachments,
  fetchTaskSets,
  fetchTaskTags,
  fetchUsers,
  fetchViewTree,
  tagTask,
  updateTask,
  uploadTaskAttachment
} from '@/service/api/collab-task';
import { fetchObjectives, fetchSelectableProjects } from '@/service/api/okr';
import { useAuthStore } from '@/store/modules/auth';
import type {
  GanttNode,
  Priority,
  Task,
  TaskAttachment,
  TaskFieldDef,
  TaskInput,
  TaskStatus
} from '@/types/api/collab-task';
import { PRIORITY_LABEL, TASK_STATUS_LABEL } from '@/types/api/collab-task';
import { openFilePreview } from '@/components/file-viewer/open-file-preview';
import RichTextEditor from '@/components/workflow/RichTextEditor.vue';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import { db } from '@/views/meeting-center/demo/store';

/**
 * presetParentId：从「子任务面板」新建分解任务时预填父任务。
 * 20261023-chenweihua：检查事项强制关联直接子任务，任务分解入口必须在详情内可达，
 * 故复用本表单并预置 parentId，避免另写一套精简版新建逻辑造成字段缺失。
 */
const props = defineProps<{
  show: boolean;
  task?: Task | null;
  presetParentId?: string;
  /** 新建时预填计划日期（日历框选新建用），编辑态忽略 */
  presetDates?: { start: string; end: string } | null;
  /**
   * 20261130：从模块任务面板（客户 / 项目 / 合同 / ...）新建时预填关联业务，
   * 保存后任务同时出现在任务中心和该模块的任务面板。
   */
  presetBiz?: { type: string; id: string; name?: string } | null;
  /** 20261218：从会议中心跳转新建任务时预填标题（含会议名上下文） */
  presetTitle?: string;
}>();
const emit = defineEmits<{ (e: 'update:show', v: boolean): void; (e: 'saved', task: Task): void }>();

const message = useMessage();
const authStore = useAuthStore();
const saving = ref(false);

/** 20261130：任务与模块的关系——任务可关联客户 / 项目 / 合同等业务对象 */
const BIZ_TYPE_OPTIONS = [
  { label: '客户', value: 'customer' },
  { label: '线索', value: 'lead' },
  { label: '联系人', value: 'contact' },
  { label: '商机', value: 'opportunity' },
  { label: '订单', value: 'order' },
  { label: '合同', value: 'contract' },
  { label: '项目', value: 'project' },
  // 20261218：会议中心复用本表单新建任务，关联业务落 bizType=meeting + bizId=会议ID
  { label: '会议', value: 'meeting' }
];

/** 用户选择器确认结果（组件内部 UserItem 仅取 id/name 两字段，避免耦合其私有类型） */
interface PickedUser {
  id: string | number;
  name: string;
}

const form = ref<TaskInput>({});
const changeReason = ref('');

/**
 * 关联业务=会议时的会议候选（数据源同会议中心 db.meetings，含用户新建的会议）。
 * 说明：collab_task.biz_id 后端是 Long，会议演示 ID（m01…）落不了库、只落 bizName；
 * 故回显时先按 bizId 匹配，匹配不到再按会议标题反查，保证编辑态会议不丢。
 */
const meetingOptions = computed(() =>
  db.meetings.map(m => ({ label: `${m.title} · ${m.date} ${m.start}`, value: m.id }))
);

/** 关联业务类型切换：清空上一类业务的 ID / 名称，避免残留到新类型（如 会议 → 客户） */
function onBizTypeChange() {
  form.value.bizId = undefined;
  form.value.bizName = undefined;
}

/** 会议联动选择：同时写入业务 ID 与业务名称 */
function onMeetingChange(id: string | null) {
  const hit = db.meetings.find(m => m.id === id);
  form.value.bizId = hit?.id;
  form.value.bizName = hit?.title;
}

/** 会议回显兜底：bizId 匹配不到（如仅存了 bizName）时按会议标题反查补回 bizId */
function restoreMeetingBiz() {
  if (form.value.bizType !== 'meeting') return;
  const hit = db.meetings.find(m => m.id === form.value.bizId) || db.meetings.find(m => m.title === form.value.bizName);
  if (!hit) return;
  form.value.bizId = hit.id;
  form.value.bizName = hit.title;
}

/** id → 姓名映射：打开时由 fetchUsers 全量灌入，选择器确认时增量补充 */
const nameMap = ref<Map<string, string>>(new Map());

/* 三个选择器分别固定 limit：负责人单选，参与人/抄送人多选 */
const ownerSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const participantSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const ccSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);

/** 父任务候选：按上下级层级展示（树选择），自己能操作的任务可选 */
const parentOptions = ref<TreeSelectOption[]>([]);
const goalOptions = ref<{ label: string; value: string }[]>([]);
const projectOptions = ref<{ label: string; value: string }[]>([]);

/**
 * 相关任务（单选）
 *
 * 20261107-chenweihua：任务主表没有「相关任务」字段，后端 create/update DTO 也未定义，
 * 关联关系统一落到 collab_task_relation 表（relationType=reference），保存任务后再单独写关联。
 */
const relatedTaskId = ref<string | undefined>(undefined);
/** 编辑态已存在的关联记录 id（换关联/清空时用它解绑旧记录） */
const relatedRelationId = ref<string | undefined>(undefined);
/** 保存前的关联任务 id，用于判断是否需要写库 */
const originalRelatedTaskId = ref<string | undefined>(undefined);
/** 关联任务标题兜底：目标任务不在当前可见候选里时仍能显示名称 */
const relatedTaskTitle = ref<string | undefined>(undefined);
/** 自己有权限的任务候选（树已拍平）：父任务与相关任务共用同一次查询结果 */
const taskCandidates = ref<Task[]>([]);

/** 任务树节点（/oa/task/view/tree 下发带上下级层级） */
type TaskNode = GanttNode;

/** 递归判断树里是否已有某个 key（相关任务已选值兜底用） */
function treeHasKey(options: TreeSelectOption[], key: string): boolean {
  return options.some(
    o => o.key === key || (o.children?.length ? treeHasKey(o.children as TreeSelectOption[], key) : false)
  );
}

/** 把任务树拍平（相关任务被移出可见范围时按 id 反查标题） */
function flattenTaskTree(nodes: TaskNode[]): Task[] {
  return nodes.flatMap(n => [n, ...flattenTaskTree(n.children || [])]);
}

/**
 * 相关任务下拉候选
 *
 * 常规候选取自父任务同一棵树；编辑态若关联目标已被移出可见范围（负责/参与/抄送都变了），
 * 用后端关联记录里的 targetTitle 补一条，避免下拉框只显示裸 ID。
 */
const relatedTaskOptions = computed<TreeSelectOption[]>(() => {
  const options: TreeSelectOption[] = [...parentOptions.value];
  if (relatedTaskId.value && !treeHasKey(options, relatedTaskId.value) && relatedTaskTitle.value) {
    options.unshift({ key: relatedTaskId.value, label: relatedTaskTitle.value });
  }
  return options;
});

/* 附件：编辑态展示已落库附件；新建/编辑暂存待上传文件 */
const attachments = ref<TaskAttachment[]>([]);
const pendingFiles = ref<{ name: string; file: File }[]>([]);
const fileInputRef = ref<HTMLInputElement | null>(null);

const typeOptions = ['需求', '开发', '测试', '设计', '文档', '会议', '运营'].map(v => ({ label: v, value: v }));
const priorityOptions = (Object.entries(PRIORITY_LABEL) as [string, string][]).map(([v, l]) => ({
  label: l,
  value: Number(v) as Priority
}));
const statusOptions = (Object.entries(TASK_STATUS_LABEL) as [string, string][]).map(([v, l]) => ({
  label: l,
  value: v as TaskStatus
}));

/* M3：自定义字段 / 标签字典 / 任务集 / 可配置状态（P2-01/02/05/06） */
const fieldDefs = ref<TaskFieldDef[]>([]);
const tagDict = ref<{ id: string; name: string; color?: string }[]>([]);
const taskSetOptions = ref<{ label: string; value: string }[]>([]);
const selectedTagIds = ref<string[]>([]);
const nextStatusCodes = ref<number[]>([]);

const tagOptions = computed(() => tagDict.value.map(t => ({ label: t.name, value: t.id })));

/** 项目配置了工作流时只列合法目标态（含当前态），否则全量 9 态 */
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
const effectiveStatusOptions = computed(() => {
  if (!nextStatusCodes.value.length) return statusOptions;
  const allowed = new Set(nextStatusCodes.value.map(String));
  if (form.value.status) allowed.add(String(STATUS_CODE[form.value.status]));
  return statusOptions.filter(o => allowed.has(String(STATUS_CODE[o.value])));
});

function parseFieldOptions(def: TaskFieldDef): { label: string; value: string }[] {
  if (!def.options) return [];
  try {
    return (JSON.parse(def.options) as string[]).map(o => ({ label: o, value: o }));
  } catch {
    return [];
  }
}

async function loadM3Config(projectId?: string) {
  const [defs, tags, sets] = await Promise.all([fetchFieldDefs(projectId), fetchTags(), fetchTaskSets(projectId)]);
  fieldDefs.value = defs.data;
  tagDict.value = tags.data.map(t => ({ id: t.id || '', name: t.name, color: t.color }));
  taskSetOptions.value = sets.data.map(s => ({ label: s.name, value: s.id || '' }));
  if (projectId && form.value.status) {
    const code = STATUS_CODE[form.value.status];
    nextStatusCodes.value = code !== undefined ? (await fetchNextStatuses(projectId, code)).data : [];
  } else {
    nextStatusCodes.value = [];
  }
}

const currentUserId = computed(() => String(authStore.userInfo?.user?.userId || ''));

/**
 * 当前登录用户姓名
 *
 * 20261107-chenweihua：统一登录（SSO）会话里的 user 对象只带 name（见 pwd-login 的
 * saveLoginData 映射），没有 nickName / userName，直接按后两者取值会一直落到「当前用户」。
 * 这里先按 nickName → userName → name 回退，等 fetchUsers 拿到服务端昵称后再用真名覆盖，
 * 保证「新建人」一栏显示的是真实姓名而不是占位文案。
 */
const authUserName = computed(() => {
  const user = authStore.userInfo?.user as (Api.System.UserInfo & { name?: string }) | undefined;
  return user?.nickName || user?.userName || user?.name || '';
});
/** 服务端选人接口回填的当前用户昵称（优先级最高） */
const serverUserName = ref('');
const currentUserName = computed(() => serverUserName.value || authUserName.value || '当前用户');

/** 负责人/参与人/抄送人展示名（无映射时回退为 ID，不阻断） */
const ownerName = computed(() =>
  form.value.assigneeId ? nameMap.value.get(form.value.assigneeId) || form.value.assigneeId : ''
);
const participantNames = computed(() => (form.value.participantIds || []).map(id => nameMap.value.get(id) || id));
const ccNames = computed(() => (form.value.ccIds || []).map(id => nameMap.value.get(id) || id));

/** 编辑时是否触发“变更原因”（关键字段修改，§6.6.5②） */
const needReason = computed(() => {
  if (!props.task) return false;
  const t = props.task;
  return [
    form.value.planEnd !== t.planEnd,
    form.value.assigneeId !== t.assigneeId,
    form.value.priority !== t.priority
  ].some(Boolean);
});

/** 把已存 id 列表转为选择器可回填的 UserItem */
function toPicked(ids?: string[]): PickedUser[] {
  return (ids || []).map(id => ({ id, name: nameMap.value.get(id) || id }));
}

/** 选择器确认：写回对应字段并补充姓名映射 */
function applyPicked(kind: 'owner' | 'participant' | 'cc', users: PickedUser[]) {
  const ids = users.map(u => String(u.id));
  users.forEach(u => nameMap.value.set(String(u.id), u.name));
  if (kind === 'owner') form.value.assigneeId = ids[0];
  else if (kind === 'participant') form.value.participantIds = ids;
  else form.value.ccIds = ids;
}

function openOwnerSelector() {
  ownerSelectorRef.value?.show(form.value.assigneeId ? toPicked([form.value.assigneeId]) : []);
}
function openParticipantSelector() {
  participantSelectorRef.value?.show(toPicked(form.value.participantIds));
}
function openCcSelector() {
  ccSelectorRef.value?.show(toPicked(form.value.ccIds));
}

/* 附件 */

function pickFiles() {
  fileInputRef.value?.click();
}
function onFilesPicked(e: Event) {
  const input = e.target as HTMLInputElement;
  if (!input.files) return;
  for (const f of Array.from(input.files)) pendingFiles.value.push({ name: f.name, file: f });
  input.value = '';
}
function dropPending(index: number) {
  pendingFiles.value.splice(index, 1);
}
/** 编辑态即时删除已落库附件 */
async function removeAttachment(att: TaskAttachment) {
  if (!att.id || !props.task) return;
  await deleteTaskAttachment(props.task.id, att.id);
  attachments.value = attachments.value.filter(a => a.id !== att.id);
}
/**
 * 20261110-chenweihua：点开已落库附件走全站统一预览弹窗（Office/PDF 在线预览），
 * 不再是裸 `<a target="_blank">` 的原生下载。OKR 四级（目标/KR/计划/任务）附件
 * 从这里进同一个预览入口，行为一致。
 */
function previewAttachment(att: TaskAttachment) {
  openFilePreview({ fileName: att.fileName, fileHref: att.fileUrl, fileSize: att.fileSize ?? null });
}

/* 选项加载 */

/** 灌入姓名映射（编辑态回填参与人/抄送人展示名用） */
async function loadNameMap() {
  if (nameMap.value.size) return;
  const res = await fetchUsers();
  nameMap.value = new Map((res.data || []).map(u => [u.id, u.name]));
  // 20261107-chenweihua：同时把当前登录人的服务端昵称记下来，供「新建人」展示
  const me = currentUserId.value;
  const mine = (res.data || []).find(u => u.id === me);
  if (mine?.name) serverUserName.value = mine.name;
}

/**
 * 任务候选：仅「自己是负责人/参与人/抄送人」且非自身（20261022-chenweihua 权限过滤）
 *
 * 20261206-chenweihua：改取上下级树（/oa/task/view/tree），父任务与相关任务都按层级级联展示；
 * 自己无权但子树有可选项的节点保留为分组（disabled），避免拍平后子任务失去上下文。
 * 下拉文案只显示任务名称（不再拼编号），选择更直观。
 */
async function loadTaskOptions() {
  const res = await fetchViewTree();
  const me = currentUserId.value;
  const selfId = props.task?.id;
  const usable = (t: TaskNode) =>
    t.id !== selfId && (t.assigneeId === me || (t.participantIds || []).includes(me) || (t.ccIds || []).includes(me));
  const toOptions = (nodes: TaskNode[]): TreeSelectOption[] =>
    nodes.reduce<TreeSelectOption[]>((acc, node) => {
      const children = toOptions(node.children || []);
      // 自己无权且子节点也没有可用项：整枝不展示
      if (!usable(node) && !children.length) return acc;
      acc.push({
        key: node.id,
        label: node.title,
        disabled: !usable(node),
        children: children.length ? children : undefined
      });
      return acc;
    }, []);
  parentOptions.value = toOptions(res.data || []);
  taskCandidates.value = flattenTaskTree(res.data || []);
}

/** 相关目标：OKR 已新建目标（能拉到即视为可见，复用 /okr/objective/list 的用户级权限） */
async function loadGoalOptions() {
  if (goalOptions.value.length) return;
  const res = await fetchObjectives();
  goalOptions.value = (res.data || []).map(o => ({ label: o.title, value: String(o.id) }));
}

/**
 * 相关项目：复用项目网关选择器 /okr/project/selectable。
 * 20261120：原 /oa/project/list 在后端不存在（项目域空壳），打开表单即 404，
 * 且 Promise.all 一路 reject 中断后续自定义字段等加载，表现为控制台 2 条报错。
 */
async function loadProjectOptions() {
  if (projectOptions.value.length) return;
  const res = await fetchSelectableProjects();
  projectOptions.value = (res.data || []).map(p => ({ label: p.projectName || '', value: String(p.projectId) }));
}

/** 新建表单初值：默认负责人=当前用户，并带入标题/父任务/日期/关联业务等预置项 */
function buildNewTaskForm(): TaskInput {
  const me = currentUserId.value;
  if (me) nameMap.value.set(me, currentUserName.value);
  return {
    title: props.presetTitle || undefined,
    priority: 2,
    status: 'TODO',
    tags: [],
    participantIds: [],
    ccIds: [],
    goalIds: [],
    projectIds: [],
    assigneeId: me || undefined,
    // 分解子任务时预置父任务，用户仍可在【父任务】下拉里改
    parentId: props.presetParentId || undefined,
    planStart: props.presetDates?.start || undefined,
    planEnd: props.presetDates?.end || undefined,
    // 从模块任务面板进入时带出关联业务，用户仍可改绑 / 清空
    bizType: props.presetBiz?.type || undefined,
    bizId: props.presetBiz?.id || undefined,
    bizName: props.presetBiz?.name || undefined
  };
}

/** 打开：重置表单 + 加载各类选项/已有附件 */
watch(
  () => props.show,
  async show => {
    if (!show) return;
    changeReason.value = '';
    pendingFiles.value = [];
    attachments.value = [];
    // 相关任务每次打开都按当前任务重新回填，避免上次编辑的残留值被带到新表单
    relatedTaskId.value = undefined;
    relatedRelationId.value = undefined;
    originalRelatedTaskId.value = undefined;
    relatedTaskTitle.value = undefined;
    await loadNameMap();
    if (props.task) {
      form.value = { ...props.task };
      restoreMeetingBiz();
      // 附件与关联关系并行取，减少弹框打开后的等待
      const [attRes, relRes] = await Promise.all([fetchTaskAttachments(props.task.id), fetchRelations(props.task.id)]);
      attachments.value = attRes.data || [];
      // 只认「任务→任务」的引用关系（relationType=reference），作为表单里的「相关任务」
      const reference = (relRes.data || []).find(r => r.targetId && String(r.type).toUpperCase() === 'REFERENCE');
      if (reference) {
        relatedTaskId.value = reference.targetId;
        relatedRelationId.value = reference.id;
        originalRelatedTaskId.value = reference.targetId;
        relatedTaskTitle.value = reference.targetTitle;
      }
    } else {
      // 新建：默认负责人=当前用户（与后端「未手选回退创建人」一致，UI 即时可见）
      form.value = buildNewTaskForm();
      // 会议中心进来时 presetBiz 已带会议 ID，这里补齐 bizName（改名/未传名兜底）
      restoreMeetingBiz();
    }
    await Promise.all([loadTaskOptions(), loadGoalOptions(), loadProjectOptions()]);
    // M3：自定义字段/标签字典/任务集/工作流（编辑态回填已选标签与字段值）
    await loadM3Config(form.value.projectId);
    if (props.task) {
      selectedTagIds.value = (await fetchTaskTags(props.task.id)).data;
      form.value.customFields = { ...(props.task.customFields || {}) };
    } else {
      selectedTagIds.value = [];
      form.value.customFields = {};
    }
  }
);

/** 把暂存文件全部上传到指定任务（新建/编辑共用） */
async function flushPendingFiles(taskId: string) {
  await Promise.all(pendingFiles.value.map(item => uploadTaskAttachment(taskId, item.file)));
  pendingFiles.value = [];
}

/**
 * 同步「相关任务」关联
 *
 * 20261107-chenweihua：任务主表与 create/update DTO 都没有相关任务字段，关联只能写
 * collab_task_relation。步骤：先保证新关联建立成功，再解绑旧记录 —— 中途失败最多多一条
 * 冗余关联，不会出现「旧关联已删、新关联没建上」的丢失；失败只提示、不推翻任务已保存的事实。
 */
async function syncRelatedTask(taskId: string) {
  const next = relatedTaskId.value || undefined;
  if (next === (originalRelatedTaskId.value || undefined)) return;
  try {
    if (next) await createTaskRelation(taskId, next);
    if (relatedRelationId.value) await deleteTaskRelation(relatedRelationId.value);
    relatedRelationId.value = undefined;
    originalRelatedTaskId.value = next;
    relatedTaskTitle.value = taskCandidates.value.find(t => t.id === next)?.title;
  } catch (e: any) {
    message.warning(e?.message ? `相关任务关联未保存：${e.message}` : '相关任务关联未保存');
  }
}

async function save() {
  if (!form.value.title?.trim()) {
    message.warning('请填写任务标题');
    return;
  }
  saving.value = true;
  try {
    let saved: Task;
    if (props.task) {
      const res = await updateTask(props.task.id, form.value, needReason.value ? changeReason.value : undefined);
      saved = res.data;
      if (pendingFiles.value.length) {
        await flushPendingFiles(props.task.id);
        const after = await fetchTaskAttachments(props.task.id);
        attachments.value = after.data || [];
      }
      await syncRelatedTask(props.task.id);
    } else {
      const res = await createTask(form.value);
      saved = res.data;
      if (pendingFiles.value.length && saved.id) await flushPendingFiles(saved.id);
      if (saved.id) await syncRelatedTask(saved.id);
    }
    message.success(props.task ? '任务已更新' : '任务已创建');
    // M3：标签字典关联（P2-05）随任务保存同步
    if (saved.id) {
      try {
        await tagTask(saved.id, selectedTagIds.value);
      } catch {
        message.warning('标签关联未保存，可在编辑时重试');
      }
    }
    emit('saved', saved);
    emit('update:show', false);
  } catch (e: any) {
    message.error(e.message || '保存失败');
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :title="task ? '编辑任务' : '新建任务'"
    :bordered="false"
    style="width: 1000px; max-width: 95vw"
    :mask-closable="false"
    @update:show="v => emit('update:show', v)"
  >
    <!-- 20261107-chenweihua：标题与输入控件改为左右结构（原 top 布局让表单纵向过长） -->
    <NForm label-placement="left" label-width="96" size="small">
      <NGrid :cols="3" :x-gap="16" responsive="screen">
        <NGi :span="2">
          <NFormItem label="标题" required>
            <NInput v-model:value="form.title" placeholder="任务标题" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="任务类型">
            <NSelect v-model:value="form.type" :options="typeOptions" />
          </NFormItem>
        </NGi>

        <NGi>
          <NFormItem label="优先级">
            <NSelect v-model:value="form.priority" :options="priorityOptions" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="状态">
            <NSelect v-model:value="form.status" :options="effectiveStatusOptions" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="新建人">
            <NInput :value="currentUserName" disabled />
          </NFormItem>
        </NGi>

        <NGi>
          <NFormItem label="负责人">
            <NSpace align="center">
              <span>{{ ownerName || '未指定' }}</span>
              <NButton size="tiny" @click="openOwnerSelector">选择</NButton>
              <NButton v-if="form.assigneeId" size="tiny" text type="error" @click="form.assigneeId = undefined">
                清除
              </NButton>
            </NSpace>
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="参与人">
            <NSpace align="center" wrap>
              <span v-if="!participantNames.length">未指定</span>
              <span v-for="n in participantNames" :key="n" class="user-chip">{{ n }}</span>
              <NButton size="tiny" @click="openParticipantSelector">选择</NButton>
            </NSpace>
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="抄送人">
            <NSpace align="center" wrap>
              <span v-if="!ccNames.length">未指定</span>
              <span v-for="n in ccNames" :key="n" class="user-chip">{{ n }}</span>
              <NButton size="tiny" @click="openCcSelector">选择</NButton>
            </NSpace>
          </NFormItem>
        </NGi>

        <NGi>
          <NFormItem label="父任务">
            <!-- 20261206-chenweihua：与项目任务页原表单一致，按上下级层级级联选择 -->
            <NTreeSelect
              v-model:value="form.parentId"
              :options="parentOptions"
              clearable
              filterable
              key-field="key"
              label-field="label"
              children-field="children"
              placeholder="仅可选自己有权限的任务"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="计划开始">
            <!--
 20261023-chenweihua：必须绑 formatted-value，`value` 只回传毫秒时间戳，
                 value-format 仅作用于 formatted-value；时间戳会被后端 Jackson3 拒绝（raw timestamp not allowed）
-->
            <NDatePicker
              v-model:formatted-value="form.planStart"
              value-format="yyyy-MM-dd"
              type="date"
              style="width: 100%"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="计划截止">
            <NDatePicker
              v-model:formatted-value="form.planEnd"
              value-format="yyyy-MM-dd"
              type="date"
              style="width: 100%"
            />
          </NFormItem>
        </NGi>

        <NGi>
          <NFormItem label="工时预估(h)">
            <NInputNumber v-model:value="form.estHours" :min="0" style="width: 100%" />
          </NFormItem>
        </NGi>
        <!-- 20261206-chenweihua：项目任务页新建表单并入本表单，原表单的「故事点」字段在此保留 -->
        <NGi>
          <NFormItem label="故事点">
            <NInputNumber v-model:value="form.storyPoints" :min="0" style="width: 100%" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="里程碑">
            <NSwitch v-model:value="form.milestone" />
          </NFormItem>
        </NGi>
        <NGi v-if="form.milestone">
          <NFormItem label="里程碑级">
            <NSelect
              v-model:value="form.milestoneLevel"
              :options="[
                { label: '一级', value: 1 },
                { label: '二级', value: 2 }
              ]"
            />
          </NFormItem>
        </NGi>

        <!-- 相关任务：放在相关目标左侧，从自己有权限的任务里单选（落库为任务关联记录） -->
        <NGi>
          <NFormItem label="相关任务">
            <!-- 20261206-chenweihua：同样按上下级层级级联选择，父/子任务都能选 -->
            <NTreeSelect
              v-model:value="relatedTaskId"
              :options="relatedTaskOptions"
              clearable
              filterable
              key-field="key"
              label-field="label"
              children-field="children"
              placeholder="仅可选自己有权限的任务"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="相关目标">
            <NSelect
              v-model:value="form.goalIds"
              multiple
              filterable
              :options="goalOptions"
              placeholder="选择 OKR 目标（可多选）"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="相关项目">
            <NSelect
              v-model:value="form.projectIds"
              multiple
              filterable
              :options="projectOptions"
              placeholder="选择有权限的项目（可多选）"
            />
          </NFormItem>
        </NGi>
        <!-- 20261130：任务与模块的关系——关联业务决定任务在哪个模块的任务面板里出现 -->
        <NGi>
          <NFormItem label="关联业务类型">
            <NSelect
              v-model:value="form.bizType"
              :options="BIZ_TYPE_OPTIONS"
              clearable
              placeholder="不关联任何模块"
              @update:value="onBizTypeChange"
            />
          </NFormItem>
        </NGi>
        <!-- 20261218：关联业务=会议时不手填 ID，改为联动选择具体会议 -->
        <template v-if="form.bizType === 'meeting'">
          <NGi :span="2">
            <NFormItem label="关联会议">
              <NSelect
                v-model:value="form.bizId"
                :options="meetingOptions"
                filterable
                clearable
                placeholder="选择要关联的会议"
                @update:value="onMeetingChange"
              />
            </NFormItem>
          </NGi>
        </template>
        <template v-else>
          <NGi>
            <NFormItem label="业务ID">
              <NInput v-model:value="form.bizId" clearable placeholder="客户 / 项目 / 合同等 ID" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="业务名称">
              <NInput v-model:value="form.bizName" clearable placeholder="关联对象名称（展示用）" />
            </NFormItem>
          </NGi>
        </template>

        <NGi>
          <NFormItem label="标签">
            <NSelect
              :value="selectedTagIds"
              multiple
              filterable
              :options="tagOptions"
              placeholder="从标签字典选择（可多选）"
              @update:value="(v: string[]) => (selectedTagIds = v)"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="任务集">
            <NSelect
              :value="form.setId"
              clearable
              filterable
              :options="taskSetOptions"
              placeholder="归属任务集（可选）"
              @update:value="(v: string | null) => (form.setId = v ?? undefined)"
            />
          </NFormItem>
        </NGi>

        <!-- M3 自定义字段（P2-01）：按定义动态渲染，必填/类型由后端校验兜底 -->
        <NGi v-for="def in fieldDefs" :key="def.id || def.fieldKey" :span="def.fieldType === 'text' ? 3 : 1">
          <NFormItem :label="def.fieldName" :required="def.required === 1">
            <NSelect
              v-if="def.fieldType === 'select'"
              :value="(form.customFields?.[def.fieldKey] as string) ?? null"
              :options="parseFieldOptions(def)"
              clearable
              @update:value="(v: string | null) => ((form.customFields ||= {})[def.fieldKey] = v)"
            />
            <NInputNumber
              v-else-if="def.fieldType === 'number'"
              :value="(form.customFields?.[def.fieldKey] as number) ?? null"
              style="width: 100%"
              @update:value="(v: number | null) => ((form.customFields ||= {})[def.fieldKey] = v)"
            />
            <NDatePicker
              v-else-if="def.fieldType === 'date'"
              :formatted-value="(form.customFields?.[def.fieldKey] as string) ?? null"
              value-format="yyyy-MM-dd"
              type="date"
              clearable
              style="width: 100%"
              @update:formatted-value="(v: string | null) => ((form.customFields ||= {})[def.fieldKey] = v)"
            />
            <NInput
              v-else
              :value="(form.customFields?.[def.fieldKey] as string) ?? ''"
              @update:value="(v: string) => ((form.customFields ||= {})[def.fieldKey] = v)"
            />
          </NFormItem>
        </NGi>

        <!-- 附件：编辑态即时增删，新建态暂存到落库后上传 -->
        <NGi :span="3">
          <NFormItem label="附件">
            <div class="attach-area">
              <div v-for="att in attachments" :key="att.id" class="attach-item">
                <a :href="att.fileUrl" class="attach-name" @click.prevent="previewAttachment(att)">
                  {{ att.fileName }}
                </a>
                <NButton size="tiny" text type="error" @click="removeAttachment(att)">删除</NButton>
              </div>
              <div v-for="(pf, i) in pendingFiles" :key="`p-${i}`" class="attach-item pending">
                <span class="attach-name">{{ pf.name }}（待上传）</span>
                <NButton size="tiny" text type="error" @click="dropPending(i)">移除</NButton>
              </div>
              <NButton size="small" @click="pickFiles">选择文件</NButton>
              <input ref="fileInputRef" type="file" multiple style="display: none" @change="onFilesPicked" />
            </div>
          </NFormItem>
        </NGi>

        <!-- 任务内容：富文本，占整行 -->
        <NGi :span="3">
          <NFormItem label="任务内容">
            <RichTextEditor v-model="form.description" :height="220" placeholder="任务目标、交付物与验收标准" />
          </NFormItem>
        </NGi>

        <NGi v-if="needReason" :span="3">
          <NFormItem label="变更原因" required>
            <NInput
              v-model:value="changeReason"
              type="textarea"
              :rows="2"
              placeholder="截止时间/负责人/优先级变更需填写原因"
            />
          </NFormItem>
        </NGi>
      </NGrid>
    </NForm>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="saving" @click="save">保存</NButton>
      </NSpace>
    </template>

    <!-- 用户选择器：嵌于本弹框内，须给更高 z-index 防止被外层 NModal 遮挡 -->
    <UserSelector ref="ownerSelectorRef" :limit="1" :z-index="3000" @confirm="u => applyPicked('owner', u)" />
    <UserSelector
      ref="participantSelectorRef"
      :limit="0"
      :z-index="3000"
      @confirm="u => applyPicked('participant', u)"
    />
    <UserSelector ref="ccSelectorRef" :limit="0" :z-index="3000" @confirm="u => applyPicked('cc', u)" />
  </NModal>
</template>

<style scoped>
.user-chip {
  padding: 1px 8px;
  border-radius: 10px;
  background: rgba(128, 128, 128, 0.12);
  font-size: 12px;
}

.attach-area {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.attach-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.attach-name {
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.attach-item.pending .attach-name {
  color: #f0a020;
}
</style>
