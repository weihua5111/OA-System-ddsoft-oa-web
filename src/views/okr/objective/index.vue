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
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  abandonObjective,
  fetchCycles,
  fetchKeyResults,
  fetchObjectives,
  fetchTeams,
  removeObjective,
  updateObjectiveParent
} from '@/service/api/okr';
import { useOkrStore } from '@/store/modules/okr';
import SectionCard from '@/views/okr/components/SectionCard.vue';
import StatCard from '@/views/okr/components/StatCard.vue';
import AlignmentTree from '@/views/okr/components/AlignmentTree.vue';
import ObjectiveWriteForm from '@/views/okr/components/ObjectiveWriteForm.vue';
import PageHeader from '@/views/okr/components/PageHeader.vue';
import EmptyState from '@/views/okr/components/EmptyState.vue';
import ObjectiveCard from '@/views/okr/components/ObjectiveCard.vue';
import { useOkrPage } from '@/views/okr/composables/useOkrPage';
import { createObjectiveColumns } from '@/views/okr/composables/objectiveColumns';
import { calcObjectiveScore } from '@/views/okr/utils/score';
import { TOP_PARENT_ID, buildObjectiveTree, collectSubtreeIds } from '@/views/okr/utils/tree';
import { notifyError, notifyWarn } from '@/views/okr/utils/notify';
import type { OkrKeyResult, OkrObjective } from '@/types/api/okr';
import type { OkrObjectiveTreeNode } from '@/views/okr/utils/tree';

const router = useRouter();
const store = useOkrStore();

// 🔴 目标与 KR 都按 store.query 过滤（当前周期 + 当前部门 + 关键词）：
// 汇总分、权重、对齐树都是「这个周期这支队伍」的口径，跨周期混算会得出没人认的分
const { data: objectives, loading } = useOkrPage(fetchObjectives);
const { data: krs } = useOkrPage(fetchKeyResults);
const { data: cycles } = useOkrPage(() => fetchCycles());
const { data: teams } = useOkrPage(() => fetchTeams());

/* ---------- 选项 ---------- */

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
/**
 * 20261108-chenweihua：表单本体抽到 `ObjectiveWriteForm.vue`，
 * 与超级表单实例的「目标」tab 共用同一份（避免两套字段与校验口径漂移）。
 * 这里只保留「打开哪个对象」的编排状态。
 */
const editingObjective = ref<OkrObjective | null>(null);
/** 新建时的默认上级（对齐树里「加子目标」用） */
const writeParentId = ref('');

/**
 * 20261108-chenweihua：表单本体（字段、选择器、校验、提交）已整体移到
 * `ObjectiveWriteForm.vue`，与超级表单实例的「目标」tab 共用同一份。
 * 本页只负责「打开哪个对象」与「保存后刷新」。
 */
function openCreate(parentId = ''): void {
  editingObjective.value = null;
  writeParentId.value = parentId;
  showWrite.value = true;
}

function openEdit(objective: OkrObjective): void {
  editingObjective.value = objective;
  writeParentId.value = '';
  showWrite.value = true;
}

/**
 * 表单保存成功：新建与编辑都要提示并让列表重取（store.notifyWritten 会 bump version）。
 * <p>
 * 目标 ID 本页用不到（列表是按 store 条件重取的），但事件签名里保留它，
 * 便于调用方将来需要按 ID 做局部刷新时不必再改组件契约。
 */
