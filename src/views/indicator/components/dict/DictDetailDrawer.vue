<script setup lang="ts">
/**
 * 指标在线动态监测 — 指标字典详情抽屉（FR-DICT-06）
 * 依赖：naive-ui NDescriptions / NDataTable
 * 被依赖：dict.vue
 */
import { computed, h } from 'vue';
import { NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { IndicatorCaliber, IndicatorRow } from '@/types/api/indicator';
import { fmtNum } from '../../utils';

const props = defineProps<{ show: boolean; row: IndicatorRow | null }>();

const emit = defineEmits<{ 'update:show': [value: boolean] }>();

const t = computed(() => props.row?.tech);
const calibers = computed(() => props.row?.calibers ?? []);

function text(value: string | number | null | undefined) {
  return value === null || value === undefined || value === '' ? '--' : String(value);
}

function tag(label: string, type: 'success' | 'info' | 'warning' | 'default') {
  return h(NTag, { size: 'small', type, bordered: false }, { default: () => label });
}

const caliberColumns: DataTableColumns<IndicatorCaliber> = [
  {
    title: '口径名称',
    key: 'name',
    minWidth: 140,
    render: row =>
      h('div', { class: 'im-ddetail__caliber' }, [h('span', row.name), row.isDefault ? tag('默认', 'info') : null])
  },
  { title: '默认', key: 'isDefault', width: 70, align: 'center', render: row => (row.isDefault ? '✓' : '--') },
  {
    title: '启用',
    key: 'enabled',
    width: 80,
    align: 'center',
    render: row => (row.enabled ? tag('启用', 'success') : tag('停用', 'default'))
  },
  {
    title: '已接入',
    key: 'ingested',
    width: 90,
    align: 'center',
    render: row => (row.ingested ? tag('已接入', 'success') : tag('未接入', 'default'))
  },
  { title: '说明', key: 'note', minWidth: 160, render: row => text(row.note) }
];

function caliberNote(c: IndicatorCaliber) {
  const tail = c.isDefault ? '一致' : '存在差异，使用时须注明口径';
  return `${c.note || '无特有说明'}；统计范围与集团统一口径${tail}`;
}
</script>

<template>
  <NDrawer :show="show" :width="620" @update:show="emit('update:show', $event)">
    <NDrawerContent v-if="row" :title="`指标详情 · ${row.name}`" closable>
      <NDivider title-placement="left">基本信息</NDivider>
      <NDescriptions :column="2" label-placement="left" bordered size="small">
        <NDescriptionsItem label="指标名称">{{ text(row.name) }}</NDescriptionsItem>
        <NDescriptionsItem label="指标编码">{{ text(row.code) }}</NDescriptionsItem>
        <NDescriptionsItem label="指标域">{{ text(row.domain) }}</NDescriptionsItem>
        <NDescriptionsItem label="计量单位">{{ text(row.unit) }}</NDescriptionsItem>
        <NDescriptionsItem label="指标类型">{{ row.kind === 'rate' ? '率指标' : '量指标' }}</NDescriptionsItem>
        <NDescriptionsItem label="指标方向">
          {{ row.dir > 0 ? '正向（越大越好）' : '负向（越小越好）' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="管理部门">{{ text(row.dept) }}</NDescriptionsItem>
        <NDescriptionsItem label="监测周期">{{ text(row.cycle) }}</NDescriptionsItem>
        <NDescriptionsItem label="数据来源">{{ text(row.source) }}</NDescriptionsItem>
        <NDescriptionsItem label="年度目标值">{{ fmtNum(row.target, row.precision) }} {{ row.unit }}</NDescriptionsItem>
        <NDescriptionsItem label="指标状态">
          <NTag size="small" :type="row.status === '启用' ? 'success' : 'default'" :bordered="false">
            {{ row.status }}
          </NTag>
        </NDescriptionsItem>
        <NDescriptionsItem label="监测状态">
          <NTag size="small" :type="row.monitorStatus === '监测中' ? 'info' : 'default'" :bordered="false">
            {{ row.monitorStatus }}
          </NTag>
        </NDescriptionsItem>
        <NDescriptionsItem label="接入状态">
          <NTag size="small" :type="row.ingestStatus === '已接入' ? 'success' : 'default'" :bordered="false">
            {{ row.ingestStatus }}
          </NTag>
        </NDescriptionsItem>
        <NDescriptionsItem label="监测层级">{{ text(row.levels) }}</NDescriptionsItem>
        <NDescriptionsItem label="首次出数">{{ text(row.firstOut) }}</NDescriptionsItem>
        <NDescriptionsItem label="小数精度">{{ row.precision }} 位</NDescriptionsItem>
        <NDescriptionsItem label="指标定义" :span="2">{{ text(row.definition) }}</NDescriptionsItem>
        <NDescriptionsItem label="计算公式" :span="2">{{ text(row.formula) }}</NDescriptionsItem>
      </NDescriptions>

      <NDivider title-placement="left">通用技术属性</NDivider>
      <NDescriptions :column="2" label-placement="left" bordered size="small">
        <NDescriptionsItem label="平台指标编码">{{ text(t?.platformCode) }}</NDescriptionsItem>
        <NDescriptionsItem label="指标属性">{{ text(t?.attr) }}</NDescriptionsItem>
        <NDescriptionsItem label="是否个性化">{{ text(t?.personal) }}</NDescriptionsItem>
        <NDescriptionsItem label="数值类型">{{ text(t?.valueType) }}</NDescriptionsItem>
        <NDescriptionsItem label="监测周期">{{ text(t?.monitorCycle) }}</NDescriptionsItem>
        <NDescriptionsItem label="最小周期">{{ text(t?.minCycle) }}</NDescriptionsItem>
        <NDescriptionsItem label="源系统">{{ text(t?.srcSystem) }}</NDescriptionsItem>
        <NDescriptionsItem label="源单位">{{ text(t?.srcUnit) }}</NDescriptionsItem>
        <NDescriptionsItem label="采集方式">{{ text(t?.sourceWay) }}</NDescriptionsItem>
        <NDescriptionsItem label="刷新范围">{{ text(t?.refreshRange) }}</NDescriptionsItem>
        <NDescriptionsItem label="下发频率">{{ text(t?.dispatchFreq) }}</NDescriptionsItem>
        <NDescriptionsItem label="适用板块">{{ row.boards.join('、') || '--' }}</NDescriptionsItem>
        <NDescriptionsItem label="同比公式" :span="2">{{ text(t?.yoyFormula) }}</NDescriptionsItem>
        <NDescriptionsItem label="环比公式" :span="2">{{ text(t?.momFormula) }}</NDescriptionsItem>
        <NDescriptionsItem label="偏差公式" :span="2">{{ text(t?.devFormula) }}</NDescriptionsItem>
      </NDescriptions>

      <NDivider title-placement="left">口径列表（{{ calibers.length }}）</NDivider>
      <NDataTable :columns="caliberColumns" :data="calibers" :bordered="false" size="small">
        <template #empty>
          <NEmpty description="该指标暂无口径" />
        </template>
      </NDataTable>

      <NDivider title-placement="left">口径特有信息</NDivider>
      <NDescriptions :column="1" label-placement="left" bordered size="small">
        <NDescriptionsItem v-for="c in calibers" :key="c.name" :label="c.name">
          {{ caliberNote(c) }}
        </NDescriptionsItem>
      </NDescriptions>
      <NEmpty v-if="!calibers.length" description="该指标暂无口径特有信息" />
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
:deep(.im-ddetail__caliber) {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 6px;
}
</style>
