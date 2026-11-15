<script setup lang="ts">
/**
 * 指标在线动态监测 — 考核评价（FR-ASSESS-01~03）
 * 依赖：../../data/service、../../charts、assess/ScoreModal.vue
 * 被依赖：../../assess.vue
 * 口径：综合得分＝(运营成效×60%＋数据质量×40%)×调整系数，系数 0.9~1.1。
 *       契约里的 total 字段是「加权分」（未乘系数），不能当综合得分用。
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import { NButton, NTooltip, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { AssessRow } from '@/types/api/indicator';
import { DS } from '../../data/service';
import { useIndicatorStore } from '../../store';
import { LAMP_META } from '../../constants';
import { hbarOption } from '../../charts';
import { errText, fmtNum } from '../../utils';
import ImChart from '../ImChart.vue';
import ScoreModal from './ScoreModal.vue';

const store = useIndicatorStore();

interface ScoredRow extends AssessRow {
  weighted: number;
  calc: number;
  rank: number;
}

const loading = ref(false);
const rows = ref<ScoredRow[]>([]);
const showScore = ref(false);
const scoreRow = ref<AssessRow | null>(null);

const message = useMessage();

const round = (v: number, digits: number) => Number(v.toFixed(digits));

function scoreColor(v: number) {
  if (v >= 90) return LAMP_META.good.color;
  if (v >= 80) return LAMP_META.normal.color;
  return v >= 70 ? LAMP_META.watch.color : LAMP_META.warn.color;
}

const avg = computed(() =>
  rows.value.length ? round(rows.value.reduce((s, a) => s + a.calc, 0) / rows.value.length, 1) : 0
);
const scored = computed(() => rows.value.filter(a => a.leaderScore !== null).length);

const stats = computed(() => [
  { label: '参评单位', value: String(rows.value.length), extra: '二级单位全覆盖', color: '' },
  { label: '平均综合得分', value: fmtNum(avg.value, 1), extra: '权重 60/40 × 系数', color: scoreColor(avg.value) },
  {
    label: '最高得分',
    value: fmtNum(rows.value[0]?.calc, 1),
    extra: rows.value[0]?.unitName ?? '暂无数据',
    color: LAMP_META.good.color
  },
  {
    label: '领导已评价',
    value: `${scored.value} / ${rows.value.length}`,
    extra: '在线打分留痕',
    color: scored.value === rows.value.length ? LAMP_META.normal.color : LAMP_META.watch.color
  }
]);

const rankOption = computed(() =>
  hbarOption(rows.value.map(a => ({ label: a.unitName, value: a.calc, color: scoreColor(a.calc), digits: 1 })))
);

const rankHeight = computed(() => `${Math.max(1, rows.value.length) * 34 + 16}px`);

function rankColor(rank: number) {
  if (rank <= 1) return LAMP_META.good.color;
  return rank <= 3 ? 'rgb(var(--primary-color))' : 'rgb(var(--base-text-color) / 0.65)';
}

const columns: DataTableColumns<ScoredRow> = [
  {
    title: '排名',
    key: 'rank',
    width: 64,
    align: 'center',
    render: r => h('b', { style: { color: rankColor(r.rank) } }, String(r.rank))
  },
  { title: '单位', key: 'unitName', minWidth: 140, render: r => h('b', null, r.unitName) },
  { title: '运营成效', key: 'eff', width: 100, align: 'right', render: r => fmtNum(r.eff, 1) },
  { title: '数据质量', key: 'qual', width: 100, align: 'right', render: r => fmtNum(r.qual, 1) },
  { title: '加权分', key: 'weighted', width: 90, align: 'right', render: r => fmtNum(r.weighted, 1) },
  { title: '系数', key: 'coef', width: 80, align: 'right', render: r => `×${fmtNum(r.coef, 2)}` },
  {
    title: '综合得分',
    key: 'calc',
    width: 100,
    align: 'right',
    render: r => h('b', { style: { color: scoreColor(r.calc), fontVariantNumeric: 'tabular-nums' } }, fmtNum(r.calc, 1))
  },
  {
    title: '领导评分',
    key: 'leaderScore',
    width: 110,
    align: 'right',
    render: r => {
      if (r.leaderScore === null)
        return h('span', { style: { color: 'rgb(var(--base-text-color) / 0.45)' } }, '未评价');
      const text = fmtNum(r.leaderScore, 1);
      if (!r.leaderRemark) return text;
      return h(NTooltip, { trigger: 'hover' }, { trigger: () => h('span', null, text), default: () => r.leaderRemark });
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 100,
    fixed: 'right',
    render: r =>
      h(
        NButton,
        {
          text: true,
          type: 'primary',
          size: 'small',
          onClick: () => {
            scoreRow.value = r;
            showScore.value = true;
          }
        },
        { default: () => '在线打分' }
      )
  }
];

async function load() {
  loading.value = true;
  try {
    const list = await DS.get('assessScores');
    rows.value = list
      .map(a => {
        const weighted = round(a.eff * 0.6 + a.qual * 0.4, 1);
        return { ...a, weighted, calc: round((a.eff * 0.6 + a.qual * 0.4) * a.coef, 1), rank: 0 };
      })
      .sort((x, y) => y.calc - x.calc)
      .map((a, i) => ({ ...a, rank: i + 1 }));
  } catch (err) {
    message.error(`加载失败：${errText(err)}`);
  } finally {
    loading.value = false;
    store.touch();
  }
}

onMounted(load);
watch(() => store.version, load);
</script>

<template>
  <NSpin :show="loading">
    <div class="im-assess">
      <div class="im-assess__stats">
        <NCard v-for="s in stats" :key="s.label" size="small" :bordered="false">
          <NStatistic :label="s.label" :value="s.value" tabular-nums>
            <template #default>
              <span :style="s.color ? { color: s.color } : undefined">{{ s.value }}</span>
            </template>
          </NStatistic>
          <div class="im-assess__extra">{{ s.extra }}</div>
        </NCard>
      </div>

      <div class="im-assess__body">
        <NCard size="small" :bordered="false" title="综合得分排名" class="im-assess__rank">
          <ImChart :option="rankOption" :height="rankHeight" />
          <p class="im-assess__note">
            综合得分＝(运营成效×60%＋数据质量×40%)×调整系数；系数区间 0.9~1.1，由考核委员会核定。
          </p>
        </NCard>

        <NCard size="small" :bordered="false" title="考核明细（统计期 2026-10）" class="im-assess__table">
          <NDataTable
            :columns="columns"
            :data="rows"
            :scroll-x="980"
            size="small"
            :row-key="(r: ScoredRow) => r.unitId"
          >
            <template #empty>
              <NEmpty description="暂无考核数据" />
            </template>
          </NDataTable>
        </NCard>
      </div>

      <ScoreModal :show="showScore" :row="scoreRow" @update:show="v => (showScore = v)" @saved="store.bump()" />
    </div>
  </NSpin>
</template>

<style scoped>
.im-assess {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.im-assess__stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.im-assess__extra {
  margin-top: 8px;
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.65);
}

.im-assess__body {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
  gap: 12px;
}

.im-assess__note {
  margin: 8px 0 0;
  font-size: 11px;
  line-height: 1.7;
  color: rgb(var(--base-text-color) / 0.55);
}

@media (width <= 1400px) {
  .im-assess__body {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (width <= 1100px) {
  .im-assess__stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