function handleWriteSaved(_objectiveId: string): void {
  store.notifyWritten(editingObjective.value ? '目标已更新' : '目标已创建');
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
const columns = computed(() =>
  createObjectiveColumns({
    krCountOf: row => (krsByObjective.value[row.id] ?? []).length,
    scoreOf: row => scorePercentOf(row.id),
    weightOf: row => (krsByObjective.value[row.id] ?? []).reduce((sum, kr) => sum + kr.weight, 0),
    actions: {
      onDetail: row => goDetail(row.id),
      onEdit: openEdit,
      onAbandon: openAbandon,
      onRemove: handleRemove
    }
  })
);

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

/**
 * 20261113-chenweihua：三个视图共用同一张区块卡，标题与副标题跟着 viewMode 走。
 * 原先列表 / 树形 / 卡片各写一张 SectionCard，工具条放进任意一张都会在另外两个视图里消失，
 * 合并成一张后操作区只需写一次（见模板里的 extra 插槽）。
 */
const SECTION_COPY: Record<ViewMode, { title: string; subtitle: string }> = {
  list: { title: '目标列表', subtitle: '汇总分由 KR 加权前端算，不落库' },
  tree: { title: '组织对齐树', subtitle: '描边颜色代表达成档位' },
  card: { title: '目标卡片', subtitle: '点击卡片查看详情' }
};

const sectionCopy = computed(() => SECTION_COPY[viewMode.value]);

/** 清空上级 = 提升为顶层（'0'），与 unlink 同一语义，不给界面留两套「无上级」写法 */
function setReparentParent(value: string | null): void {
  reparentParentId.value = value ?? '';
}
</script>

<template>
  <div class="okr-page">
    <!--
      20261113-chenweihua：页头单行模式，只留标题与统计说明；
      搜索 / 视图切换 / 新建目标下移到区块卡头部右侧，见下方 SectionCard 的 extra 插槽。
    -->
    <PageHeader
      title="目标管理"
      :description="`共 ${totalObjectives} 个目标 · 顶层 ${topCount} 个 · KR ${totalKrs} 个`"
      inline
    />

    <section class="okr-page__stats">
      <StatCard label="目标总数" :value="String(totalObjectives)" />
      <StatCard label="顶层目标" :value="String(topCount)" hint="未对齐到任何上级" />
      <StatCard label="KR 总数" :value="String(totalKrs)" />
      <StatCard label="根节点无下级" :value="String(leafCount)" hint="需关注是否孤立" />
    </section>

    <!--
      20261113-chenweihua：三视图合并成一张区块卡，标题/副标题取自 sectionCopy，
      搜索 / 视图切换 / 新建目标走 extra 插槽，与区块标题同一行靠右。
      插槽内容在本页作用域编译，.okr-page__search 等 scoped 样式仍然生效。
    -->
    <SectionCard :title="sectionCopy.title" :subtitle="sectionCopy.subtitle" :loading="loading">
      <template #extra>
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
      </template>

      <AlignmentTree
        v-if="viewMode === 'tree'"
        :nodes="tree"
        :krs-by-objective="krsByObjective"
        :max-level="5"
        :readonly="false"
        :on-select="(node: OkrObjectiveTreeNode) => goDetail(node.id)"
        @unlink="handleUnlink"
        @reparent="handleReparent"
        @add-child="(node: OkrObjectiveTreeNode) => openCreate(node.id)"
      />

      <template v-else-if="viewMode === 'list'">
        <NDataTable
          size="small"
          :bordered="false"
          :columns="columns"
          :data="objectives ?? []"
          :row-props="
            (row: OkrObjective) => ({
              style: 'cursor: pointer',
              onClick: () => goDetail(row.id)
            })
          "
        />
        <EmptyState v-if="!loading && totalObjectives === 0" description="当前周期还没有目标" />
      </template>

      <template v-else>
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
      </template>
    </SectionCard>

    <!--
      20261108-chenweihua：新建 / 编辑目标的表单本体已抽到 `ObjectiveWriteForm.vue`，
      与超级表单实例的「目标」tab 共用同一份 —— 两边各写一套必然漂移。
      本页只提供数据（周期、团队、上级候选）与保存后的刷新。
    -->
    <ObjectiveWriteForm
      :show="showWrite"
      :objective="editingObjective"
      :cycles="cycles ?? []"
      :teams="teams ?? []"
      :parent-options="parentOptionsFor(editingObjective?.id ?? '')"
      :default-cycle-id="store.cycleId"
      :default-dept-id="store.deptId"
      :initial-parent-id="writeParentId"
      @update:show="showWrite = $event"
      @saved="handleWriteSaved"
    />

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
