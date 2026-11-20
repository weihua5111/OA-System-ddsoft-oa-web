<!--
  20261006-chenweihua
  RankingPanelViewer — 绩效排行榜（前三名 + 列表 + 进度条）
-->
<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 接入 PanelHeader 标题契约（title/showBuiltinTitle/builtinMore + more 事件分发）
 */
import { computed, ref } from 'vue';
import PanelHeader, { type MoreAction } from '../shared/PanelHeader.vue';

interface RankingConfig {
  title?: string;
  showBuiltinTitle?: boolean;
  builtinMore?: MoreAction;
}

const props = withDefaults(
  defineProps<{
    config: RankingConfig;
    width?: number;
    height?: number;
  }>(),
  { width: 520, height: 640 }
);

const emit = defineEmits<{
  (e: 'more', action: MoreAction): void;
}>();

const range = ref('week');

const top = ref([
  { id: 1, name: '张明', dept: '技术研发部', score: 98, rank: 1, bg: '#fff9e6', bc: '#ffd700', mc: '#b45309' },
  { id: 2, name: '李华', dept: '市场营销部', score: 95, rank: 2, bg: '#f3f4f6', bc: '#c0c0c0', mc: '#4b5563' },
  { id: 3, name: '王芳', dept: '人力资源部', score: 92, rank: 3, bg: '#fff7ed', bc: '#cd7f32', mc: '#92400e' }
]);

const list = ref([
  { id: 4, name: '刘强', dept: '财务部', score: 89 },
  { id: 5, name: '陈静', dept: '技术研发部', score: 87 },
  { id: 6, name: '赵伟', dept: '产品部', score: 85 },
  { id: 7, name: '周敏', dept: '市场营销部', score: 82 },
  { id: 8, name: '吴涛', dept: '技术研发部', score: 80 }
]);

const maxScore = computed(() => Math.max(...top.value.map(t => t.score), ...list.value.map(l => l.score)));

const title = computed(() => props.config?.title || '绩效排行榜');

function handleMore(action: MoreAction) {
  emit('more', action);
  if (!action.enabled || !action.url) return;
  if (action.openMode === 'router') window.location.href = action.url;
  else window.open(action.url, '_blank', 'noopener,noreferrer');
}
</script>

<template>
  <div class="c" :style="{ width: `${props.width}px`, height: `${props.height}px` }">
    <div class="h">
      <PanelHeader
        :title="title"
        :show-title="props.config?.showBuiltinTitle"
        :more="props.config?.builtinMore"
        @more="handleMore"
      />
      <div class="tabs">
        <button class="tb" :class="{ active: range === 'day' }" @click="range = 'day'">日</button>
        <button class="tb" :class="{ active: range === 'week' }" @click="range = 'week'">周</button>
        <button class="tb" :class="{ active: range === 'month' }" @click="range = 'month'">月</button>
      </div>
    </div>
    <div class="b">
      <div class="top3">
        <div
          v-for="item in top"
          :key="item.id"
          class="tc"
          :style="{ background: item.bg, order: item.rank === 1 ? 2 : item.rank === 2 ? 1 : 3 }"
        >
          <div class="badge" :style="{ background: item.bc }">{{ item.rank }}</div>
          <div class="av">{{ item.name[0] }}</div>
          <div class="nm">{{ item.name }}</div>
          <div class="dp">{{ item.dept }}</div>
          <div class="sc" :style="{ color: item.mc }">{{ item.score }}</div>
        </div>
      </div>
      <div class="lst">
        <div v-for="(item, i) in list" :key="item.id" class="lr">
          <span class="rn">{{ i + 4 }}</span>
          <span class="la">{{ item.name[0] }}</span>
          <div class="li">
            <div class="ln">{{ item.name }}</div>
            <div class="ld">{{ item.dept }}</div>
          </div>
          <div class="pb"><div class="pf" :style="{ width: (item.score / maxScore) * 100 + '%' }" /></div>
          <span class="ls">{{ item.score }}</span>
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
  padding: 12px 16px;
  border-bottom: 1px solid #e5e7eb;
  gap: 12px;
}
.h :deep(.panel-header) {
  flex: 1;
  min-width: 0;
}
.tabs {
  display: flex;
  gap: 4px;
}
.tb {
  padding: 4px 10px;
  border: 1px solid #d1d5db;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 6px;
  font-size: 12px;
  cursor: pointer;
  color: #4b5563;
}
.tb.active {
  background: #2563eb;
  color: #fff;
  border-color: #2563eb;
}
.b {
  flex: 1;
  padding: 16px;
  overflow-y: auto;
}
.top3 {
  display: flex;
  justify-content: center;
  gap: 8px;
  margin-bottom: 16px;
}
.tc {
  flex: 1;
  max-width: 140px;
  text-align: center;
  padding: 14px 10px;
  border-radius: 10px;
  position: relative;
}
.badge {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 700;
  color: #fff;
  position: absolute;
  top: -8px;
  left: 50%;
  transform: translateX(-50%);
}
.av {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: #e5e7eb;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  font-weight: 700;
  color: #374151;
  margin: 8px auto 6px;
}
.nm {
  font-size: 13px;
  font-weight: 600;
  color: #111827;
}
.dp {
  font-size: 11px;
  color: #9ca3af;
  margin-top: 2px;
}
.sc {
  font-size: 20px;
  font-weight: 700;
  margin-top: 4px;
}
.lst {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.lr {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  background: #f9fafb;
  border-radius: 8px;
}
.rn {
  width: 22px;
  text-align: center;
  font-size: 13px;
  font-weight: 600;
  color: #6b7280;
}
.la {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: #e5e7eb;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 600;
  color: #374151;
}
.li {
  flex: 1;
  min-width: 0;
}
.ln {
  font-size: 13px;
  color: #111827;
}
.ld {
  font-size: 11px;
  color: #9ca3af;
}
.pb {
  flex: 1;
  height: 6px;
  background: #e5e7eb;
  border-radius: 3px;
  overflow: hidden;
  max-width: 120px;
}
.pf {
  height: 100%;
  background: #3b82f6;
  border-radius: 3px;
}
.ls {
  font-size: 14px;
  font-weight: 700;
  color: #2563eb;
  min-width: 28px;
  text-align: right;
}
</style>
