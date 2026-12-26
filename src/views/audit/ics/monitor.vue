<script setup lang="ts">
// 20261225-chenweihua：FE-W37-04 季度跟踪监测与内控驾驶舱。
// 上区：季度选择、灯态分布、催报/逾期提示、跟踪表（灯态切换须填原因、提交、超期红标、导出报告）；
// 下区：9 个驾驶舱数据块（职责/周期日历/重大风险/缺陷分布/灯态/覆盖得分/监督闭环/考核排名/指数趋势），点击下钻。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import LightTag from '../components/LightTag.vue';
import { icsCoreApi } from '../api/ics-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { IcsDefect, Lamp, Nominee, QuarterTrack } from '../demo/ext/ics-core';
import { LAMP_MAP } from '../demo/ext/ics-core';

defineOptions({ name: 'IcsMonitor' });

const router = useRouter();
const loading = ref(false);
const err = ref('');
const tracks = ref<QuarterTrack[]>([]);
const defects = ref<IcsDefect[]>([]);
const nominees = ref<Nominee[]>([]);
const period = ref('2027Q1');

const periods = ['2026Q4', '2027Q1', '2027Q2', '2027Q3'];

const filtered = computed(() => tracks.value.filter(t => t.period === period.value));

const lampDist = computed(() => {
  const dist: Record<Lamp, number> = { RED: 0, YELLOW: 0, GREEN: 0 };
  filtered.value.forEach(t => {
    dist[t.lamp] += 1;
  });
  return dist;
});
const total = computed(() => filtered.value.length || 1);
const overdueCount = computed(() => filtered.value.filter(t => t.overdue).length);
const urgeCount = computed(() => filtered.value.filter(t => t.urgeFlag).length);

