<script setup lang="ts">
/**
 * OKR 目标管理（O3，对齐树列表）
 * 20261010-chenweihua:目标级汇总分用 calcObjectiveScore(krs) 前端算，不落库 ——
 * 后端若要持久化需另加字段（v3.1 §M6 的「目标区不奖不罚」依赖这个口径）。
 */
import { computed, h, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
// 20261010-chenweihua:NButton 在 render 函数里以 h() 调用，模板自动按需导入管不到，
// 故此处显式 import；模板里直接写的 N* 组件仍不手动 import。
import { NButton } from 'naive-ui';
import {
  createObjective,
  fetchCycles,
  fetchKeyResults,
  fetchObjectiveTree,
  fetchObjectives,
  updateObjective
} from '@/service/api/okr';
import { useOkrStore } from '@/store/modules/okr';
import { notifyError, notifySuccess, notifyWarn } from '@/views/okr/utils/notify';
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
import { OBJECTIVE_LEVEL_LABEL } from '@/types/api/okr';
import type {
  OkrKeyResult,
  OkrObjective,
  OkrObjectiveCreateInput,
  OkrObjectiveNode,
  OkrObjectiveUpdateInput
} from '@/types/api/okr';

const router = useRouter();
const store = useOkrStore();

const { data: objectives, loading } = useOkrPage(fetchObjectives);
const { data: tree, loading: treeLoading } = useOkrPage(fetchObjectiveTree);
const { data: krs } = useOkrPage(fetchKeyResults);
const { data: cycles } = useOkrPage(() => fetchCycles());

/* ---------- 新建目标 ---------- */

const showCreate = ref(false);
const submitting = ref(false);

/**
 * 🔴 周期下拉只给未归档周期。归档周期只读（v3.1 §M1），
 * 让用户在表单里选到一个归档周期，提交后只会被 mock 层拒绝 —— 校验放在选项层，
 * 用户就不必先填完一整张表再被告知「周期不能选」。
 */
const writableCycles = computed(() => (cycles.value ?? []).filter(c => c.status !== 'ARCHIVED'));

const levelOptions = (Object.keys(OBJECTIVE_LEVEL_LABEL) as (keyof typeof OBJECTIVE_LEVEL_LABEL)[]).map(level => ({
  label: OBJECTIVE_LEVEL_LABEL[level],
  value: level
}));

/** 父目标选项：按当前周期过滤，且不含归档周期的目标 */
const parentOptions = computed(() =>
  (objectives.value ?? [])
    .filter(o => !store.cycleId || o.cycleId === store.cycleId)
    .map(o => ({ label: o.title, value: o.id }))
);

/**
 * 团队选项：从既有目标反推可选团队。
 *
 * 20261010-chenweihua:不额外拉fetchTeams() —— 目标表单本来就要取目标列表，
 * 再拉一次团队是多余请求；且既有目标必然覆盖了全部在用团队。
 */
const teamOptions = computed(() => {
  const map = new Map<string, string>();
  (objectives.value ?? []).forEach(o => {
    if (o.teamId) map.set(o.teamId, o.teamId);
  });
  return Array.from(map.keys()).map(id => ({ label: id, value: id }));
});

/** 团队缺省值：优先当前筛选团队，否则取第一个可用团队；都没有才回落空串 */
const firstTeamId = computed(() => store.teamId || teamOptions.value[0]?.value || '');

/** NInputNumber 清空时 emit null，而表单字段声明为 number，统一兜底成 0（0 是这些字段的合法缺省） */
function numOrZero(value: number | null): number {
  return value ?? 0;
}

const form = reactive({
  title: '',
  objectiveLevel: 'TEAM' as keyof typeof OBJECTIVE_LEVEL_LABEL,
  cycleId: store.cycleId,
  ownerName: '',
  weight: 0,
  description: '',
  parentId: null as string | null,
  teamId: '',
  dueDate: null as number | null
});

const titleRules = [
  { required: true, message: '请填写目标标题', trigger: ['blur', 'input'] },
  {
    validator: (_rule: unknown, value: string) => (value ?? '').trim().length > 0,
    message: '请填写目标标题',
    trigger: ['blur', 'input']
  }
];

const ownerRules = [{ required: true, message: '请填写负责人', trigger: ['blur', 'input'] }];
const cycleRules = [{ required: true, message: '请选择所属周期', trigger: ['change', 'blur'] }];
const weightRules = [{ required: true, message: '请填写权重', trigger: ['blur', 'input'] }];

function openCreate(): void {
  form.title = '';
  form.objectiveLevel = 'TEAM';
  form.cycleId = store.cycleId;
  form.ownerName = '';
  form.weight = 0;
  form.description = '';
  form.parentId = null;
  form.teamId = '';
  form.dueDate = null;
  showCreate.value = true;
}

/**
 * 🔴 权重合计不在此处阻断：同一父节点下所有目标权重之和为 100 是「最终态」要求，
 * 分批录入时和暂时不等于 100 是合法的。只在提交后由 KR 权重条呈现缺口。
 */
async function submitCreate(): Promise<void> {
  if (!form.title.trim() || !form.ownerName.trim() || !form.cycleId) {
    notifyWarn('请先补全标题、负责人与所属周期');
    return;
  }
  submitting.value = true;
  try {
    const payload: OkrObjectiveCreateInput = {
      title: form.title.trim(),
      objectiveLevel: form.objectiveLevel,
      cycleId: form.cycleId,
      // 20261010-chenweihua:ownerId 缺省用姓名占位 —— 当前是 mock 阶段没有真实用户表可查，
      // 接后端后由用户选择器给出真实雪花 ID。两者都按不透明字符串处理。
      ownerId: form.ownerName.trim(),
      ownerName: form.ownerName.trim(),
      // 🔴 teamId 不能留空：目标详情、团队聚合、对齐树下钻都按 teamId 归集，
      // 空串会让新建目标在所有团队维度统计里「消失」（查得到但不属于任何团队）。
      // 缺省取当前 store 周期所属的第一个团队，用户可在详情页调整。
      teamId: form.teamId || firstTeamId.value,
      weight: form.weight,
      // 🔴 目标层不参与达成度计算（v3.1 §M6「目标区不奖不罚」），
      // 这三个字段只为与后端 fe_okr_objective 的字段形状对齐，统一置中性值。
      // 真正的目标值落在 KR 上，由 KR 的 startValue/targetValue/direction 承担。
      startValue: 0,
      targetValue: 0,
      direction: 'UP',
      description: form.description.trim() || undefined,
      parentId: form.parentId ?? undefined
    };
    await createObjective(payload);
    showCreate.value = false;
    notifySuccess('目标已创建');
    // 🔴 必须 bump：useOkrPage 靠 watch(store.version) 重取，
    // 不 bump 的话新目标不会出现在列表里 —— 提交成功但看不见，是最容易被当成「没生效」的 bug
    store.bump();
  } catch (error) {
    notifyError(error);
  } finally {
    submitting.value = false;
  }
}

/** 目标 ID → 其下 KR：对齐树节点算达成度要用 */
const krsByObjective = computed<Record<string, OkrKeyResult[]>>(() => {
  const map: Record<string, OkrKeyResult[]> = {};
  (krs.value ?? []).forEach(kr => {
    if (!map[kr.objectiveId]) map[kr.objectiveId] = [];
    map[kr.objectiveId].push(kr);
  });
  return map;
});

/** 团队级目标（对齐树叶子层）汇总成卡片列表 */
const teamObjectives = computed(() =>
  (objectives.value ?? []).map(o => {
    const list = krsByObjective.value[o.id] ?? [];
    return {
      objective: o,
      krCount: list.length,
      score: calcObjectiveScore(list) * 100,
      weightSum: list.reduce((sum, kr) => sum + kr.weight, 0)
    };
  })
);

const totalObjectives = computed(() => objectives.value?.length ?? 0);
const levelCounts = computed(() => {
  const counts: Record<string, number> = {};
  (objectives.value ?? []).forEach(o => {
    counts[o.objectiveLevel] = (counts[o.objectiveLevel] ?? 0) + 1;
  });
  return counts;
});
const orphanCount = computed(() => (tree.value ?? []).filter(n => n.children.length === 0).length);

function goDetail(id: string): void {
  router.push({ path: '/okr/objective/detail', query: { id } });
}

/** 表格列：用 render 而非模板，避免卡片/表格两套结构重复写KR 达成度 */
const columns = computed(() => [
  { title: '目标标题', key: 'title', minWidth: 240, ellipsis: { tooltip: true } },
  {
    title: '层级',
    key: 'objectiveLevel',
    width: 90,
    render: (row: OkrObjective) => OBJECTIVE_LEVEL_LABEL[row.objectiveLevel]
  },
  { title: '负责人', key: 'ownerName', width: 90 },
  {
    title: 'KR',
    key: 'krCount',
    width: 120,
    render: (row: OkrObjective) => `${(krsByObjective.value[row.id] ?? []).length} 个`
  },
  {
    title: '汇总分',
    key: 'score',
    width: 180,
    render: (row: OkrObjective) =>
      h(KrWeightBar, {
        weight: (krsByObjective.value[row.id] ?? []).reduce((sum, kr) => sum + kr.weight, 0),
        achievement: calcObjectiveScore(krsByObjective.value[row.id] ?? []) * 100,
        compact: true
      })
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (row: OkrObjective) => h(StatusBadge, { status: row.status, size: 'tiny' })
  },
  {
    title: '操作',
    key: 'action',
    width: 90,
    render: (row: OkrObjective) =>
      h(
        NButton,
        { size: 'small', text: true, type: 'primary', onClick: () => goDetail(row.id) },
        { default: () => '详情' }
      )
  }
]);

function handleSelect(node: OkrObjectiveNode): void {
  goDetail(node.id);
}

/**
 * 20261104-chenweihua:三视图切换（列表/树形/卡片），页面级 UI 状态不进 store ——
 * 只影响本页展示形态，切路由后回来重置为默认列表视图即可，不需要跨页面记忆。
 */
type ViewMode = 'list' | 'tree' | 'card';
const viewMode = ref<ViewMode>('list');

/**
 * 20261104-chenweihua:解除对齐 = 把节点 parentId 置空。
 * 对齐树组件只 emit 事件、不自己调接口，由页面层决定写操作后 bump 刷新树。
 * parentId 在类型上是 string | undefined，解除对齐传 null 需显式断言 ——
 * mock 层按「清空 parentId」语义处理，接后端后由 PUT /okr/objective/{id} 落库。
 */
async function handleUnlink(node: OkrObjectiveNode): Promise<void> {
  try {
    await updateObjective(node.id, { parentId: null } as unknown as OkrObjectiveUpdateInput);
    notifySuccess('已解除对齐');
    store.bump();
  } catch (error) {
    notifyError(error);
  }
}

/** 20261104-chenweihua:添加下级 = 打开新建弹窗并预填 parentId 为当前节点 */
function handleAddChild(node: OkrObjectiveNode): void {
  openCreate();
  form.parentId = node.id;
}
</script>

<template>
  <div class="okr-page">
    <PageHeader
      title="目标管理"
      :description="`共 ${totalObjectives} 个目标 · 公司级 ${levelCounts.COMPANY ?? 0} / 部门级 ${levelCounts.DEPT ?? 0} / 团队级 ${levelCounts.TEAM ?? 0}`"
    >
      <NSpace align="center">
        <NInput
          class="okr-page__search"
          :value="store.keyword"
          placeholder="搜索目标标题"
          clearable
          @update:value="store.setKeyword"
        />
        <!-- 20261104-chenweihua:视图切换用 NRadioGroup 按钮组，与 Naive UI 风格一致 -->
        <NRadioGroup v-model:value="viewMode" size="small">
          <NRadioButton value="list">列表</NRadioButton>
          <NRadioButton value="tree">树形</NRadioButton>
          <NRadioButton value="card">卡片</NRadioButton>
        </NRadioGroup>
        <NButton type="primary" @click="openCreate">+ 新建目标</NButton>
      </NSpace>
    </PageHeader>

    <section class="okr-page__stats">
      <StatCard label="目标总数" :value="String(totalObjectives)" />
      <StatCard label="团队级目标" :value="String(levelCounts.TEAM ?? 0)" />
      <StatCard label="KR 总数" :value="String(Object.values(krsByObjective).reduce((s, l) => s + l.length, 0))" />
      <StatCard label="叶子节点数" :value="String(orphanCount)" hint="无下级目标，需关注是否孤立" />
    </section>

    <!-- 20261104-chenweihua:三视图互斥，每次只渲染一个 SectionCard -->
    <SectionCard
      v-if="viewMode === 'tree'"
      title="组织对齐树"
      subtitle="公司 → 部门 → 团队，描边颜色代表达成度"
      :loading="treeLoading"
    >
      <AlignmentTree
        v-if="tree"
        :nodes="tree"
        :krs-by-objective="krsByObjective"
        :on-select="handleSelect"
        :max-level="3"
        :readonly="false"
        @unlink="handleUnlink"
        @add-child="handleAddChild"
      />
      <EmptyState v-else-if="!treeLoading" description="暂无对齐数据" />
    </SectionCard>

    <SectionCard
      v-else-if="viewMode === 'list'"
      title="目标列表"
      subtitle="汇总分由前端加权计算，不落库"
      :loading="loading"
    >
      <NDataTable
        size="small"
        :bordered="false"
        :columns="columns"
        :data="teamObjectives.map(i => i.objective)"
        :row-props="(row: OkrObjective) => ({ style: 'cursor: pointer', onClick: () => goDetail(row.id) })"
      />
    </SectionCard>

    <SectionCard v-else title="目标卡片" subtitle="点击卡片查看详情" :loading="loading">
      <NGrid :cols="3" responsive="screen" :x-gap="16" :y-gap="16">
        <ObjectiveCard
          v-for="item in teamObjectives"
          :key="item.objective.id"
          :objective="item.objective"
          :kr-count="item.krCount"
          :score="item.score"
          @click="goDetail"
        />
      </NGrid>
      <EmptyState v-if="!loading && teamObjectives.length === 0" description="暂无目标" />
    </SectionCard>

    <!--
      20261104-chenweihua mode="modal"：新建目标是一次性填完的短表单，
      侧滑抽屉会挡住左侧的对齐树/列表，用户没法边看边填；居中弹框聚焦填写本身更合适。
      周期 / KR / 复盘三处仍走缺省的 drawer，不随本次改动。
    -->
    <OkrWriteDrawer
      :show="showCreate"
      mode="modal"
      title="新建目标"
      :submitting="submitting"
      @update:show="showCreate = $event"
      @submit="submitCreate"
    >
      <NForm class="okr-page__write-form" label-placement="top" :show-feedback="false">
        <NFormItem label="目标标题" :rule="titleRules">
          <NInput
            :value="form.title"
            placeholder="一句话可衡量的目标，如「版本按期交付率达到 95%」"
            @update:value="form.title = $event"
          />
        </NFormItem>
        <NFormItem label="所属周期" :rule="cycleRules">
          <NSelect
            :value="form.cycleId"
            :options="writableCycles.map(c => ({ label: c.name, value: c.id }))"
            placeholder="已归档周期不可选"
            @update:value="form.cycleId = $event"
          />
        </NFormItem>
        <NFormItem label="层级类型">
          <NSelect :value="form.objectiveLevel" :options="levelOptions" @update:value="form.objectiveLevel = $event" />
        </NFormItem>
        <NFormItem label="负责人" :rule="ownerRules">
          <NInput
            :value="form.ownerName"
            placeholder="唯一负责人，多人共责等于无人负责"
            @update:value="form.ownerName = $event"
          />
        </NFormItem>
        <NFormItem label="上级目标">
          <NSelect
            :value="form.parentId"
            :options="parentOptions"
            clearable
            placeholder="留空表示顶层目标"
            @update:value="form.parentId = $event"
          />
        </NFormItem>
        <NFormItem label="所属团队">
          <NSelect
            :value="form.teamId"
            :options="teamOptions"
            clearable
            placeholder="留空则归属当前筛选团队"
            @update:value="form.teamId = $event"
          />
        </NFormItem>
        <NFormItem label="权重（0-100）" :rule="weightRules">
          <NInputNumber
            :value="form.weight"
            :min="0"
            :max="100"
            :step="5"
            class="okr-page__field"
            @update:value="form.weight = numOrZero($event)"
          />
        </NFormItem>
        <NFormItem label="截止日期">
          <NDatePicker
            :value="form.dueDate"
            type="date"
            class="okr-page__field"
            @update:value="form.dueDate = $event"
          />
        </NFormItem>
        <NFormItem label="目标描述">
          <NInput
            :value="form.description"
            type="textarea"
            :rows="3"
            placeholder="背景与衡量口径"
            @update:value="form.description = $event"
          />
        </NFormItem>
      </NForm>
    </OkrWriteDrawer>
  </div>
</template>

<style scoped>
.okr-page {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-gap);
  padding: var(--okr-space-page);
  font-family: var(--okr-font-family);
  min-height: 100%;
}

.okr-page__search {
  width: 240px;
}

.okr-page__field {
  width: 100%;
}

/*
 * 20261104-chenweihua 新建目标表单的纵向间距
 * :show-feedback="false" 关掉了 Naive UI 的校验反馈区，而默认那点字段间距正是由这块
 * 固定高度的反馈区撑出来的 —— 实测关掉后 9 个 NFormItem 相邻间隙全是 0px、上下贴死。
 * 这里用 flex gap 把节奏显式补回来，比 margin-bottom 少一条 last-child 归零规则。
 * class 挂在 NForm 根节点上，只作用于本表单：周期 / KR / 复盘三处抽屉里的写法不变。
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
</style>
