<script setup lang="ts">
// 20261115-chenweihua：变更台账（FR-CORE-28）。全模块 logChange 留痕的只读投影：
// 员工/字段关键字/时间范围筛选 + exportRows 导出；最新在前便于追溯。
// 页面级守卫 hrCan(CHANGELOG_VIEW)（blacklist.vue 先例），无权限渲染空态；
// P0 无台账专属导出码，可见即可导出（与黑名单「可见即可维护」同口径）。
// 前后值按现状展示：台账本身已授权可见，且敏感写入方（如黑名单）留痕前已自行掩码。
// 依赖：demo/store、demo/hr-io、core/perms、共享组件。被依赖：/hr/core/change-log 路由。
import { computed, ref } from 'vue';
import type { HrChangeLog } from '@/types/api/hr/core';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import { hdb, pushToast } from '../demo/store';
import { exportRows } from '../demo/hr-io';
import { HR_PERMS, hrCan } from './perms';

const canView = computed(() => hrCan(HR_PERMS.CHANGELOG_VIEW));

// 20261115-chenweihua：entity 是写入方约定的机器码，展示层统一翻译；未收录的码原样兜底，
// 后续模块新增留痕不致显示空白。
const ENTITY_LABEL: Record<string, string> = {
  employee: '员工',
  doc: '单据',
  contract: '合同',
  certificate: '证照',
  blacklist: '黑名单',
  talent: '人才',
  headcount: '编制',
  jobLevel: '职级',
  education: '教育经历',
  workExp: '工作履历',
  family: '家庭成员'
};
function objectText(r: HrChangeLog): string {
  return `${ENTITY_LABEL[r.entity] ?? r.entity}·${r.entityName}`;
}

const userFilter = ref<string | null>(null);
const fieldKeyword = ref('');
const timeRange = ref<[string, string] | null>(null);
// 员工下拉只列台账里出现过的员工，避免 200 人全量噪音（contract.vue 同口径）。
const userOptions = computed(() => {
  const ids = new Set(hdb.changeLogs.map(l => l.entityId));
  return hdb.employees.filter(e => ids.has(e.id)).map(e => ({ label: `${e.name}（${e.employeeNo}）`, value: e.id }));
});
const filtered = computed(() => {
  const kw = fieldKeyword.value.trim().toLowerCase();
  const range = timeRange.value;
  const rows = hdb.changeLogs.filter(l => {
    if (userFilter.value && l.entityId !== userFilter.value) return false;
    if (kw && !l.field.toLowerCase().includes(kw)) return false;
    if (range) {
      // time 为本地 'YYYY-MM-DD HH:mm:ss'（R16），取日历日与范围闭区间比较。
      const day = l.time.slice(0, 10);
      if (day < range[0] || day > range[1]) return false;
    }
    return true;
  });
  // 台账最新在前：time 字典序即时间序（本地时间戳定长补零），倒序不改原数组。
  return rows.sort((a, b) => b.time.localeCompare(a.time));
});
// 20261115-chenweihua：计数与导出统一消费引擎 filtered（含关键字过滤），与分页条同源（R23）。
const tableRef = ref<InstanceType<typeof HrCrudTable>>();
const visibleRows = computed(() => tableRef.value?.filtered ?? filtered.value);

const columns = [
  { key: 'time', title: '时间', width: 160 },
  { key: 'entityName', title: '对象', width: 150, render: (r: HrChangeLog) => objectText(r) },
  { key: 'field', title: '字段', width: 130 },
  { key: 'before', title: '前值' },
  { key: 'after', title: '后值' },
  { key: 'sourceDoc', title: '来源单据', width: 130, render: (r: HrChangeLog) => r.sourceDoc || '—' },
  { key: 'operator', title: '操作人', width: 90 }
];

async function onExport(): Promise<void> {
  const cols = [
    { key: 'time', title: '时间' },
    { key: 'object', title: '对象' },
    { key: 'field', title: '字段' },
    { key: 'before', title: '前值' },
    { key: 'after', title: '后值' },
    { key: 'sourceDoc', title: '来源单据' },
    { key: 'operator', title: '操作人' }
  ];
  // 导出与页面同展示口径：对象翻译、来源单据空值占位；前后值原样（调用方已脱敏）。
  const rows = visibleRows.value.map((l: HrChangeLog) => ({
    ...l,
    object: objectText(l),
    sourceDoc: l.sourceDoc || '—'
  }));
  await exportRows(rows, cols, '变更台账');
  pushToast('success', `已导出 ${rows.length} 条`);
}

defineExpose({ userFilter, fieldKeyword, timeRange, onExport });
</script>

<template>
  <HrPage title="变更台账">
    <template v-if="canView">
      <div class="hr-changelog__filters">
        <NSelect
          :value="userFilter"
          :options="userOptions"
          placeholder="员工"
          filterable
          clearable
          size="small"
          class="hr-changelog__user"
          @update:value="(v: string | null) => (userFilter = v)"
        />
        <NInput
          :value="fieldKeyword"
          placeholder="字段关键字"
          clearable
          size="small"
          class="hr-changelog__field"
          @update:value="(v: string) => (fieldKeyword = v)"
        />
        <NDatePicker
          :formatted-value="timeRange"
          type="daterange"
          value-format="yyyy-MM-dd"
          clearable
          size="small"
          class="hr-changelog__range"
          @update:formatted-value="(v: [string, string] | null) => (timeRange = v)"
        />
        <span class="hr-changelog__total">共 {{ visibleRows.length }} 条</span>
      </div>
      <HrCrudTable
        ref="tableRef"
        :rows="filtered"
        :columns="columns"
        :search-keys="['entityName', 'field', 'before', 'after', 'operator', 'sourceDoc']"
      >
        <template #toolbar>
          <NButton size="small" @click="onExport">导出</NButton>
        </template>
      </HrCrudTable>
    </template>
    <div v-else class="hr-changelog__denied">
      <NEmpty description="无权限查看" />
    </div>
  </HrPage>
</template>

<style scoped>
.hr-changelog__filters {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
}
.hr-changelog__user {
  width: 200px;
}
.hr-changelog__field {
  width: 160px;
}
.hr-changelog__range {
  width: 260px;
}
.hr-changelog__total {
  font-size: 12px;
  opacity: 0.7;
}
.hr-changelog__denied {
  min-height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