const defectDist = computed(() => {
  const d: Record<string, number> = { MAJOR: 0, IMPORTANT: 0, GENERAL: 0 };
  defects.value.forEach(x => {
    d[x.level] += 1;
  });
  return d;
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [tr, df, nm] = await Promise.all([
      icsCoreApi.quarterTrack.page({}),
      icsCoreApi.defect.page({ pageNum: 1, pageSize: 50 }),
      icsCoreApi.nominee.list()
    ]);
    tracks.value = tr;
    defects.value = df.rows;
    nominees.value = nm;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

// ---------------- 灯态切换 / 提交 ----------------

const lampDrawer = reactive({ show: false, item: null as QuarterTrack | null, lamp: 'GREEN' as Lamp, reason: '' });

function openLamp(t: QuarterTrack): void {
  lampDrawer.item = t;
  lampDrawer.lamp = t.lamp;
  lampDrawer.reason = t.lampReason;
  lampDrawer.show = true;
}

async function submitLamp(): Promise<void> {
  if (!lampDrawer.item) return;
  try {
    await icsCoreApi.quarterTrack.setLamp(lampDrawer.item.id, { lamp: lampDrawer.lamp, reason: lampDrawer.reason });
    toastOk('灯态与原因已保存');
    lampDrawer.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function submitTrack(t: QuarterTrack): Promise<void> {
  try {
    await icsCoreApi.quarterTrack.submit(t.id);
    toastOk('季度跟踪已提交');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function urge(t: QuarterTrack): Promise<void> {
  try {
    await icsCoreApi.quarterTrack.urge(t.id);
    toastOk('已催报并推送督办');
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 驾驶舱数据块 ----------------

const topRisks = computed(() => [...nominees.value].sort((a, b) => b.score - a.score).slice(0, 10));

const trend = [72, 74, 75, 73, 76, 78, 77, 80, 81, 80, 83, 85];
const SVG_W = 320;
const SVG_H = 120;
const PAD = 16;
function trendPoint(i: number): { x: number; y: number } {
  const x = PAD + ((SVG_W - PAD * 2) * i) / (trend.length - 1);
  const y = SVG_H - PAD - ((SVG_H - PAD * 2) * (trend[i] - 60)) / 30;
  return { x, y };
}
const trendPath = trend.map((_, i) => `${trendPoint(i).x.toFixed(1)},${trendPoint(i).y.toFixed(1)}`).join(' ');

const drillLinks: Record<string, string> = {
  duty: '/audit/ics/workbench',
  cycle: '/audit/ics/workbench',
  risk: '/audit/risk/list',
  defect: '/audit/deficiency/list',
  lamp: '/audit/ics/monitor',
  coverage: '/audit/ics/evaluate',
  supervision: '/audit/ics/workbench',
  appraise: '/audit/ics/evaluate',
  trend: '/audit/control/dashboard'
};

function drill(key: string): void {
  router.push(drillLinks[key]);
}

const cockpitBlocks = computed(() => [
  {
    key: 'duty',
    title: '职责矩阵概要',
    main: `${defects.value.length} 项缺陷在案`,
    sub: '三道防线职责已分解，1 项分离冲突待纠正'
  },
  { key: 'cycle', title: '周期日历', main: '8 个节点', sub: '2 项完成、3 项进行中、2 项临期、1 项逾期' },
  { key: 'risk', title: '重大风险 TOP10', main: `${topRisks.value.length} 项提名`, sub: '最高风险值 15 分' },
  {
    key: 'defect',
    title: '缺陷分布 / 整改率',
    main: `重大 ${defectDist.value.MAJOR} · 重要 ${defectDist.value.IMPORTANT} · 一般 ${defectDist.value.GENERAL}`,
    sub: '整改及时率 82%'
  },
  {
    key: 'lamp',
    title: '本季灯态',
    main: `红 ${lampDist.value.RED} · 黄 ${lampDist.value.YELLOW} · 绿 ${lampDist.value.GREEN}`,
    sub: `超期 ${overdueCount.value} 项，催报 ${urgeCount.value} 项`
  },
  { key: 'coverage', title: '覆盖与得分', main: '8 家子企业', sub: '2 家三年未覆盖；平均评价得分 81 分' },
  { key: 'supervision', title: '监督闭环', main: '8 条线索', sub: '1 条已闭环，其余已分发待反馈' },
  { key: 'appraise', title: '考核排名', main: '4 个对象', sub: 'A级 1 家、B级 2 家、C级 1 家' },
  { key: 'trend', title: '内控指数趋势', main: '12 个月', sub: '指数由 72 升至 85' }
]);

const objTypeLabelMap: Record<string, string> = { 缺陷整改: '缺陷', 重大风险: '风险' };
const objTypeLabel = (t: QuarterTrack['objType']) => objTypeLabelMap[t] ?? '事件';

function trackStatusTag(r: QuarterTrack) {
  if (r.status === 'CONFIRMED') return h(LightTag, { tone: 'green', text: '已确认' });
  if (r.status === 'SUBMITTED') return h(LightTag, { tone: 'info', text: '已提交' });
  return h(LightTag, { tone: 'neutral', text: '草稿' });
}

function lampTone(lamp: QuarterTrack['lamp']): 'red' | 'yellow' | 'green' {
  if (lamp === 'RED') return 'red';
  if (lamp === 'YELLOW') return 'yellow';
  return 'green';
}

const trackColumns = [
  {
    title: '对象类型',
    key: 'objType',
    width: 100,
    render: (r: QuarterTrack) => h(NTag, { size: 'tiny', bordered: false }, () => objTypeLabel(r.objType))
  },
  { title: '跟踪事项', key: 'objTitle', minWidth: 180 },
  { title: '单位', key: 'org', width: 140 },
  {
    title: '进度',
    key: 'progress',
    width: 90,
    render: (r: QuarterTrack) => h('span', { class: 'num' }, `${r.progress}%`)
  },
  { title: '下季计划摘要', key: 'nextPlan', minWidth: 200, ellipsis: { tooltip: true } },
  {
    title: '灯态',
    key: 'lamp',
    width: 100,
    render: (r: QuarterTrack) => h(LightTag, { tone: lampTone(r.lamp), text: LAMP_MAP[r.lamp] })
  },
  {
    title: '提交状态',
    key: 'status',
    minWidth: 150,
    render: (r: QuarterTrack) =>
      h('div', { class: 'status-stack' }, [
        trackStatusTag(r),
        r.overdue
          ? h(NTag, { size: 'tiny', type: 'error', bordered: false }, () => `逾期 ${r.hoursOverdue} 小时`)
          : null
      ])
  },
  {
    title: '操作',
    key: 'ops',
    width: 170,
    render: (r: QuarterTrack) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openLamp(r) }, () => '切灯态'),
        h(
          NButton,
          {
            text: true,
            type: 'primary',
            size: 'tiny',
            disabled: r.status === 'CONFIRMED',
            onClick: () => submitTrack(r)
          },
          () => '提交'
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => urge(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => '催报'),
            default: () => '确认向责任单位发送催报提醒？'
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="季度跟踪监测与内控驾驶舱" desc="红黄绿灯跟踪、催报逾期提示与九大内控运营数据块下钻">
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="toastOk('季度跟踪报告已导出（含水印）')">导出季度报告</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <!-- 上区：季度跟踪 -->
      <PanelCard title="季度跟踪监测" :extra="`${period} · 共 ${filtered.length} 项跟踪对象`">
        <div class="top-row">
          <NSelect
            v-model:value="period"
            size="small"
            :options="periods.map(p => ({ label: p, value: p }))"
            style="width: 130px"
          />
          <div class="lamp-cards">
            <div class="lamp-card">
              <span class="lamp-num red">{{ lampDist.RED }}</span>
              <span class="lamp-label">红灯</span>
              <span class="lamp-track"><i class="red" :style="{ width: `${(lampDist.RED / total) * 100}%` }" /></span>
            </div>
            <div class="lamp-card">
              <span class="lamp-num yellow">{{ lampDist.YELLOW }}</span>
              <span class="lamp-label">黄灯</span>
              <span class="lamp-track">
                <i class="yellow" :style="{ width: `${(lampDist.YELLOW / total) * 100}%` }" />
              </span>
            </div>
            <div class="lamp-card">
              <span class="lamp-num green">{{ lampDist.GREEN }}</span>
              <span class="lamp-label">绿灯</span>
              <span class="lamp-track">
                <i class="green" :style="{ width: `${(lampDist.GREEN / total) * 100}%` }" />
              </span>
            </div>
          </div>
        </div>

        <div v-if="overdueCount || urgeCount" class="warn-strip">
          本季 {{ overdueCount }} 项跟踪超期、{{ urgeCount }} 项待催报，请责任单位限期反馈进展。
        </div>

        <NDataTable
          class="dt"
          :columns="trackColumns"
          :data="filtered"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: QuarterTrack) => r.id"
          :row-class-name="(r: QuarterTrack) => (r.overdue ? 'overdue-row' : '')"
        >
          <template #empty>
            <NEmpty description="本季度暂无跟踪对象" size="small" />
          </template>
        </NDataTable>
      </PanelCard>

      <!-- 下区：驾驶舱 -->
      <PanelCard title="内控运营驾驶舱" extra="点击数据块下钻对应模块">
        <div class="cockpit-grid">
          <button v-for="b in cockpitBlocks" :key="b.key" type="button" class="ck-block" @click="drill(b.key)">
            <span class="ck-title">{{ b.title }}</span>
            <span class="ck-main">{{ b.main }}</span>
            <span class="ck-sub">{{ b.sub }}</span>
            <svg v-if="b.key === 'trend'" :viewBox="`0 0 ${SVG_W} ${SVG_H}`" class="ck-svg">
              <line :x1="PAD" :x2="SVG_W - PAD" :y1="SVG_H - PAD" :y2="SVG_H - PAD" class="grid-line" />
              <polyline :points="trendPath" class="trend-line" />
              <circle
                v-for="(v, i) in trend"
                :key="i"
                :cx="trendPoint(i).x"
                :cy="trendPoint(i).y"
                r="2.5"
                class="trend-dot"
              />
            </svg>
          </button>
        </div>
      </PanelCard>
    </NSpin>

    <!-- 灯态抽屉 -->
    <NDrawer v-model:show="lampDrawer.show" :width="460" placement="right">
      <NDrawerContent v-if="lampDrawer.item" :title="`灯态调整 · ${lampDrawer.item.objTitle}`" closable>
        <div class="form-block">
          <label>灯态</label>
          <NSelect
            v-model:value="lampDrawer.lamp"
            size="small"
            :options="[
              { label: '红灯', value: 'RED' },
              { label: '黄灯', value: 'YELLOW' },
              { label: '绿灯', value: 'GREEN' }
            ]"
          />
        </div>
        <div class="form-block">
          <label>
            灯态原因
            <i>*</i>
          </label>
          <NInput
            v-model:value="lampDrawer.reason"
            type="textarea"
            :rows="3"
            size="small"
            placeholder="切换灯态必须填写原因（逾期/措施落实率/轻微滞后/按期等）"
          />
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="lampDrawer.show = false">取消</NButton>
            <NButton size="small" type="primary" @click="submitLamp">保存灯态</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.top-row {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: center;
  margin-bottom: 12px;
}
.lamp-cards {
  display: flex;
  flex: 1 1 auto;
  gap: 16px;
  flex-wrap: wrap;
}
.lamp-card {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1 1 160px;
  min-width: 140px;
}
.lamp-num {
  font-size: 24px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.lamp-num.red {
  color: rgb(var(--error-color));
}
.lamp-num.yellow {
  color: rgb(var(--warning-color));
}
.lamp-num.green {
  color: rgb(var(--success-color));
}
.lamp-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.lamp-track {
  flex: 1 1 auto;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.lamp-track i {
  display: block;
  height: 100%;
  border-radius: var(--pv-radius-sm);
}
.lamp-track i.red {
  background: rgb(var(--error-color));
}
.lamp-track i.yellow {
  background: rgb(var(--warning-color));
}
.lamp-track i.green {
  background: rgb(var(--success-color));
}
.warn-strip {
  margin-bottom: 12px;
  padding: 10px 16px;
  border: 1px solid rgb(var(--warning-color) / 0.3);
  border-radius: var(--pv-radius);
  background: rgb(var(--warning-color) / 0.08);
  font-size: 12px;
  color: var(--pv-text-2);
}
.dt :deep(.n-data-table-th) {
  padding: 10px 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.overdue-row .n-data-table-td) {
  background: rgb(var(--error-color) / 0.04);
}
.dt :deep(.num) {
  text-align: right;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.status-stack) {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}
.dt :deep(.ops) {
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.cockpit-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}
.ck-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 16px 20px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-surface);
  cursor: pointer;
  text-align: left;
  transition: border-color 0.15s ease;
}
.ck-block:hover {
  border-color: var(--pv-primary);
}
.ck-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.ck-main {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
}
.ck-sub {
  font-size: 12px;
  color: var(--pv-muted);
}
.ck-svg {
  width: 100%;
  height: 90px;
  margin-top: 6px;
}
.grid-line {
  stroke: rgb(var(--base-text-color) / 0.12);
  stroke-width: 1;
}
.trend-line {
  fill: none;
  stroke: rgb(var(--info-color));
  stroke-width: 2;
}
.trend-dot {
  fill: rgb(var(--info-color));
}
.form-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 12px;
}
.form-block label {
  font-size: 12px;
  color: var(--pv-text-2);
}
.form-block i {
  color: rgb(var(--error-color));
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
@media (max-width: 1280px) {
  .cockpit-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
