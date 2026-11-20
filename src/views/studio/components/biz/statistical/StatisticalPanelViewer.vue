<!--
  20261006-chenweihua
  StatisticalPanelViewer — 统计图表（指标卡 + 图表切换 + 数据表格）
  修复 design 侧占位图 Math.random
-->
<script setup lang="ts">
import { computed, ref } from 'vue';
import PanelHeader from '../shared/PanelHeader.vue';
import type { MoreAction } from '../shared/PanelHeader.vue';

interface StatisticalConfig {
  title?: string;
  showBuiltinTitle?: boolean;
  builtinMore?: MoreAction;
}

const props = withDefaults(
  defineProps<{
    config: StatisticalConfig;
    width?: number;
    height?: number;
  }>(),
  { width: 640, height: 520 }
);

const emit = defineEmits<{
  (e: 'more', action: MoreAction): void;
}>();

const title = computed(() => props.config?.title || '统计图表');
function handleMore(action: MoreAction) {
  emit('more', action);
  if (!action.enabled || !action.url) return;
  if (action.openMode === 'router') window.location.href = action.url;
  else window.open(action.url, '_blank', 'noopener,noreferrer');
}

const chartType = ref('bar');

const stats = ref([
  { id: 1, label: '总收入', value: '¥258.6万', change: 12.5, color: '#1890ff' },
  { id: 2, label: '总订单', value: '3,567笔', change: 8.2, color: '#52c41a' },
  { id: 3, label: '转化率', value: '23.5%', change: -2.1, color: '#fa8c16' },
  { id: 4, label: '用户数', value: '1.28万', change: 15.8, color: '#722ed1' }
]);

const bars = ref([
  { label: '1月', value: 120 },
  { label: '2月', value: 145 },
  { label: '3月', value: 132 },
  { label: '4月', value: 168 },
  { label: '5月', value: 156 },
  { label: '6月', value: 189 },
  { label: '7月', value: 210 }
]);
const maxBar = computed(() => Math.max(...bars.value.map(b => b.value)));

const pie = ref([
  { label: '产品A', value: 45, color: '#1890ff' },
  { label: '产品B', value: 30, color: '#52c41a' },
  { label: '产品C', value: 15, color: '#fa8c16' },
  { label: '其他', value: 10, color: '#d9d9d9' }
]);

const table = ref([
  { id: 1, name: '销售额', current: '¥125.8万', target: '¥150万', pct: 84, color: '#1890ff' },
  { id: 2, name: '新客户', current: '234人', target: '300人', pct: 78, color: '#52c41a' },
  { id: 3, name: '订单量', current: '1,567笔', target: '2,000笔', pct: 78, color: '#722ed1' },
  { id: 4, name: '好评率', current: '96.5%', target: '95%', pct: 100, color: '#fa8c16' }
]);
</script>

