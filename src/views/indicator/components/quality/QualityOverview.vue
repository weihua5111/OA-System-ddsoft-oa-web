<script setup lang="ts">
/**
 * 指标在线动态监测 — 质量总览（FR-DQ-01~06）
 * 依赖：../../data/service、../../constants、ImDonutLegend、ImLamp
 * 被依赖：../../quality.vue
 * 约束：四性顺序固定 及时性→完整性→合理性→一致性，矩阵单元格取最差灯。
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import { NButton, NTooltip, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { LampKey, QualityLamp, QualitySummary } from '@/types/api/indicator';
import { DS } from '../../data/service';
import { useIndicatorStore } from '../../store';
import { QUALITY_LAMP_COLOR, QUALITY_NATURES } from '../../constants';
import { errText, fmtNum } from '../../utils';
import ImDonutLegend from '../ImDonutLegend.vue';
import ImLamp from '../ImLamp.vue';

const emit = defineEmits<{ drill: [nature: string, unitId: string] }>();

const store = useIndicatorStore();

const loading = ref(false);
const summary = ref<QualitySummary | null>(null);

const message = useMessage();

const LAMP_OF: Record<QualityLamp, LampKey> = { red: 'warn', yellow: 'watch', green: 'normal', gray: 'none' };
const RANK: Record<QualityLamp, number> = { red: 3, yellow: 2, green: 1, gray: 0 };
const ORDER: QualityLamp[] = ['red', 'yellow', 'green', 'gray'];
const SEG_LABEL: Record<QualityLamp, string> = {
  red: '红（异常）',
  yellow: '黄（关注）',
  green: '绿（正常）',
  gray: '灰（未出数）'
};

interface MatrixCell {
  lamp: QualityLamp;
  red: number;
  yellow: number;
}

interface MatrixRow {
  unitId: string;
  unitName: string;
  cells: Record<string, MatrixCell>;
}

const secondary = computed(() => store.orgs[0]?.children ?? []);

const closeColor = computed(() => {
  const r = summary.value?.closeRate ?? 0;
  if (r >= 95) return QUALITY_LAMP_COLOR.green;
  return r > 85 ? QUALITY_LAMP_COLOR.yellow : QUALITY_LAMP_COLOR.red;
});

const stats = computed(() => {
  const s = summary.value;
  return [
    { label: '异常问题总数', value: String(s?.totalIssues ?? 0), extra: '四性判别自动发现', color: '' },
    { label: '已闭环', value: String(s?.closed ?? 0), extra: '工单处置完成', color: QUALITY_LAMP_COLOR.green },
    {
      label: '问题闭环率',
      value: `${fmtNum(s?.closeRate, 1)}%`,
      extra: '达标线 95% · 警戒线 85%',
      color: closeColor.value
    },
    {
      label: '今日新增',
      value: String(s?.newToday ?? 0),
      extra: '统计日 2026-10-28',
      color: (s?.newToday ?? 0) > 0 ? QUALITY_LAMP_COLOR.yellow : QUALITY_LAMP_COLOR.green
    }
  ];
});

const natureCards = computed(() =>
  QUALITY_NATURES.map(nat => {
    const c = summary.value?.counts[nat] ?? { red: 0, yellow: 0, green: 0, gray: 0 };
    const total = ORDER.reduce((acc, k) => acc + c[k], 0);
    const segments = ORDER.map(k => ({ label: SEG_LABEL[k], value: c[k], color: QUALITY_LAMP_COLOR[k] }));
    const legend = ORDER.map(k => ({ label: SEG_LABEL[k], text: String(c[k]), color: QUALITY_LAMP_COLOR[k] }));
    return { nat, total, segments, legend };
  })
);

const matrix = computed<MatrixRow[]>(() =>
  secondary.value.map(u => {
    const cells: Record<string, MatrixCell> = {};
    QUALITY_NATURES.forEach(nat => {
      let lamp: QualityLamp = 'gray';
      let red = 0;
      let yellow = 0;
      (summary.value?.matrix ?? []).forEach(q => {
        if (q.unitId !== u.id) return;
        const lv = q.cells[nat] ?? 'gray';
        if (RANK[lv] > RANK[lamp]) lamp = lv;
        if (lv === 'red') red += 1;
        else if (lv === 'yellow') yellow += 1;
      });
      cells[nat] = { lamp, red, yellow };
    });
    return { unitId: u.id, unitName: u.name, cells };
  })
);

const matrixColumns = computed<DataTableColumns<MatrixRow>>(() => [
  { title: '单位', key: 'unitName', width: 150, render: r => h('b', null, r.unitName) },
  ...QUALITY_NATURES.map(nat => ({
    title: nat,
    key: nat,
    align: 'center' as const,
    render: (r: MatrixRow) => {
      const cell = r.cells[nat];
      return h(
        NTooltip,
        { trigger: 'hover' },
        {
          trigger: () =>
            h(
              'span',
              { class: 'im-qov__cell', onClick: () => emit('drill', nat, r.unitId) },
              h(ImLamp, { level: LAMP_OF[cell.lamp], showLabel: false, size: 10 })
            ),
          default: () => `${r.unitName} · ${nat}：红 ${cell.red} / 黄 ${cell.yellow}，点击查看明细`
        }
      );
    }
  }))
]);

async function load() {
  loading.value = true;
  try {
    if (!store.orgs.length) await store.loadOrgs();
    summary.value = await DS.get('qualitySummary');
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
    <div class="im-qov">
      <div class="im-qov__stats">
        <NCard v-for="s in stats" :key="s.label" size="small" :bordered="false">
          <NStatistic :label="s.label" :value="s.value" tabular-nums>
            <template #default>
              <span :style="s.color ? { color: s.color } : undefined">{{ s.value }}</span>
            </template>
          </NStatistic>
          <div class="im-qov__extra">{{ s.extra }}</div>
        </NCard>
      </div>

      <div class="im-qov__natures">
        <NCard v-for="c in natureCards" :key="c.nat" size="small" :bordered="false" :title="c.nat">
          <template #header-extra>
            <NButton text type="primary" size="small" @click="emit('drill', c.nat, '')">查看明细 →</NButton>
          </template>
          <ImDonutLegend
            :segments="c.segments"
            :legend="c.legend"
            :center-label="String(c.total)"
            center-sub="监测单元"
            size="130px"
          />
        </NCard>
      </div>

      <div class="im-qov__bottom">
        <NCard size="small" :bordered="false" title="问题闭环率" class="im-qov__rate">
          <div class="im-qov__progress">
            <NProgress
              type="line"
              :percentage="Math.min(100, summary?.closeRate ?? 0)"
              :color="closeColor"
              :show-indicator="false"
              :height="10"
            />
            <b :style="{ color: closeColor }">{{ fmtNum(summary?.closeRate, 1) }}%</b>
          </div>
          <div class="im-qov__legend">
            <div>
              闭环率 ≥ 95%：
              <b :style="{ color: QUALITY_LAMP_COLOR.green }">绿（达标）</b>
            </div>
            <div>
              85% ~ 95%：
              <b :style="{ color: QUALITY_LAMP_COLOR.yellow }">黄（关注）</b>
            </div>
            <div>
              ≤ 85%：
              <b :style="{ color: QUALITY_LAMP_COLOR.red }">红（通报）</b>
            </div>
          </div>
          <p class="im-qov__note">口径：已闭环问题数 / 异常问题总数；闭环以质量工单「运监确认」为准。</p>
        </NCard>

        <NCard size="small" :bordered="false" title="单位 × 四性矩阵（取最差灯）" class="im-qov__matrix">
          <NDataTable
            :columns="matrixColumns"
            :data="matrix"
            size="small"
            :bordered="false"
            :row-key="(r: MatrixRow) => r.unitId"
          >
            <template #empty>
              <NEmpty description="暂无单位质量数据" />
            </template>
          </NDataTable>
          <p class="im-qov__note">单元格＝该单位该性质下所有指标的最差灯；点击穿透到异常明细。</p>
        </NCard>
      </div>
    </div>
  </NSpin>
</template>

<style scoped>
.im-qov {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.im-qov__stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.im-qov__extra {
  margin-top: 8px;
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.65);
}

.im-qov__natures {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.im-qov__bottom {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
  gap: 12px;
}

.im-qov__progress {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 12px;
}

.im-qov__progress :deep(.n-progress) {
  flex: 1 1 auto;
}

.im-qov__legend {
  margin-top: 12px;
  font-size: 12px;
  line-height: 2;
  color: rgb(var(--base-text-color) / 0.75);
}

.im-qov__note {
  margin: 10px 0 0;
  font-size: 11px;
  line-height: 1.7;
  color: rgb(var(--base-text-color) / 0.55);
}

.im-qov__cell {
  display: inline-flex;
  cursor: pointer;
}

@media (width <= 1400px) {
  .im-qov__natures {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (width <= 1100px) {
  .im-qov__stats,
  .im-qov__bottom {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
