<script setup lang="ts">
/**
 * 20261108-chenweihua：超级表单实例详情页的「目标」tab
 * <p>
 * 不自建表格与表单，全部复用 OKR 域的既有件：
 * <ul>
 *   <li>列：{@code okr/composables/objectiveColumns.ts} 的列工厂（与目标管理页同一套列）；</li>
 *   <li>新建 / 编辑：{@code okr/components/ObjectiveWriteForm.vue}（目标管理页用的同一个表单）；</li>
 *   <li>数据：超级表单域的实例过滤接口，只显示在本实例内新建的目标。</li>
 * </ul>
 * 汇总分这一列的数据来源与目标管理页不同：管理页本地有 KR 明细可算，
 * 实例 tab 只有实例接口返回的行（KR 数与达成度由后端聚合给出），故走列工厂的回调。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NInput, NSpace, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  fetchDeleteSuperFormRecords,
  fetchLinkSuperFormRecord,
  fetchSuperFormRecordPage
} from '@/service/api/superForm';
import { fetchCycles, fetchObjectiveById, fetchTeams } from '@/service/api/okr';
import { requestErrorText, settleRequest } from '@/utils/info';
import { createObjectiveColumns } from '@/views/okr/composables/objectiveColumns';
import ObjectiveWriteForm from '@/views/okr/components/ObjectiveWriteForm.vue';
import type { OkrCycle, OkrObjective, OkrTeam } from '@/types/api/okr';
import type { SuperFormPendingRecord } from './superFormPendingRecords';

/**
 * 实例接口返回的目标行：在目标 VO 基础上多了两个聚合字段。
 * <p>
 * 后端用子查询按目标聚合出「KR 数」与「KR 达成度均值」，
 * 这两个值不在目标实体里（实体只有目标自身的 progress），故在此扩展。
 */
type InstanceObjectiveRow = OkrObjective & {
  /** 该目标下未删除的 KR 数量 */
  krCount?: number;
  /** KR 达成度均值（0-100） */
  achievement?: number | null;
};

const props = defineProps<{
  /** 实例 ID */
  instanceId: string;
  /**
   * 20261109-chenweihua：草稿模式（新建实例时）。
   * <p>
   * 实例还不存在，目标建好后没法立刻挂到实例上（关联表要 instance_id），
   * 于是先把目标记在本地，等实例创建成功后再补挂关联。
   */
  draft?: boolean;
}>();

const emit = defineEmits<{
  /** 草稿模式下待关联的记录发生变化 */
  (e: 'pending-change', records: SuperFormPendingRecord[]): void;
}>();

defineOptions({ name: 'SuperFormGoalTab' });

const router = useRouter();
const message = useMessage();

/* 数据 */