<template>
  <div class="c" :style="{ width: `${props.width}px`, height: `${props.height}px` }">
    <div class="h">
      <PanelHeader :title="title" :show-title="config.showBuiltinTitle" :more="config.builtinMore" @more="handleMore" />
      <div class="acts">
        <select v-model="chartType" class="sel">
          <option value="bar">柱状图</option>
          <option value="line">折线图</option>
          <option value="pie">饼图</option>
        </select>
      </div>
    </div>
    <div class="b">
      <div class="stats">
        <div v-for="s in stats" :key="s.id" class="si">
          <div class="sl">{{ s.label }}</div>
          <div class="sv" :style="{ color: s.color }">{{ s.value }}</div>
          <div class="sc" :class="s.change > 0 ? 'up' : 'down'">
            {{ s.change > 0 ? '▲' : '▼' }} {{ Math.abs(s.change) }}%
          </div>
        </div>
      </div>
      <div class="chart">
        <div v-if="chartType === 'pie'" class="pie">
          <div class="pg">
            <div class="ph" />
          </div>
          <div class="leg">
            <div v-for="p in pie" :key="p.label" class="lg">
              <span class="dot" :style="{ background: p.color }" />
              {{ p.label }} {{ p.value }}%
            </div>
          </div>
        </div>
        <div v-else class="bars">
          <div v-for="b in bars" :key="b.label" class="bi">
            <div class="bw"><div class="bf" :style="{ height: (b.value / maxBar) * 100 + '%' }" /></div>
            <div class="bl">{{ b.label }}</div>
          </div>
        </div>
      </div>
      <div class="tbl">
        <div class="th">
          <span>指标</span>
          <span>当前值</span>
          <span>目标值</span>
          <span>完成率</span>
        </div>
        <div v-for="r in table" :key="r.id" class="tr">
          <span>{{ r.name }}</span>
          <span class="cv">{{ r.current }}</span>
          <span class="tg">{{ r.target }}</span>
          <div class="pw">
            <div class="pf" :style="{ width: r.pct + '%', background: r.color }" />
            <span class="pt">{{ r.pct }}%</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.c {
  display: flex;
  flex-direction: column;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 8px;
  overflow: hidden;
}
.h {
  display: flex;
  align-items: center;
  background: rgb(var(--container-bg-color, 255 255 255));
}
.h :deep(.panel-header) {
  flex: 1;
  min-width: 0;
}
.acts {
  display: flex;
  align-items: center;
  margin-right: 16px;
  flex-shrink: 0;
}
.sel {
  padding: 5px 8px;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  font-size: 12px;
}
.b {
  flex: 1;
  padding: 16px;
  overflow-y: auto;
}
.stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
  margin-bottom: 14px;
}
.si {
  background: var(--fill-2, rgb(247, 248, 250));
  border-radius: 8px;
  padding: 12px;
  text-align: center;
}
.sl {
  font-size: 11px;
  color: #9ca3af;
  margin-bottom: 6px;
}
.sv {
  font-size: 20px;
  font-weight: 700;
  margin-bottom: 4px;
}
.sc {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: 11px;
  padding: 2px 6px;
  border-radius: 10px;
}
.sc.up {
  background: rgba(82, 196, 26, 0.1);
  color: #52c41a;
}
.sc.down {
  background: rgba(245, 34, 45, 0.1);
  color: #f5222d;
}
.chart {
  background: var(--fill-2, rgb(247, 248, 250));
  border-radius: 10px;
  padding: 14px;
  margin-bottom: 14px;
  height: 200px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.bars {
  display: flex;
  align-items: flex-end;
  justify-content: space-around;
  width: 100%;
  height: 100%;
  padding-bottom: 20px;
  border-bottom: 1px solid #e5e7eb;
}
.bi {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}
.bw {
  width: 30px;
  height: 150px;
  background: var(--fill-3, rgb(240, 241, 245));
  border-radius: 4px;
  display: flex;
  align-items: flex-end;
  overflow: hidden;
}
.bf {
  width: 100%;
  background: linear-gradient(to top, #1890ff, #69c0ff);
  border-radius: 4px 4px 0 0;
}
.bl {
  font-size: 11px;
  color: #666;
}
.pie {
  display: flex;
  align-items: center;
  gap: 24px;
}
.pg {
  width: 130px;
  height: 130px;
  border-radius: 50%;
  position: relative;
  background: conic-gradient(#1890ff 0deg 162deg, #52c41a 162deg 270deg, #fa8c16 270deg 324deg, #d9d9d9 324deg 360deg);
}
.ph {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 70px;
  height: 70px;
  background: var(--fill-2, rgb(247, 248, 250));
  border-radius: 50%;
}
.leg {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.lg {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #666;
}
.dot {
  width: 10px;
  height: 10px;
  border-radius: 2px;
}
.tbl {
  background: var(--fill-2, rgb(247, 248, 250));
  border-radius: 10px;
  overflow: hidden;
}
.th {
  display: grid;
  grid-template-columns: 1fr 90px 90px 130px;
  padding: 10px 14px;
  background: var(--fill-3, rgb(240, 241, 245));
  font-size: 12px;
  font-weight: 600;
  color: #666;
}
.tr {
  display: grid;
  grid-template-columns: 1fr 90px 90px 130px;
  padding: 10px 14px;
  font-size: 13px;
  color: #374151;
  align-items: center;
  border-top: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.cv {
  font-weight: 600;
}
.tg {
  color: #9ca3af;
}
.pw {
  display: flex;
  align-items: center;
  gap: 6px;
}
.pf {
  height: 6px;
  border-radius: 3px;
  flex: 1;
}
.pt {
  font-size: 11px;
  font-weight: 600;
  color: #666;
  min-width: 32px;
}
</style>
