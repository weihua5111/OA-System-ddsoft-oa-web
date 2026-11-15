<script setup lang="ts">
/**
 * 指标在线动态监测 — 根因贡献分解（规划文档 FE-P0-10 / C6 / B8）
 *
 * 依赖：@/types/api/indicator 的 ContributionRow
 * 被依赖：detail.vue
 * 约束：贡献 = 该单位当期值与计划值的偏离量；比率类指标跨维度不可加，
 *       界面必须写明「按偏离量分解」而不是「按占比相加」，避免误读。
 */
import { computed, h } from 'vue';
import { NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { ContributionRow } from '@/types/api/indicator';
import ImState from '@/views/indicator/components/ImState.vue';
import { LAMP_META } from '@/views/indicator/constants';
import { fmtNum } from '@/views/indicator/utils';

const props = defineProps<{
  rows: ContributionRow[];
  unit: string;
  precision: number;
  kind: 'amount' | 'rate';
  loading?: boolean;
}>();

const columns = computed<DataTableColumns<ContributionRow>>(() => [
  { title: '单位', key: 'name', minWidth: 120 },
  {
    title: '当期值',
    key: 'value',
    width: 120,
    align: 'right',
    render: row => `${fmtNum(row.value, props.precision)} ${props.unit}`
  },
  {
    title: '对总偏离贡献',
    key: 'contribution',
    width: 140,
    align: 'right',
    render: row => `${row.contribution > 0 ? '+' : ''}${fmtNum(row.contribution, props.precision)} ${props.unit}`
  },
  {
    title: '占总偏离',
    key: 'share',
    width: 100,
    align: 'right',
    render: row => `${fmtNum(row.share, 1)}%`
  },
  {
    title: '方向',
    key: 'level',
    width: 90,
    align: 'center',
    render: row =>
      h(
        NTag,
        { size: 'small', type: row.level === 'normal' ? 'success' : 'warning', bordered: false },
        { default: () => (row.level === 'normal' ? '正贡献' : '负贡献') }
      )
  }
]);

const top = computed(() => props.rows.slice(0, 3));
</script>

<template>
  <NCard size="small" :bordered="false" class="im-root">
    <template #header>
      <!-- 20261116-chenweihua：Top3 贡献条由正文移到卡片标题行，紧跟在标题与说明右侧，正文只保留明细表 -->
      <div class="im-root__header">
        <div class="im-root__head">
          <span class="im-root__title">根因贡献</span>
          <span class="im-root__note">
            {{
              kind === 'rate'
                ? '比率类指标跨维度不可加，此处按各单位与计划的偏离量分解'
                : '按各单位与计划的偏离量分解，定位谁把指标拉偏'
            }}
          </span>
        </div>
        <div v-if="top.length" class="im-root__top">
          <div v-for="row in top" :key="row.name" class="im-root__chip">
            <span class="im-root__chip-name">{{ row.name }}</span>
            <span
              class="im-root__chip-value"
              :style="{ color: row.contribution >= 0 ? LAMP_META.normal.color : LAMP_META.warn.color }"
            >
              {{ row.contribution > 0 ? '+' : '' }}{{ fmtNum(row.contribution, precision) }} {{ unit }}
            </span>
            <span class="im-root__chip-share">占 {{ fmtNum(row.share, 1) }}%</span>
          </div>
        </div>
      </div>
    </template>

    <NSpin :show="loading">
      <NDataTable :columns="columns" :data="rows" :bordered="false" size="small" :scroll-x="640">
        <template #empty>
          <ImState status="empty" text="暂无贡献分解数据" hint="该指标未登记因子，无法拆解主因" />
        </template>
      </NDataTable>
    </NSpin>
  </NCard>
</template>

<style scoped>
/* 标题行容器：说明文字占满剩余空间，Top3 贡献条靠右排布，空间不足时整块换行 */
.im-root__header {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  width: 100%;
}

.im-root__head {
  display: flex;
  flex: 1 1 auto;
  flex-direction: row;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 10px;
  min-width: 0;
}

.im-root__title {
  font-size: 14px;
  font-weight: 600;
}

.im-root__note {
  flex: 1 1 auto;
  margin: 0;
  font-size: 11px;
  color: rgb(var(--base-text-color) / 0.45);
}

.im-root__top {
  display: flex;
  flex: none;
  flex-direction: row;
  flex-wrap: wrap;
  gap: 8px;
}

.im-root__chip {
  display: flex;
  flex-direction: row;
  align-items: baseline;
  gap: 8px;
  padding: 6px 12px;
  border: 1px solid rgb(var(--base-text-color) / 0.1);
  border-radius: 6px;
}

.im-root__chip-name {
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.7);
}

.im-root__chip-value {
  font-size: 14px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.im-root__chip-share {
  font-size: 11px;
  color: rgb(var(--base-text-color) / 0.45);
}
</style>