const rawRows = ref<Record<string, unknown>[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = ref(20);
const loading = ref(false);

/**
 * 20261109-chenweihua：草稿模式的本地缓存。
 * <p>
 * 目标表单保存后只回调 ID（{@code ObjectiveWriteForm} 的 saved 事件），没有整行数据，
 * 20261217-chenweihua：新建完先按这个 ID 回查一次目标详情再入表，
 * 否则表格里除了标题占位以外全是空列（层级 / 类型 / 负责人 / 状态），看着像没建出来。
 */
const draftObjectives = ref<OkrObjective[]>([]);
const pendingRecords = ref<SuperFormPendingRecord[]>([]);

/** 表单要用的周期与团队选项（目标管理页同源） */
const cycles = ref<OkrCycle[]>([]);
const teams = ref<OkrTeam[]>([]);

/* 搜索 */

/**
 * 20261108-chenweihua：目标 tab 支持按标题与负责人搜索（浏览器批注 8）。
 * <p>
 * 标题走后端的 keyword（后端 goal 的关键词列就是 title / objective_no），
 * 翻页依然准确；负责人只有姓名（后端按 owner_id 批量补了 ownerName），
 * 没有「按姓名反查 ID」的接口，所以在前端按当前页的行过滤 —— 实例内的目标量很小，
 * 这个口径够用；分页总数仍以标题条件为准。
 */
const keyword = ref('');
const ownerKeyword = ref('');

function handleSearch() {
  pageNum.value = 1;
  loadRows();
}

async function loadRows() {
  if (props.draft) {
    rawRows.value = [];
    total.value = draftObjectives.value.length;
    return;
  }
  loading.value = true;
  try {
    const { data, error } = await fetchSuperFormRecordPage(props.instanceId, {
      bizType: 'goal',
      page: pageNum.value,
      limit: pageSize.value,
      keyword: keyword.value.trim() || undefined
    });
    if (error) {
      message.error(error.message || '数据加载失败');
      return;
    }
    rawRows.value = data?.rows ?? [];
    total.value = data?.total ?? 0;
  } catch {
    // 业务失败会被请求封装 re-throw，落到这里；不接住的话界面停在上一批数据且没有任何提示
    message.error('数据加载失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 后端行 → OkrObjective 契约。
 * <p>
 * 实例过滤接口返回的就是目标的 VO（负责人姓名由后端批量补齐，KR 数与达成度由子查询聚合），
 * 这里只把主键统一成字符串：后端 id 是数字型字符串化下发的，
 * 而列工厂与移出接口都按字符串 ID 处理。
 */
const objectives = computed<InstanceObjectiveRow[]>(() => {
  // 20261109-chenweihua：草稿模式直接用本地缓存的目标
  if (props.draft) return draftObjectives.value as InstanceObjectiveRow[];
  return rawRows.value
    .map(row => ({
      ...(row as unknown as InstanceObjectiveRow),
      id: String(row.id ?? '')
    }))
    .filter(row => {
      const owner = ownerKeyword.value.trim();
      if (!owner) return true;
      const ownerName = String((row as unknown as Record<string, unknown>).ownerName ?? '');
      return ownerName.includes(owner);
    });
});

/* 新建 / 编辑 */

const writeVisible = ref(false);
/** 正在编辑的目标（null 表示新建） */
const editingObjective = ref<OkrObjective | null>(null);
/**
 * 本次打开是「新建」还是「编辑」。
 * <p>
 * 只有新建才需要补挂实例关联：编辑的是本来就挂在实例上的目标，再挂一次会重复。
 */
const isCreating = ref(false);

function openCreate() {
  editingObjective.value = null;
  isCreating.value = true;
  writeVisible.value = true;
}

function openEdit(row: OkrObjective) {
  editingObjective.value = row;
  isCreating.value = false;
  writeVisible.value = true;
}

/**
 * 20261217-chenweihua：草稿页签新建完目标后按 ID 取回整行。
 * <p>
 * 创建表单只回一个 ID，直接拼占位行入表的话，除了标题以外的列（层级 / 类型 / 负责人 / KR / 状态）
 * 都是空的，可目标本身已经建出来了 —— 这里补一次详情查询，把真实字段填进表格。
 * 查不到（接口异常）就退回占位行：这条待关联记录必须还在表里，否则点确定时就把它漏掉了。
 */
async function resolveDraftObjective(objectiveId: string): Promise<OkrObjective> {
  const fallback = { id: String(objectiveId), title: '新建目标（保存后关联到实例）' } as OkrObjective;
  try {
    // OKR 域这层接口失败是抛异常（不返回 error 字段），出参按 ApiResult 取 data
    const res = await fetchObjectiveById(objectiveId);
    return res.data ? ({ ...res.data, id: String(objectiveId) } as OkrObjective) : fallback;
  } catch {
    return fallback;
  }
}

/**
 * 表单保存成功：新建时把新目标补挂到本实例上。
 * <p>
 * 20261108-chenweihua：实例 tab 的「新建」走的是 OKR 域自己的创建接口，
 * 目标保存成功之后才知道业务 ID，只能事后补挂一条实例关联。
 */
async function onSaved(objectiveId: string) {
  // 20261109-chenweihua：草稿模式只记本地缓存 + 待关联，等实例建好后再补挂
  if (props.draft) {
    if (objectiveId) {
      draftObjectives.value = [...draftObjectives.value, await resolveDraftObjective(objectiveId)];
      pendingRecords.value = [...pendingRecords.value, { bizType: 'goal', bizId: String(objectiveId) }];
      emit('pending-change', pendingRecords.value);
    }
    isCreating.value = false;
    await loadRows();
    return;
  }
  if (isCreating.value && objectiveId) {
    // settleRequest：业务失败会被请求封装 re-throw，只判 error 是死分支
    const result = await settleRequest(() => fetchLinkSuperFormRecord(props.instanceId, 'goal', String(objectiveId)));
    if (!result.ok) {
      message.error(requestErrorText(result.error, '关联到实例失败'));
    }
  }
  isCreating.value = false;
  await loadRows();
}

/* 列表 */

/**
 * 移出实例：只解除关联，目标本身保留。
 * <p>
 * 20261108-chenweihua：实例里移除一个目标不等于这个目标该从系统里消失，
 * 目标可能还被别处引用，所以走「解除关联」而不是「删除目标」。
 */
async function unlink(row: OkrObjective) {
  // 20261109-chenweihua：草稿模式下「移出」= 从本地缓存里删掉（实例都还没有，谈不上关联）
  if (props.draft) {
    draftObjectives.value = draftObjectives.value.filter(item => String(item.id) !== String(row.id));
    pendingRecords.value = pendingRecords.value.filter(item => item.bizId !== String(row.id));
    emit('pending-change', pendingRecords.value);
    message.success('已移除');
    return;
  }
  const result = await settleRequest(() => fetchDeleteSuperFormRecords(props.instanceId, 'goal', [row.id]));
  if (!result.ok) {
    message.error(requestErrorText(result.error, '移出失败'));
    return;
  }
  message.success('已移出实例');
  await loadRows();
}

const columns = computed<DataTableColumns<OkrObjective>>(() =>
  createObjectiveColumns({
    // 实例接口不返回 KR 明细，只给聚合后的 KR 数与达成度
    krCountOf: row => Number(row.krCount ?? 0),
    scoreOf: row => (row.achievement === null || row.achievement === undefined ? null : Number(row.achievement)),
    // 20261108-chenweihua：文字按钮间距加大（浏览器批注）——
    // 目标管理页的间距来自它自己的 scoped 样式，实例 tab 用不到，这里自己给一份
    actionStyle: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: '12px'
    },
    actions: {
      // 详情在新窗口打开：不覆盖当前窗口（实例页还留着上下文，切走就没了）
      onDetail: row => {
        const { href } = router.resolve({ path: '/okr/objective/detail', query: { id: row.id } });
        window.open(href, '_blank', 'noopener');
      },
      onEdit: openEdit,
      // 「移出实例」只解关联，不删目标本身
      onUnlink: unlink
    }
  })
);

function handlePageChange(page: number) {
  pageNum.value = page;
  loadRows();
}

function handlePageSizeChange(size: number) {
  pageSize.value = size;
  pageNum.value = 1;
  loadRows();
}

/** 表单需要的周期 / 团队选项：与目标管理页同源，取不到时表单里下拉为空但不影响其它字段 */
async function loadOptions() {
  const [cycleRes, teamRes] = await Promise.all([fetchCycles(), fetchTeams()]);
  cycles.value = cycleRes.data ?? [];
  teams.value = teamRes.data ?? [];
}

watch(
  () => props.instanceId,
  () => {
    pageNum.value = 1;
    loadRows();
  }
);

onMounted(() => {
  loadRows();
  loadOptions();
});

/**
 * 20261108-chenweihua：把「新建」暴露出去（按钮本体在 tab 头部行的右上角）。
 */
defineExpose({ openCreate });
</script>

<template>
  <div class="super-form-goal-tab">
    <!--
20261108-chenweihua：浏览器批注 5 —— 标题 / 负责人 / 搜索在左，「新建目标」在右，
         两者同一行（放在表格上方的独立 flex 行，窄屏时按钮仍落在表格右侧可见区内）
-->
    <div class="tab-header">
      <NSpace :size="12" align="center" class="tab-header__search">
        <NInput
          :value="keyword"
          placeholder="目标标题"
          clearable
          style="width: 200px"
          @update:value="keyword = $event"
          @keyup.enter="handleSearch"
        />
        <NInput
          :value="ownerKeyword"
          placeholder="负责人"
          clearable
          style="width: 160px"
          @update:value="ownerKeyword = $event"
          @keyup.enter="handleSearch"
        />
        <NButton size="small" type="info" @click="handleSearch">搜索</NButton>
      </NSpace>
      <NButton size="small" type="primary" class="tab-header__action" @click="openCreate">新建目标</NButton>
    </div>

    <div class="tab-content">
      <NDataTable
        flex-height
        :columns="columns"
        :data="objectives"
        :row-key="row => row.id"
        :loading="loading"
        :pagination="{
          page: pageNum,
          pageSize,
          itemCount: total,
          showSizePicker: true,
          pageSizes: [10, 20, 50]
        }"
        :scroll-x="1200"
        remote
        @update:page="handlePageChange"
        @update:page-size="handlePageSizeChange"
      />
    </div>

    <!-- 新建 / 编辑：OKR 域原目标表单（受控显隐） -->
    <ObjectiveWriteForm
      :show="writeVisible"
      :objective="editingObjective"
      :cycles="cycles"
      :teams="teams"
      @update:show="writeVisible = $event"
      @saved="onSaved"
    />
  </div>
</template>

<style scoped>
.super-form-goal-tab {
  width: 100%;
  /* 20261108-chenweihua：撑满固定高度的内容区，头部行固定、表格在内容区里滚动 */
  height: 100%;
  display: flex;
  flex-direction: column;
}
/*
 20261108-chenweihua：tab 头部行 —— 左边搜索条件，右边「新建目标」固定不缩（靠右）。
   放在表格上方的独立 flex 行里，窄屏时按钮仍落在表格右侧可见区内。
*/
.tab-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
  width: 100%;
  min-width: 0;
  flex: 0 0 auto;
}
.tab-header__search {
  flex: 1 1 auto;
  min-width: 0;
}
.tab-header__action {
  flex: 0 0 auto;
}
/*
20261108-chenweihua：表格区 —— 表格撑满内容区，底部只留 8px（浏览器批注：底部不要那么大的间距）。
   flex-height 让 naive 表格自己把表体撑满并内部滚动。
*/
.tab-content {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  padding-bottom: 8px;
  overflow: hidden;
}
.tab-content :deep(.n-data-table) {
  flex: 1 1 auto;
  min-height: 0;
}
</style>
