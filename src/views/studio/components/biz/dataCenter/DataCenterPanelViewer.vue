<!--
  20261006-chenweihua
  DataCenterPanelViewer — 数据中心（统计卡片 + 趋势占位 + 排名列表）
  修复 design 侧 Math.random() 占位图 → 确定性数据
-->
<script setup lang="ts">
import { computed, ref } from 'vue';
import PanelHeader from '../shared/PanelHeader.vue';
import type { MoreAction } from '../shared/PanelHeader.vue';

interface DataCenterConfig {
  title?: string;
  showBuiltinTitle?: boolean;
  builtinMore?: MoreAction;
}

const props = withDefaults(
  defineProps<{
    config: DataCenterConfig;
    width?: number;
    height?: number;
  }>(),
  { width: 640, height: 520 }
);

const emit = defineEmits<{
  (e: 'more', action: MoreAction): void;
}>();

const title = computed(() => props.config?.title || '数据中心');
function handleMore(action: MoreAction) {
  emit('more', action);
  if (!action.enabled || !action.url) return;
  if (action.openMode === 'router') window.location.href = action.url;
  else window.open(action.url, '_blank', 'noopener,noreferrer');
}

const stats = ref([
  { id: 1, label: '总用户数', value: '12,845', trend: 12.5, color: '#1890ff', bg: '#e6f7ff' },
  { id: 2, label: '总收入', value: '¥258.6万', trend: 8.2, color: '#52c41a', bg: '#f6ffed' },
  { id: 3, label: '总订单', value: '3,567', trend: -3.1, color: '#fa8c16', bg: '#fff7e6' },
  { id: 4, label: '文件数量', value: '1,234', trend: 5.7, color: '#722ed1', bg: '#f9f0ff' }
]);

const bars = ref([45, 62, 38, 78, 55, 68, 50]);
const weekDays = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

const list = ref([
  { id: 1, name: '产品A', value: '8,234', pct: 85, color: '#1890ff' },
  { id: 2, name: '产品B', value: '4,567', pct: 62, color: '#52c41a' },
  { id: 3, name: '产品C', value: '2,890', pct: 45, color: '#fa8c16' },
  { id: 4, name: '产品D', value: '1,234', pct: 28, color: '#722ed1' },
  { id: 5, name: '其他', value: '890', pct: 15, color: '#d9d9d9' }
]);
</script>

<template>
  <div class="c" :style="{ width: `${props.width}px`, height: `${props.height}px` }">
    <PanelHeader :title="title" :show-title="config.showBuiltinTitle" :more="config.builtinMore" @more="handleMore" />
    <div class="b">
      <div class="grid">
        <div v-for="s in stats" :key="s.id" class="card" :style="{ background: s.bg }">
          <div class="icon" :style="{ color: s.color }">◆</div>
          <div class="info">
            <div class="val">{{ s.value }}</div>
            <div class="lbl">{{ s.label }}</div>
          </div>
          <div class="tr" :class="s.trend > 0 ? 'up' : 'down'">
            {{ s.trend > 0 ? '▲' : '▼' }} {{ Math.abs(s.trend) }}%
          </div>
        </div>
      </div>
      <div class="chart">
        <div class="ch">数据趋势</div>
        <div class="bars">
          <div v-for="(h, i) in bars" :key="i" class="bar" :style="{ height: h + '%' }"><div class="fill" /></div>
        </div>
        <div class="bls">
          <span v-for="d in weekDays" :key="d">{{ d }}</span>
        </div>
      </div>
      <div class="list">
        <div class="lh">
          <span>排名</span>
          <span>项目</span>
          <span>数值</span>
          <span>占比</span>
        </div>
        <div v-for="(item, i) in list" :key="item.id" class="lr">
          <span class="rn" :class="'r' + (i + 1)">{{ i + 1 }}</span>
          <span>{{ item.name }}</span>
          <span class="lv">{{ item.value }}</span>
          <div class="pb"><div class="pf" :style="{ width: item.pct + '%', background: item.color }" /></div>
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
.b {
  flex: 1;
  padding: 16px;
  overflow-y: auto;
}
.grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
  margin-bottom: 16px;
}
.card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px;
  border-radius: 8px;
}
.icon {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.8);
  border-radius: 8px;
  font-size: 18px;
}
.info {
  flex: 1;
}
.val {
  font-size: 18px;
  font-weight: 700;
  color: #111827;
}
.lbl {
  font-size: 12px;
  color: #6b7280;
  margin-top: 2px;
}
.tr {
  font-size: 11px;
  padding: 3px 8px;
  border-radius: 10px;
}
.tr.up {
  background: rgba(82, 196, 26, 0.1);
  color: #52c41a;
}
.tr.down {
  background: rgba(245, 34, 45, 0.1);
  color: #f5222d;
}
.chart {
  background: rgb(var(--container-bg-color, 255 255 255));
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  padding: 12px;
  margin-bottom: 16px;
}
.ch {
  font-size: 14px;
  font-weight: 600;
  color: #374151;
  margin-bottom: 10px;
}
.bars {
  height: 120px;
  display: flex;
  align-items: flex-end;
  justify-content: space-around;
  border-bottom: 1px solid #e5e7eb;
  padding-bottom: 6px;
}
.bar {
  width: 32px;
  display: flex;
  align-items: flex-end;
}
.fill {
  width: 100%;
  background: linear-gradient(to top, #1890ff, #69c0ff);
  border-radius: 4px 4px 0 0;
  height: 100%;
}
.bls {
  display: flex;
  justify-content: space-around;
  padding-top: 6px;
  font-size: 11px;
  color: #9ca3af;
}
.list {
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  overflow: hidden;
}
.lh {
  display: grid;
  grid-template-columns: 44px 1fr 80px 100px;
  padding: 10px 12px;
  background: #f9fafb;
  font-size: 12px;
  font-weight: 600;
  color: #4b5563;
}
.lr {
  display: grid;
  grid-template-columns: 44px 1fr 80px 100px;
  padding: 10px 12px;
  font-size: 13px;
  color: #374151;
  align-items: center;
  border-top: 1px solid #f3f4f6;
}
.rn {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 600;
  color: #fff;
}
.rn.r1 {
  background: #ffc53d;
}
.rn.r2 {
  background: #d9d9d9;
}
.rn.r3 {
  background: #d48806;
}
.rn.r4,
.rn.r5 {
  background: var(--fill-3, rgb(240, 241, 245));
  color: #666;
}
.lv {
  font-weight: 600;
}
.pb {
  height: 6px;
  background: var(--fill-3, rgb(240, 241, 245));
  border-radius: 3px;
  overflow: hidden;
}
.pf {
  height: 100%;
  border-radius: 3px;
}
</style>
