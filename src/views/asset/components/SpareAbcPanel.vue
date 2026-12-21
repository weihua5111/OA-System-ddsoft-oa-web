<script setup lang="ts">
// 20261220-chenweihua：备件 ABC 分析面板（按当前库存金额汇总 A/B/C 品种数、金额占比与管理策略）。
// 依赖：naive-ui、demo/index、components/cell。被依赖：spare.vue。
// 约束：只读展示，分类口径与备件档案 abc 字段一致；不改数据。
import { computed } from 'vue';
import { type DataTableColumns } from 'naive-ui';
import { fmtMoney } from '../demo';
import { type TagTone, moneyCell, numCell, tagCell, toneFrom } from './cell';

interface AbcRow {
  abc: string;
  stockValue: number;
}

const props = defineProps<{ rows: AbcRow[] }>();
defineOptions({ name: 'SpareAbcPanel' });

const abcTone: Record<string, TagTone> = { A: 'error', B: 'warning', C: 'default' };
const abcStrategy: Record<string, string> = {
  A: '精确预测 · 连续盘点 · 严格安全库存',
  B: '定期检查 · 定量订货',
  C: '简化管理 · 双仓法'
};

const abcRows = computed(() => {
  const total = props.rows.reduce((s, r) => s + r.stockValue, 0);
  return (['A', 'B', 'C'] as const).map(cls => {
    const list = props.rows.filter(r => r.abc === cls);
    const value = list.reduce((s, r) => s + r.stockValue, 0);
    return {
      abc: cls,
      kinds: list.length,
      kindRatio: props.rows.length ? (list.length / props.rows.length) * 100 : 0,
      value,
      valueRatio: total ? (value / total) * 100 : 0,
      strategy: abcStrategy[cls]
    };
  });
});

const abcColumns: DataTableColumns<any> = [
  { title: '类别', key: 'abc', width: 88, render: (r: any) => tagCell(`${r.abc} 类`, toneFrom(abcTone, r.abc)) },
  { title: '品种数', key: 'kinds', width: 96, render: (r: any) => numCell(r.kinds) },
  { title: '品种占比', key: 'kindRatio', width: 110, render: (r: any) => `${r.kindRatio.toFixed(1)}%` },
  { title: '库存金额', key: 'value', width: 130, render: (r: any) => moneyCell(fmtMoney(r.value)) },
  { title: '金额占比', key: 'valueRatio', width: 110, render: (r: any) => `${r.valueRatio.toFixed(1)}%` },
  { title: '管理策略', key: 'strategy', minWidth: 240 }
];
</script>

<template>
  <NDataTable size="small" :bordered="false" :columns="abcColumns" :data="abcRows" :row-key="(r: any) => r.abc" />
</template>
