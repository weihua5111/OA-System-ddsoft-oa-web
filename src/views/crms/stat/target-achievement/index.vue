<script setup lang="ts">
/**
 * 目标达成统计
 *
 * 20261028-chenweihua：Axure 原型里的《新增客户》《新增商机》不是两张表单，
 * 而是同一张「目标达成统计」页的两个页签状态 —— 两张原型的页签行、筛选行、柱状图、
 * 汇总导出行、明细表完全一致，只有高亮的页签不同。
 * 所以这里按一张页 + 五个页签实现，页签顺序照原型：成交金额 / 回款金额 / 新增客户 / 新增商机 / 跟进次数。
 *
 * <p>20261028-chenweihua：数据取自业绩目标接口 `/crm/target/list`（fe_crm_target）——
 * 后端没有「按月聚合的目标达成」端点（进度总表 BP-01 的通用报表端点覆盖的是 reportKey 机制），
 * 但目标表本身就带 metric / period / year / month / target_count / achieved_count，
 * 按月聚合只是把它们加起来 —— 口径写在本页的说明条里，不另编一套数。
 *
 * <p>20261028-chenweihua：「回款金额」页签后端没有对应口径（fe_crm_target.metric 枚举只有
 * 成交金额 / 新增客户 / 新增商机 / 跟进次数），该页签如实给空态并写明缺哪个能力，
 * 不用别的指标顶替 —— 顶替出来的完成率是假的，比没有数据更糟。
 */
