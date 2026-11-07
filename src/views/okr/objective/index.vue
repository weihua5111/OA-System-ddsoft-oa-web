<script setup lang="ts">
/**
 * OKR 目标管理（O3，列表 / 对齐树 / 卡片三视图）
 *
 * 20261106-chenweihua：接线真实契约，四处口径纠正，每一处原本都是「点了没反应」或「假成功」：
 * 1. 🔴 对齐树改由前端装配。后端 `/okr/goal/list` 下发平铺数组，顶层标记是字符串 '0'，
 *    `children` 字段根本不存在；旧代码按 mock 时代的 `OkrObjectiveNode.children` 渲染，
 *    接真接口后树永远只剩第一层。装配走 utils/tree.ts，其中「悬空节点提升为根」是必须的：
 *    后端按数据权限在内存里过滤，「父不可见但子可见」是合法结果，
 *    丢弃等于让那条目标在树上凭空消失，而用户只会以为「没建好」。
 * 2. 🔴 改对齐（换父 / 解除）不能用 `updateObjective`：后端 update 是整行覆盖且明确不碰 parentId，
 *    旧代码 `updateObjective(id, { parentId: null })` 是必然的空写。专用入口是
 *    `POST /okr/goal/{id}/parent`，它还会同步重算整棵子树的 level。
 * 3. 负责人提交真实 userId（`ObjectiveCmd.ownerId` 是 Long），姓名由后端 @Translation 回填，
 *    页面只显示不提交；旧代码把姓名塞进 ownerId，后端直接 400。
 * 4. 目标实体没有 objectiveLevel / teamId / dueDate / startValue / targetValue / direction：
 *    层级是服务端按 parentId 算出的 `level`，「团队」维度就是 `deptId`，
 *    起止值与方向属于 KR（目标层不奖不罚）。
 *
 * 20261010-chenweihua:目标级汇总分用 calcObjectiveScore(krs) 前端算，不落库 ——
 * 后端若要持久化需另加字段（v3.1 §M6 的「目标区不奖不罚」依赖这个口径）。
 */
