<script setup lang="ts">
/**
 * 指标在线动态监测 — 三比对标（FR-BMK-01~03）
 * 依赖：../../data/service、ImLamp、ImYoy
 * 被依赖：../../assess.vue
 * 口径：比目标＝年度目标偏差；比历史＝去年同期同比；比风险＝风险线(目标×90%)的安全裕度。
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { BenchmarkRow, IndicatorRow } from '@/types/api/indicator';
import { DS } from '../../data/service';
import { useIndicatorStore } from '../../store';
import { errText, fmtNum } from '../../utils';
import ImLamp from '../ImLamp.vue';
import ImYoy from '../ImYoy.vue';

const store = useIndicatorStore();

const loading = ref(false);
const list = ref<BenchmarkRow[]>([]);
const indicators = ref<IndicatorRow[]>([]);

const message = useMessage();

function indOf(id: string) {
  return indicators.value.find(i => i.id === id);
}

const columns = computed<DataTableColumns<BenchmarkRow>>(() => [
  { title: '指标', key: 'indicatorName', minWidth: 170, render: r => h('b', null, r.indicatorName) },
  { title: '单位', key: 'unit', width: 90 },
  {
    title: '本年累计',
    key: 'value',
    width: 120,
    align: 'right',
    render: r => fmtNum(r.vsTarget.value, indOf(r.indicatorId)?.precision ?? 2)
  },
  {
    title: '比目标：目标值',
    key: 'target',
    width: 130,
    align: 'right',
    render: r => fmtNum(r.vsTarget.target, indOf(r.indicatorId)?.precision ?? 2)
  },
  {
    title: '偏差%',
    key: 'dev',
    width: 110,
    align: 'right',
    render: r => h(ImYoy, { value: r.vsTarget.dev, dir: indOf(r.indicatorId)?.dir ?? 1, suffix: '%' })
  },
  {
    title: '比历史：去年同期',
    key: 'last',
    width: 140,
    align: 'right',
    render: r => fmtNum(r.vsHistory.last, indOf(r.indicatorId)?.precision ?? 2)
  },
  {
    title: '同比',
    key: 'yoy',
    width: 110,
    align: 'right',
    render: r => {
      const ind = indOf(r.indicatorId);
      return h(ImYoy, { value: r.vsHistory.yoy, dir: ind?.dir ?? 1, suffix: ind?.kind === 'rate' ? 'pp' : '%' });
    }
  },
  {
    title: '比风险：风险线',
    key: 'risk',
    width: 130,
    align: 'right',
    render: r => fmtNum(r.vsRisk.risk, indOf(r.indicatorId)?.precision ?? 2)
  },
  {
    title: '安全裕度%',
    key: 'margin',
    width: 120,
    align: 'right',
    render: r => h(ImYoy, { value: r.vsRisk.margin, dir: indOf(r.indicatorId)?.dir ?? 1, suffix: '%' })
  }
]);

const matrixColumns = computed<DataTableColumns<BenchmarkRow>>(() => [
  { title: '指标', key: 'indicatorName', minWidth: 170, render: r => h('b', null, r.indicatorName) },
  {
    title: '比目标',
    key: 'vsTarget',
    width: 100,
    align: 'center',
    render: () => h(ImLamp, { level: 'normal', showLabel: false })
  },
  {
    title: '比历史',
    key: 'vsHistory',
    width: 100,
    align: 'center',
    render: () => h(ImLamp, { level: 'normal', showLabel: false })
  },
  {
    title: '比风险',
    key: 'vsRisk',
    width: 100,
    align: 'center',
    render: r =>
      h(ImLamp, {
        level: r.vsRisk.margin * (indOf(r.indicatorId)?.dir ?? 1) >= 0 ? 'normal' : 'warn',
        showLabel: false
      })
  }
]);

async function load() {
  loading.value = true;
  try {
    const [b, i] = await Promise.all([DS.get('benchmark'), DS.get('indicators')]);
    list.value = b;
    indicators.value = i.list;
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
    <div class="im-bmk">
      <NCard size="small" :bordered="false">
        <span class="im-bmk__hint">
          三比监测：比目标（年度目标偏差）· 比历史（去年同期同比）· 比风险（风险线＝目标×90% 的安全裕度）
        </span>
      </NCard>

      <NCard size="small" :bordered="false">
        <NDataTable
          :columns="columns"
          :data="list"
          :scroll-x="1220"
          size="small"
          :row-key="(r: BenchmarkRow) => r.indicatorId"
        >
          <template #empty>
            <NEmpty description="暂无对标数据" />
          </template>
        </NDataTable>
      </NCard>

      <div class="im-bmk__bottom">
        <NCard size="small" :bordered="false" title="三比覆盖矩阵" class="im-bmk__matrix">
          <NDataTable
            :columns="matrixColumns"
            :data="list"
            size="small"
            :bordered="false"
            :row-key="(r: BenchmarkRow) => r.indicatorId"
          >
            <template #empty>
              <NEmpty description="暂无对标数据" />
            </template>
          </NDataTable>
          <p class="im-bmk__note">
            绿灯＝该维度已覆盖且数据可用；比风险红灯＝累计值低于风险线（正向指标）或高于风险线（负向指标）。
          </p>
        </NCard>

        <NCard size="small" :bordered="false" title="对标口径说明" class="im-bmk__spec">
          <div class="im-bmk__lines">
            <div>
              ①
              <b>比目标</b>
              ：偏差%＝(本年累计－年度目标)/年度目标×100%。
            </div>
            <div>
              ②
              <b>比历史</b>
              ：同比＝与去年同期累计比较；率指标以百分点（pp）表示。
            </div>
            <div>
              ③
              <b>比风险</b>
              ：风险线＝年度目标×90%；安全裕度＝(累计－风险线)/风险线×100%。
            </div>
            <div>④ 对标范围本期覆盖字典前 8 项核心指标，后续按 FR-BMK-02 扩展至全量监测指标。</div>
            <div>⑤ 三比结果纳入月度运营通报，异常项自动生成预警结果。</div>
          </div>
        </NCard>
      </div>
    </div>
  </NSpin>
</template>

<style scoped>
.im-bmk {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.im-bmk__hint {
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.55);
}

.im-bmk__bottom {
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
  gap: 12px;
}

.im-bmk__note {
  margin: 8px 0 0;
  font-size: 11px;
  line-height: 1.7;
  color: rgb(var(--base-text-color) / 0.55);
}

.im-bmk__lines {
  font-size: 12px;
  line-height: 2.1;
  color: rgb(var(--base-text-color) / 0.75);
}

@media (width <= 1400px) {
  .im-bmk__bottom {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