import { computed, onMounted, ref } from 'vue';
import { crmTargetApi } from '@/service/api/crms';
import { useAuth } from '@/hooks/business/auth';
import type { CrmTarget, CrmTargetMetric, CrmTargetQuery } from '@/types/api/crms';
import { MARKETING_PERMS } from '@/views/crms/marketing/perms';
import { STAT_PERMS } from '@/views/crms/stat/perms';
import { statYearOptions } from '@/views/crms/stat/report/analysisFilters';
import { fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import TargetAchievementChart from './components/TargetAchievementChart.vue';
import TargetAchievementDetail from './components/TargetAchievementDetail.vue';
import { aggregateByMonth } from './targetAggregation';
import type { TargetAchievementRow } from './targetAggregation';
import { TARGET_TABS, getTargetTab } from './targetTabs';

defineOptions({ name: 'CrmStatTargetAchievement' });

const { hasAuth } = useAuth();

/** 页面级权限：统计查看 */
const canView = computed(() => hasAuth(STAT_PERMS.view.code));

/**
 * 数据级权限：业绩目标列表。
 *
 * 20261028-chenweihua：本页的数据源在业绩目标域，那条接口额外要求 crm:target:list ——
 * 权限码从业绩目标域的 perms.ts 引（不写字面量，也不另立一份常量）。
 */
const canReadTarget = computed(() => hasAuth(MARKETING_PERMS.target.list.code));

/** 当前页签 */
const activeTab = ref<string>('newCustomer');
/** 年份 */
const year = ref<number>(new Date().getFullYear());
/** 部门 */
const deptId = ref<string | null>(null);
/**
 * 人员筛选。
 *
 * 20261029-chenweihua：原型把「选择人员」标成「人员选择组件/多选」，
 * 但后端 ownerId 只吃单值 —— 多选没法下发，做成多选就成一个筛不动的假控件。
 * 这里保持单选，选项一次取全、检索在本地做。
 */
const ownerId = ref<string | null>(null);
/** 目标记录 */
const targetRows = ref<CrmTarget[]>([]);
/** 加载中 */
const loading = ref(false);
/** 人员选项 */
const userOptions = ref<CrmPickerOption[]>([]);
/** 部门检索词 */
const deptKeyword = ref('');
/** 人员检索词 */
const userKeyword = ref('');

/** 当前页签定义 */
const currentTab = computed(() => getTargetTab(activeTab.value));

/** 年份选项（近 5 年，含今年） */
const yearOptions = computed(() => statYearOptions());

/** 部门选项：从人员选项推导（本仓没有部门选择器接口） */
const allDeptOptions = computed<CrmPickerOption[]>(() => {
  const map = new Map<string, CrmPickerOption>();
  userOptions.value.forEach(item => {
    if (!item.deptId || !item.deptName) return;
    if (!map.has(item.deptId)) map.set(item.deptId, { label: item.deptName, value: item.deptId });
  });
  return [...map.values()];
});

/**
 * 按关键字过滤下拉选项。
 *
 * 20261028-chenweihua：选项一次拉全，检索在本地做 ——
 * 逐字发请求会把人员选择器接口打满，而且快慢取决于后端，用户会觉得下拉在卡。
 */
function filterOptions(options: CrmPickerOption[], keyword: string): CrmPickerOption[] {
  const word = keyword.trim().toLowerCase();
  if (!word) return options;
  return options.filter(item => item.label.toLowerCase().includes(word));
}

/** 部门下拉选项 */
const deptOptions = computed(() => filterOptions(allDeptOptions.value, deptKeyword.value));

/** 人员下拉选项 */
const userSelectOptions = computed(() => filterOptions(userOptions.value, userKeyword.value));

/** 按月聚合后的达成数据 */
const achievementRows = computed<TargetAchievementRow[]>(() =>
  aggregateByMonth(targetRows.value, currentTab.value.valueType, year.value)
);

/** 后端缺该口径时的说明 */
const missingNote = computed(() => currentTab.value.missingNote ?? '');

/** 空态文案：后端没这个口径与这一年没数据，两种说法不一样 */
const emptyText = computed(() => {
  if (!currentTab.value.metric) return '后端暂无「回款金额」目标口径';
  return `${year.value} 年暂无目标数据`;
});

/** 导出文件名（带上页签，五个页签导出的文件不会互相覆盖） */
const fileNameBase = computed(() => `目标达成统计-${currentTab.value.label}`);

/**
 * 口径说明。
 *
 * 20261028-chenweihua：这张表的「完成值」取的是目标表上已达成两列的快照，
 * 后端目前没有回填这两列的统计作业 —— 新录入的目标完成值是 0。
 * 不写清楚会被当成「这个目标一条都没完成」。
 *
 * <p>20261029-chenweihua：补上 BP 编号 —— 统计域缺的口径统一挂在 BP-01 通用报表端点下，
 * 提示条要能让人直接查到后端要补什么。
 */
const caliberNote =
  '按月统计：只统计月度目标（季度 / 年度目标不在本表口径内）；' +
  '完成值取业绩目标表的已达成快照，后端暂无回填作业（BP-01 通用报表端点），新录入的目标完成值为 0。';

/**
 * 页面提示条文案。
 *
 * 20261029-chenweihua：口径说明与后端缺口合成一条 ——
 * 两条提示条叠在一起时，真正要紧的那条（后端缺哪个口径）会被上面那条盖过去。
 */
const noticeText = computed(() => (missingNote.value ? `${caliberNote} ${missingNote.value}` : caliberNote));

/** 提示条类型：这一页签有后端缺口时用 warning 提级 */
const noticeType = computed(() => (missingNote.value ? 'warning' : 'info'));

/**
 * 查询条件。
 *
 * 20261028-chenweihua：没选的筛选项不下发 —— 空值会被拼成 `deptId=` 发给后端，
 * 看着像「按空部门过滤」，实际含义全靠后端猜。
 */
function buildQuery(metric: CrmTargetMetric): CrmTargetQuery {
  const query: CrmTargetQuery = { metric, period: 'month', year: year.value };
  if (deptId.value) query.deptId = deptId.value;
  if (ownerId.value) query.ownerId = ownerId.value;
  return query;
}

/** 取数 */
async function loadData(): Promise<void> {
  const metric = currentTab.value.metric;
  if (!metric) {
    targetRows.value = [];
    return;
  }
  loading.value = true;
  try {
    targetRows.value = await crmTargetApi.list(buildQuery(metric));
  } catch {
    // 20261028-chenweihua：请求层已把失败冒到全局提示；这里保留原数据不塞空数组，
    // 免得把「查询失败」显示成「没有数据」。
  } finally {
    loading.value = false;
  }
}

/** 查询 */
function handleSearch(): void {
  loadData().catch(() => undefined);
}

/** 重置：年份回到今年，部门与人员清空 */
function handleReset(): void {
  year.value = new Date().getFullYear();
  deptId.value = null;
  ownerId.value = null;
  deptKeyword.value = '';
  userKeyword.value = '';
  loadData().catch(() => undefined);
}

/**
 * 切页签：换指标就是换数据源，重新取数。
 *
 * 20261028-chenweihua：先把旧指标的数据清掉 —— 不清的话新页签的图例会配上上一个指标的数据，
 * 看上去像是这个指标的数据画错了。
 */
function handleTabChange(value: string): void {
  activeTab.value = value;
  targetRows.value = [];
  loadData().catch(() => undefined);
}

/** 选部门 */
function handleDeptChange(value: string | null): void {
  deptId.value = value;
  deptKeyword.value = '';
}

/** 选人员 */
function handleUserChange(value: string | null): void {
  ownerId.value = value;
  userKeyword.value = '';
}

onMounted(() => {
  fetchCrmUserOptions()
    .then(options => {
      userOptions.value = options;
    })
    .catch(() => undefined);
  loadData().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell title="目标达成统计" description="按月看业绩目标与实际完成情况">
    <NAlert v-if="!canView" type="warning" :bordered="false">
      当前账号没有查看统计数据的权限（{{ STAT_PERMS.view.code }}）。
    </NAlert>

    <NAlert v-else-if="!canReadTarget" type="warning" :bordered="false">
      当前账号没有业绩目标查看权限（{{ MARKETING_PERMS.target.list.code }}），本页取不到目标数据。
    </NAlert>

    <template v-else>
      <!-- 页签行：原型五个页签，切页签即切指标 -->
      <NTabs :value="activeTab" type="line" class="crm-target__tabs" @update:value="handleTabChange">
        <NTabPane v-for="tab in TARGET_TABS" :key="tab.key" :name="tab.key">
          <template #tab>{{ tab.label }}</template>
        </NTabPane>
      </NTabs>

      <!-- 筛选行：年份 / 选择部门 / 选择人员 / 查询 / 重置 -->
      <div class="crm-target__filter crm-filter-row">
        <NSelect
          :value="year"
          :options="yearOptions"
          class="crm-target__control"
          @update:value="(v: number) => (year = v)"
        />
        <NSelect
          :value="deptId"
          :options="deptOptions"
          filterable
          remote
          clearable
          placeholder="选择部门"
          class="crm-target__control"
          @search="(v: string) => (deptKeyword = v)"
          @update:value="handleDeptChange"
        />
        <NSelect
          :value="ownerId"
          :options="userSelectOptions"
          filterable
          remote
          clearable
          placeholder="选择人员"
          class="crm-target__control"
          @search="(v: string) => (userKeyword = v)"
          @update:value="handleUserChange"
        />
        <NButton type="primary" :loading="loading" @click="handleSearch">
          <template #icon>
            <span>🔍</span>
          </template>
          查询
        </NButton>
        <NButton @click="handleReset">
          <template #icon>
            <span>⟳</span>
          </template>
          重置
        </NButton>
      </div>

      <!-- 口径说明与后端缺口合成一条提示 -->
      <NAlert :type="noticeType" :bordered="false" class="crm-target__notice">
        {{ noticeText }}
      </NAlert>

      <!-- 柱状图 -->
      <TargetAchievementChart
        :rows="achievementRows"
        :year="year"
        :target-title="currentTab.targetTitle"
        :achieved-title="currentTab.achievedTitle"
        :empty-text="emptyText"
      />

      <!-- 汇总 + 导出 + 明细表 -->
      <TargetAchievementDetail
        :rows="achievementRows"
        :value-type="currentTab.valueType"
        :target-title="currentTab.targetTitle"
        :achieved-title="currentTab.achievedTitle"
        :file-name-base="fileNameBase"
        :loading="loading"
        :empty-text="emptyText"
      />
    </template>
  </CrmPageShell>
</template>

<style scoped>
.crm-target__tabs {
  margin-bottom: 8px;
}

.crm-target__filter {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.crm-target__control {
  width: 180px;
}

.crm-target__notice {
  margin-bottom: 12px;
}
</style>