import { computed, h, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
// 20261010-chenweihua:NButton 在 render 函数里以 h() 调用，模板自动按需导入管不到，
// 故此处显式 import；模板里直接写的 N* 组件仍不手动 import。
import { NButton } from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import {
  abandonObjective,
  createObjective,
  fetchCycles,
  fetchKeyResults,
  fetchObjectives,
  fetchTeams,
  removeObjective,
  updateObjective,
  updateObjectiveParent
} from '@/service/api/okr';
import { useOkrStore } from '@/store/modules/okr';
import DeptSelectorModal from '@/components/DeptSelectorModal.vue';
import FileUpload from '@/components/custom/file-upload.vue';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import SectionCard from '@/views/okr/components/SectionCard.vue';
import StatCard from '@/views/okr/components/StatCard.vue';
import StatusBadge from '@/views/okr/components/StatusBadge.vue';
import AlignmentTree from '@/views/okr/components/AlignmentTree.vue';
import KrWeightBar from '@/views/okr/components/KrWeightBar.vue';
import OkrWriteDrawer from '@/views/okr/components/OkrWriteDrawer.vue';
import PageHeader from '@/views/okr/components/PageHeader.vue';
import EmptyState from '@/views/okr/components/EmptyState.vue';
import ObjectiveCard from '@/views/okr/components/ObjectiveCard.vue';
import { useOkrPage } from '@/views/okr/composables/useOkrPage';
import { calcObjectiveScore } from '@/views/okr/utils/score';
import { serializeAttachments, toUploadFileList } from '@/views/okr/utils/attach';
import { parsePeople, peopleNames, serializePeople } from '@/views/okr/utils/people';
import { TOP_PARENT_ID, buildObjectiveTree, collectSubtreeIds } from '@/views/okr/utils/tree';
import { PLACEHOLDER } from '@/views/okr/utils/format';
import { notifyError, notifyWarn } from '@/views/okr/utils/notify';
import { KR_TYPE_LABEL } from '@/types/api/okr';
import type { BoolFlag, KrType, OkrKeyResult, OkrObjective, OkrObjectiveCmd } from '@/types/api/okr';
import type { OkrPerson } from '@/views/okr/utils/people';
import type { OkrObjectiveTreeNode } from '@/views/okr/utils/tree';
import type { DeptItem } from '@/components/DeptSelectorModal.vue';

const router = useRouter();
const store = useOkrStore();

// 🔴 目标与 KR 都按 store.query 过滤（当前周期 + 当前部门 + 关键词）：
// 汇总分、权重、对齐树都是「这个周期这支队伍」的口径，跨周期混算会得出没人认的分
const { data: objectives, loading } = useOkrPage(fetchObjectives);
const { data: krs } = useOkrPage(fetchKeyResults);
const { data: cycles } = useOkrPage(() => fetchCycles());
const { data: teams } = useOkrPage(() => fetchTeams());

/* ---------- 选项 ---------- */

/** 已归档周期只读（后端 assertCycleWritable 直接拒），选到提交只会报错，校验放在选项层 */
const writableCycles = computed(() => (cycles.value ?? []).filter(c => c.status !== 'archived'));
const typeOptions: Array<{ label: string; value: KrType }> = [
  { label: KR_TYPE_LABEL.committed, value: 'committed' },
  { label: KR_TYPE_LABEL.aspirational, value: 'aspirational' }
];

/** 对齐树由本地装配，不再打第二个取数接口：与列表视图共用同一份过滤结果，两个视图才对得上 */
const tree = computed(() => buildObjectiveTree(objectives.value ?? []));

function objectiveById(id: string): OkrObjective | undefined {
  return (objectives.value ?? []).find(o => o.id === id);
}

function findTreeNode(id: string, list: OkrObjectiveTreeNode[] = tree.value): OkrObjectiveTreeNode | null {
  for (const node of list) {
    if (node.id === id) return node;
    const hit = findTreeNode(id, node.children);
    if (hit) return hit;
  }
  return null;
}

/**
 * 上级目标候选：同周期，且排除自己与自己的全部下级。
 *
 * 后端 `updateParent` 也会拒成环与跨周期，但下拉里给出一个必然报错的选项不是好体验；
 * 跨周期的目标同样不该出现（父与子不同周期时，周期过滤会让树分裂成两支）。
 */
function parentOptionsFor(excludeId = '') {
  const target = excludeId ? objectiveById(excludeId) : undefined;
  const cycleId = target?.cycleId ?? store.cycleId;
  const node = excludeId ? findTreeNode(excludeId) : null;
  const excluded = node ? collectSubtreeIds(node) : new Set<string>();
  return (objectives.value ?? [])
    .filter(o => o.cycleId === cycleId && !excluded.has(o.id))
    .map(o => ({
      // 缩进按层级给，让「谁在谁下面」在选择框里也看得出来
      label: `${'　'.repeat(Math.max(0, o.level - 1))}${o.title}`,
      value: o.id
    }));
}

/* ---------- 新建 / 编辑 ---------- */

const showWrite = ref(false);
const submitting = ref(false);
/** '' 表示新建；非空表示编辑该目标（同一张表单，避免两套字段漂移） */
const editingId = ref('');

/**
 * 🔴 表单类型按 `OkrObjectiveCmd` 的字段收窄来写，不靠字符串字面量推断：
 * 后端 `objectiveType` 是 `KrType`、`isPublic` 是 `char(1)` 的 `'0'|'1'`，
 * 而 reactive 会把这两项推断成 `string`，提交时 TS2322「string 不能赋给 KrType/BoolFlag」——
 * 报错点离真正的写法很远，容易顺手 `as any` 抹掉。这里把类型钉在声明处，
 * 收窄动作放在下拉的 setter 里（NSelect 抛出的 value 比 KrType 宽）。
 */
interface ObjectiveForm {
  title: string;
  cycleId: string;
  ownerId: string;
  /** 负责人姓名，仅用于只读输入框回显，不提交（后端 @Translation 回填） */
  ownerName: string;
  parentId: string;
  deptId: string;
  /** 部门名称，仅用于只读输入框回显，不提交 */
  deptName: string;
  objectiveType: KrType;
  weight: number;
  isPublic: BoolFlag;
  sortOrder: number;
  description: string;
}

const form = reactive<ObjectiveForm>({
  title: '',
  cycleId: '',
  ownerId: '',
  ownerName: '',
  parentId: '',
  deptId: '',
  deptName: '',
  objectiveType: 'committed',
  weight: 0,
  isPublic: '1',
  sortOrder: 0,
  description: ''
});

/** 附件与表单分开存：NInput 字段是标量，附件是上传组件的文件列表，提交时再序列化成 attach_json */
const attachFiles = ref<UploadFileInfo[]>([]);

/**
 * 20261107-chenweihua：参与人 / 抄送人名单也按数组单独存。
 * 它们是多选结果（不是标量），直接塞进 reactive 表单会丢掉「删掉某一个人」这类操作；
 * 提交时统一序列化成 participant_json / cc_json 文本。
 */
const participants = ref<OkrPerson[]>([]);
const ccPeople = ref<OkrPerson[]>([]);
/** 人员选择器只有一个实例（第二个 ref），用这个标记决定回填到哪一份名单 */
const peopleTarget = ref<'participant' | 'cc'>('participant');

/**
 * 20261107-chenweihua：负责人/归属部门改走选择器组件。
 * 旧实现是 NSelect 平铺下拉，人员多时要在几百项里翻，部门也只能选到本团队列表里的项；
 * 选择器带组织树 + 搜索，且部门取的是真实 sys_dept 树，和 store.deptId 口径一致。
 * 注：这些状态/回调必须放在 form 之后，项目 ESLint 的 no-use-before-define 对函数体同样生效。
 */
const showDeptSelector = ref(false);
/** 人员选择器是命令式弹框（组件内部管理显隐），只能通过 ref.show() 打开 */
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
/** 参与人/抄送人共用的多选人员选择器（与负责人选择器分开，避免 limit=1 把名单裁成一个人） */
const peopleSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
/** 部门选择器受控回显值（单选），只在打开时按当前 deptId 塞入一条 */
const deptSelected = ref<DeptItem[]>([]);

function openUserSelector(): void {
  userSelectorRef.value?.show();
}

function openDeptSelector(): void {
  deptSelected.value = form.deptId
    ? [{ id: form.deptId, key: form.deptId, name: form.deptName, title: form.deptName }]
    : [];
  showDeptSelector.value = true;
}

/** 选择器回调：只取第一条，目标负责人唯一，多人共责等于无人负责 */
function handleUserConfirm(users: Array<{ id: string | number; name: string }>): void {
  const first = users[0];
  if (!first) return;
  form.ownerId = String(first.id);
  form.ownerName = first.name;
}

/** 部门 id 可能是雪花字符串，全程按字符串承载，不做数值转换（会丢精度） */
function handleDeptConfirm(depts: DeptItem[]): void {
  const first = depts[0];
  form.deptId = first ? String(first.deptId ?? first.id) : '';
  form.deptName = first?.name ?? '';
}

/**
 * 打开参与人 / 抄送人选择器。
 * 带入当前名单是为了「再次点击时还能看到已选的人」，否则每次打开都从空开始，
 * 用户会以为选择被清空了。
 */
function openPeopleSelector(target: 'participant' | 'cc'): void {
  peopleTarget.value = target;
  const current = target === 'participant' ? participants.value : ccPeople.value;
  peopleSelectorRef.value?.show(current);
}

/** 选择器回调：参与人 / 抄送人都可以是多人，按 peopleTarget 回填 */
function handlePeopleConfirm(users: Array<{ id: string | number; name: string }>): void {
  const list: OkrPerson[] = users.map(user => ({ id: String(user.id), name: user.name }));
  if (peopleTarget.value === 'participant') {
    participants.value = list;
  } else {
    ccPeople.value = list;
  }
}

function setObjectiveType(value: string | number): void {
  form.objectiveType = value === 'aspirational' ? 'aspirational' : 'committed';
}

function resetForm(): void {
  form.title = '';
  form.cycleId = store.cycleId;
  form.ownerId = '';
  form.ownerName = '';
  form.parentId = '';
  form.deptId = store.deptId;
  form.deptName = '';
  form.objectiveType = 'committed';
  form.weight = 0;
  form.isPublic = '1';
  form.sortOrder = 0;
  form.description = '';
  attachFiles.value = [];
  participants.value = [];
  ccPeople.value = [];
}

/** 部门回显名称：优先用选择器刚选中的名字，其次按 deptId 在团队列表里找（编辑打开时 teams 可能还没回来） */
const deptDisplayName = computed(() => {
  if (form.deptName) return form.deptName;
  return (teams.value ?? []).find(team => team.id === form.deptId)?.name ?? '';
});

/** 参与人 / 抄送人只读输入框的回显文本（点击后打开多选人员选择器） */
const participantNames = computed(() => peopleNames(participants.value));
const ccNames = computed(() => peopleNames(ccPeople.value));

function openCreate(parentId = ''): void {
  editingId.value = '';
  resetForm();
  form.parentId = parentId;
  showWrite.value = true;
}

function openEdit(objective: OkrObjective): void {
  editingId.value = objective.id;
  form.title = objective.title;
  form.cycleId = objective.cycleId;
  form.ownerId = objective.ownerId;
  form.ownerName = objective.ownerName ?? '';
  form.parentId = objective.parentId === TOP_PARENT_ID ? '' : objective.parentId;
  form.deptId = objective.deptId ?? '';
  form.deptName = '';
  form.objectiveType = objective.objectiveType ?? 'committed';
  form.weight = objective.weight;
  form.isPublic = objective.isPublic;
  form.sortOrder = objective.sortOrder;
  form.description = objective.description ?? '';
  attachFiles.value = toUploadFileList(objective.attachJson);
  participants.value = parsePeople(objective.participantJson);
  ccPeople.value = parsePeople(objective.ccJson);
  showWrite.value = true;
}

/**
 * 🔴 权重合计不在这里阻断：同一父节点下权重之和为 100 是「最终态」要求，
 * 分批录入时暂时不满 100 是合法的。后端会拒「同一父下超 100」，由 notifyError 如实呈现。
 */
async function submitWrite(): Promise<void> {
  if (!form.title.trim()) {
    notifyWarn('请填写目标标题');
    return;
  }
  if (!form.ownerId) {
    notifyWarn('请选择负责人');
    return;
  }
  if (!form.cycleId) {
    notifyWarn('请选择所属周期');
    return;
  }
  const cmd: OkrObjectiveCmd = {
    cycleId: form.cycleId,
    parentId: form.parentId || TOP_PARENT_ID,
    title: form.title.trim(),
    description: form.description.trim() || undefined,
    ownerId: form.ownerId,
    deptId: form.deptId || undefined,
    weight: form.weight,
    objectiveType: form.objectiveType,
    isPublic: form.isPublic,
    sortOrder: form.sortOrder,
    // 编辑时总是提交完整附件数组，"[]" 表示用户把附件删光了，后端据此显式清空
    attachJson: serializeAttachments(attachFiles.value),
    // 参与人 / 抄送人同样整份覆盖："[]" 表示用户清空了名单
    participantJson: serializePeople(participants.value),
    ccJson: serializePeople(ccPeople.value)
  };
  submitting.value = true;
  try {
    if (editingId.value) {
      // 🔴 后端 update 是整行覆盖：可写列必须全量提交，漏带的列会被写成 null
      await updateObjective({ ...cmd, id: editingId.value });
      store.notifyWritten('目标已更新');
    } else {
      await createObjective(cmd);
      store.notifyWritten('目标已创建');
    }
    showWrite.value = false;
  } catch (error) {
    notifyError(error);
  } finally {
    submitting.value = false;
  }
}

/* ---------- 对齐关系：专用端点，updateObjective 改不了 parentId ---------- */

const acting = ref('');

async function runAction(id: string, action: () => Promise<unknown>, message: string): Promise<void> {
  if (acting.value) return;
  acting.value = id;
  try {
    await action();
    store.notifyWritten(message);
  } catch (error) {
    notifyError(error);
  } finally {
    acting.value = '';
  }
}

function handleUnlink(node: OkrObjectiveTreeNode): void {
  runAction(node.id, () => updateObjectiveParent(node.id, TOP_PARENT_ID), `已解除「${node.title}」的对齐`);
}

const showReparent = ref(false);
const reparentId = ref('');
const reparentParentId = ref('');
const reparentSaving = ref(false);

function handleReparent(node: OkrObjectiveTreeNode): void {
  reparentId.value = node.id;
  reparentParentId.value = node.parentId === TOP_PARENT_ID ? '' : node.parentId;
  showReparent.value = true;
}

const reparentTarget = computed(() => objectiveById(reparentId.value));

/** 传 '0' 就是解除对齐，与 unlink 走同一个端点，不再有两套写路径 */
async function submitReparent(): Promise<void> {
  const target = reparentTarget.value;
  if (!target) return;
  const nextParentId = reparentParentId.value || TOP_PARENT_ID;
  if (nextParentId === (target.parentId || TOP_PARENT_ID)) {
    notifyWarn('上级目标没有变化');
    return;
  }
  reparentSaving.value = true;
  try {
    await updateObjectiveParent(target.id, nextParentId);
    store.notifyWritten(nextParentId === TOP_PARENT_ID ? '已解除对齐' : '对齐关系已更新');
    showReparent.value = false;
  } catch (error) {
    notifyError(error);
  } finally {
    reparentSaving.value = false;
  }
}

/* ---------- 放弃 / 删除 ---------- */

const showAbandon = ref(false);
const abandonId = ref('');
const abandonReason = ref('');
const abandonSaving = ref(false);

const abandonTarget = computed(() => objectiveById(abandonId.value));

function openAbandon(objective: OkrObjective): void {
  abandonId.value = objective.id;
  abandonReason.value = '';
  showAbandon.value = true;
}

/** 后端 abandon 强制原因非空（要写进留痕），空串提交只会被拒，先在界面拦下 */
async function submitAbandon(): Promise<void> {
  const target = abandonTarget.value;
  if (!target) return;
  if (!abandonReason.value.trim()) {
    notifyWarn('放弃目标必须填写原因');
    return;
  }
  abandonSaving.value = true;
  try {
    await abandonObjective(target.id, abandonReason.value.trim());
    store.notifyWritten(`已放弃目标「${target.title}」`);
    showAbandon.value = false;
  } catch (error) {
    notifyError(error);
  } finally {
    abandonSaving.value = false;
  }
}

function handleRemove(objective: OkrObjective): void {
  runAction(objective.id, () => removeObjective(objective.id), `目标「${objective.title}」已删除`);
}

/* ---------- 派生统计 ---------- */

const krsByObjective = computed<Record<string, OkrKeyResult[]>>(() => {
  const map: Record<string, OkrKeyResult[]> = {};
  (krs.value ?? []).forEach(kr => {
    if (!map[kr.objectiveId]) map[kr.objectiveId] = [];
    map[kr.objectiveId].push(kr);
  });
  return map;
});

/** 汇总分（0-100）；null = 该目标下没有可评分的 KR，界面显示 -- 而不是伪造成 0 分 */
function scorePercentOf(objectiveId: string): number | null {
  const score = calcObjectiveScore(krsByObjective.value[objectiveId] ?? []);
  return score === null ? null : score * 100;
}

const rows = computed(() =>
  (objectives.value ?? []).map(objective => ({
    objective,
    krCount: (krsByObjective.value[objective.id] ?? []).length,
    score: scorePercentOf(objective.id)
  }))
);

const totalObjectives = computed(() => objectives.value?.length ?? 0);
const topCount = computed(
  () => (objectives.value ?? []).filter(o => !o.parentId || o.parentId === TOP_PARENT_ID).length
);
const totalKrs = computed(() => (krs.value ?? []).length);
const leafCount = computed(() => tree.value.filter(node => node.children.length === 0).length);

function goDetail(id: string): void {
  router.push({ path: '/okr/objective/detail', query: { id } });
}

/** 表格列：用 render 而非模板，避免卡片/表格两套结构重复写 KR 达成度 */
const columns = computed(() => [
  { title: '目标标题', key: 'title', minWidth: 220, ellipsis: { tooltip: true } },
  { title: '层级', key: 'level', width: 70, render: (row: OkrObjective) => `第 ${row.level} 级` },
  {
    title: '类型',
    key: 'objectiveType',
    width: 80,
    render: (row: OkrObjective) => (row.objectiveType ? KR_TYPE_LABEL[row.objectiveType] : PLACEHOLDER)
  },
  { title: '负责人', key: 'ownerName', width: 100, render: (row: OkrObjective) => row.ownerName ?? PLACEHOLDER },
  {
    title: 'KR',
    key: 'krCount',
    width: 70,
    render: (row: OkrObjective) => `${(krsByObjective.value[row.id] ?? []).length} 个`
  },
  {
    title: '汇总分',
    key: 'score',
    width: 170,
    render: (row: OkrObjective) =>
      h(KrWeightBar, {
        weight: (krsByObjective.value[row.id] ?? []).reduce((sum, kr) => sum + kr.weight, 0),
        achievement: scorePercentOf(row.id),
        compact: true
      })
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (row: OkrObjective) => h(StatusBadge, { status: row.status, size: 'tiny' })
  },
  {
    title: '操作',
    key: 'action',
    width: 200,
    render: (row: OkrObjective) =>
      h('div', { class: 'okr-row-actions' }, [
        h(NButton, { size: 'small', text: true, type: 'primary', onClick: () => goDetail(row.id) }, () => '详情'),
        h(NButton, { size: 'small', text: true, onClick: () => openEdit(row) }, () => '编辑'),
        h(
          NButton,
          {
            size: 'small',
            text: true,
            type: 'warning',
            disabled: row.status === 'abandoned',
            onClick: () => openAbandon(row)
          },
          () => '放弃'
        ),
        h(NButton, { size: 'small', text: true, type: 'error', onClick: () => handleRemove(row) }, () => '删除')
      ])
  }
]);

/**
 * 20261104-chenweihua:三视图切换（列表/树形/卡片），页面级 UI 状态不进 store ——
 * 只影响本页展示形态，切路由后回来重置为默认列表视图即可，不需要跨页面记忆。
 */
type ViewMode = 'list' | 'tree' | 'card';
const viewMode = ref<ViewMode>('list');

/** NRadioGroup 的 update:value 是 string|number，收窄回本页的三个视图名 */
function setViewMode(mode: string | number): void {
  viewMode.value = mode as ViewMode;
}

/** 清空上级 = 提升为顶层（'0'），与 unlink 同一语义，不给界面留两套「无上级」写法 */
function setReparentParent(value: string | null): void {
  reparentParentId.value = value ?? '';
}
</script>

<template>
  <div class="okr-page">
    <PageHeader
      title="目标管理"
      :description="`共 ${totalObjectives} 个目标 · 顶层 ${topCount} 个 · KR ${totalKrs} 个`"
    >
      <NSpace align="center">
        <NInput
          class="okr-page__search"
          :value="store.keyword"
          placeholder="搜索目标标题"
          clearable
          @update:value="store.setKeyword"
        />
        <NRadioGroup :value="viewMode" @update:value="setViewMode">
          <NRadioButton value="list">列表</NRadioButton>
          <NRadioButton value="tree">树形</NRadioButton>
          <NRadioButton value="card">卡片</NRadioButton>
        </NRadioGroup>
        <NButton type="primary" @click="openCreate()">+ 新建目标</NButton>
      </NSpace>
    </PageHeader>

    <section class="okr-page__stats">
      <StatCard label="目标总数" :value="String(totalObjectives)" />
      <StatCard label="顶层目标" :value="String(topCount)" hint="未对齐到任何上级" />
      <StatCard label="KR 总数" :value="String(totalKrs)" />
      <StatCard label="根节点无下级" :value="String(leafCount)" hint="需关注是否孤立" />
    </section>

    <SectionCard v-if="viewMode === 'tree'" title="组织对齐树" subtitle="描边颜色代表达成档位" :loading="loading">
      <AlignmentTree
        :nodes="tree"
        :krs-by-objective="krsByObjective"
        :max-level="5"
        :readonly="false"
        :on-select="(node: OkrObjectiveTreeNode) => goDetail(node.id)"
        @unlink="handleUnlink"
        @reparent="handleReparent"
        @add-child="(node: OkrObjectiveTreeNode) => openCreate(node.id)"
      />
    </SectionCard>

    <SectionCard
      v-else-if="viewMode === 'list'"
      title="目标列表"
      subtitle="汇总分由 KR 加权前端算，不落库"
      :loading="loading"
    >
      <NDataTable
        size="small"
        :bordered="false"
        :columns="columns"
        :data="objectives ?? []"
        :row-props="(row: OkrObjective) => ({ style: 'cursor: pointer', onClick: () => goDetail(row.id) })"
      />
      <EmptyState v-if="!loading && totalObjectives === 0" description="当前周期还没有目标" />
    </SectionCard>

    <SectionCard v-else title="目标卡片" subtitle="点击卡片查看详情" :loading="loading">
      <NGrid :cols="3" responsive="screen" :x-gap="16" :y-gap="16">
        <!--
          20261107-chenweihua: 卡片必须包在 NGridItem 里。
          Naive UI 的 NGrid 渲染时会丢弃 `type.__GRID_ITEM__ !== true` 的子节点，
          直接写 ObjectiveCard 会被静默过滤掉 —— 页面只剩一个空网格，且控制台没有任何报错。
        -->
        <NGridItem v-for="item in rows" :key="item.objective.id">
          <ObjectiveCard :objective="item.objective" :kr-count="item.krCount" :score="item.score" @click="goDetail" />
        </NGridItem>
      </NGrid>
      <EmptyState v-if="!loading && rows.length === 0" description="当前周期还没有目标" />
    </SectionCard>

    <!--
      20261104-chenweihua mode="modal"：新建目标是一次性填完的短表单，
      侧滑抽屉会挡住左侧的对齐树/列表，用户没法边看边填；居中弹框聚焦填写本身更合适。
      周期 / KR / 复盘三处仍走缺省的 drawer，不随本次改动。
    -->
    <OkrWriteDrawer
      :show="showWrite"
      mode="modal"
      width="1040px"
      :title="editingId ? '编辑目标' : '新建目标'"
      :submitting="submitting"
      @update:show="showWrite = $event"
      @submit="submitWrite"
    >
      <!--
        20261107-chenweihua：改为「标签在左、控件在右」的三列网格。
        纵向单列时一屏只能看到四五个字段，目标一共 9 个属性，用户要反复上下滚；
        三列能在一屏内填完，也保留了每列的完整标签（label-width 固定，列内控件对齐）。
      -->
      <NForm class="okr-page__write-form" label-placement="left" label-width="112" :show-feedback="false">
        <NGrid :cols="3" :x-gap="16" :y-gap="12">
          <!-- 标题是主字段，独占一行，避免长标题被压成一行省略号 -->
          <NGridItem :span="3">
            <NFormItem label="目标标题">
              <NInput
                :value="form.title"
                placeholder="一句话可衡量的目标，如「版本按期交付率达到 95%」"
                @update:value="form.title = $event"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="所属周期">
              <NSelect
                :value="form.cycleId"
                :options="writableCycles.map(c => ({ label: c.cycleName, value: c.id }))"
                :disabled="!!editingId"
                placeholder="已归档周期不可选"
                @update:value="form.cycleId = $event"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="负责人">
              <!-- 只读输入框只做回显，点击打开人员选择器（带组织树与搜索） -->
              <NInput
                class="okr-page__picker"
                :value="form.ownerName"
                placeholder="点击选择负责人"
                readonly
                @click="openUserSelector"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="类型">
              <NSelect :value="form.objectiveType" :options="typeOptions" @update:value="setObjectiveType" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="上级目标">
              <NSelect
                :value="form.parentId || null"
                :options="parentOptionsFor(editingId)"
                clearable
                filterable
                placeholder="留空表示顶层目标"
                @update:value="form.parentId = $event || ''"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="归属部门">
              <NInput
                class="okr-page__picker"
                :value="deptDisplayName"
                placeholder="留空则不限部门"
                readonly
                @click="openDeptSelector"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="权重（0-100）">
              <NInputNumber
                :value="form.weight"
                :min="0"
                :max="100"
                :step="5"
                class="okr-page__field"
                @update:value="form.weight = $event ?? 0"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="排序号">
              <NInputNumber
                :value="form.sortOrder"
                :min="0"
                class="okr-page__field"
                @update:value="form.sortOrder = $event ?? 0"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="对外公开">
              <NSwitch :value="form.isPublic === '1'" @update:value="form.isPublic = $event ? '1' : '0'" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="参与人">
              <!-- 20261107-chenweihua：多选人员选择器。参与人可新建该目标下的 KR -->
              <NInput
                class="okr-page__picker"
                :value="participantNames"
                placeholder="点击选择参与人（可多选）"
                readonly
                @click="openPeopleSelector('participant')"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem :span="3">
            <NFormItem label="抄送人">
              <!-- 抄送人只接收通知，不参与协作、不获得写权限 -->
              <NInput
                class="okr-page__picker"
                :value="ccNames"
                placeholder="点击选择抄送人（可多选）"
                readonly
                @click="openPeopleSelector('cc')"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem :span="3">
            <NFormItem label="目标描述">
              <NInput
                :value="form.description"
                type="textarea"
                :rows="3"
                placeholder="背景与衡量口径"
                @update:value="form.description = $event"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem :span="3">
            <NFormItem label="附件">
              <!-- 上传成功后文件信息随目标一起提交（attach_json），编辑时按 ossId/url 回显 -->
              <!-- 本项目 ESLint 禁带参 v-model，故拆成 :file-list + @update -->
              <FileUpload :file-list="attachFiles" :max="3" @update:file-list="attachFiles = $event" />
            </NFormItem>
          </NGridItem>
        </NGrid>
      </NForm>

      <!-- 人员 / 部门选择器：z-index 必须盖过外层 1040px 弹框（naive 默认 1200 会被压住） -->
      <UserSelector ref="userSelectorRef" :limit="1" :z-index="4000" @confirm="handleUserConfirm" />
      <!-- 参与人 / 抄送人共用：limit=0 表示不限人数 -->
      <UserSelector ref="peopleSelectorRef" :limit="0" :z-index="4000" @confirm="handlePeopleConfirm" />
      <DeptSelectorModal
        :visible="showDeptSelector"
        :model-value="deptSelected"
        :single="true"
        :z-index="4000"
        @update:visible="showDeptSelector = $event"
        @update:model-value="deptSelected = $event"
        @confirm="handleDeptConfirm"
      />
    </OkrWriteDrawer>

    <NModal
      :show="showReparent"
      preset="card"
      title="修改对齐"
      class="okr-page__dialog"
      @update:show="showReparent = $event"
    >
      <p class="okr-page__dialog-hint">
        换上级会同步重算本节点及其全部下级的层级；新父的下级权重合计若已超 100，后端会拒绝并给出原因。
      </p>
      <NSelect
        :value="reparentParentId || null"
        :options="parentOptionsFor(reparentTarget?.id ?? '')"
        clearable
        filterable
        placeholder="留空 = 提升为顶层目标"
        @update:value="setReparentParent"
      />
      <NSpace justify="end" class="okr-page__dialog-actions">
        <NButton size="small" @click="showReparent = false">取消</NButton>
        <NButton size="small" type="primary" :loading="reparentSaving" @click="submitReparent">保存</NButton>
      </NSpace>
    </NModal>

    <NModal
      :show="showAbandon"
      preset="card"
      title="放弃目标"
      class="okr-page__dialog"
      @update:show="showAbandon = $event"
    >
      <p class="okr-page__dialog-hint">放弃后该目标只读，不可再编辑或打卡；原因会写入变更留痕，不能空着提交。</p>
      <NInput
        :value="abandonReason"
        type="textarea"
        :rows="3"
        placeholder="必填：为什么放弃"
        @update:value="abandonReason = $event"
      />
      <NSpace justify="end" class="okr-page__dialog-actions">
        <NButton size="small" @click="showAbandon = false">取消</NButton>
        <NButton size="small" type="warning" :loading="abandonSaving" @click="submitAbandon">确认放弃</NButton>
      </NSpace>
    </NModal>
  </div>
</template>

<style scoped>
.okr-page {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-gap);
  /* 20261107-chenweihua:四周间距交给布局层 page-host（p-16px）统一注入，
     本页根元素不再叠加 24px，避免内容区出现内外两层留白 */
  padding: 0;
  font-family: var(--okr-font-family);
  min-height: 100%;
}

.okr-page__search {
  width: 240px;
}

.okr-page__field {
  width: 100%;
}

/* 只读输入框即选择器入口：给手型光标，否则用户不知道能点 */
.okr-page__picker {
  width: 100%;
  cursor: pointer;
}

/*
 * 20261104-chenweihua 新建目标表单的纵向间距
 * :show-feedback="false" 关掉了 Naive UI 的校验反馈区，而默认那点字段间距正是由这块
 * 固定高度的反馈区撑出来的 —— 实测关掉后 N 个 NFormItem 相邻间隙全是 0px、上下贴死。
 * 这里用 flex gap 把节奏显式补回来，比 margin-bottom 少一条 last-child 归零规则。
 */
.okr-page__write-form {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-gap);
}

.okr-page__stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--okr-space-gap);
}

.okr-page__dialog {
  width: 420px;
}

.okr-page__dialog-hint {
  margin: 0 0 var(--okr-space-field);
  font-size: 12px;
  line-height: var(--okr-font-micro-line);
  color: var(--okr-text-tertiary);
}

.okr-page__dialog-actions {
  margin-top: var(--okr-space-gap);
}

:deep(.okr-row-actions) {
  display: flex;
  align-items: center;
  gap: var(--okr-space-inline);
}
</style>
