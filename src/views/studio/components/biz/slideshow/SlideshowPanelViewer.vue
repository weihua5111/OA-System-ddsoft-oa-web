<!--
  20261006-chenweihua
  SlideshowPanelViewer — 团队轮播（小组展示 + 成员卡片 + 活跃度）
  原 417 行；精简为纯 CSS 轮播
-->
<script setup lang="ts">
import { computed, ref } from 'vue';
import PanelHeader from '../shared/PanelHeader.vue';
import type { MoreAction } from '../shared/PanelHeader.vue';

interface SlideshowConfig {
  title?: string;
  showBuiltinTitle?: boolean;
  builtinMore?: MoreAction;
}

const props = withDefaults(
  defineProps<{
    config: SlideshowConfig;
    width?: number;
    height?: number;
  }>(),
  { width: 640, height: 520 }
);

const emit = defineEmits<{
  (e: 'more', action: MoreAction): void;
}>();

const title = computed(() => props.config?.title || '团队展示');
function handleMore(action: MoreAction) {
  emit('more', action);
  if (!action.enabled || !action.url) return;
  if (action.openMode === 'router') window.location.href = action.url;
  else window.open(action.url, '_blank', 'noopener,noreferrer');
}

const idx = ref(0);
const slides = ref([
  {
    id: 1,
    name: '前端开发组',
    count: 5,
    activity: 92,
    members: [
      { name: '张明', role: '组长', color: '#667eea' },
      { name: '李华', role: '工程师', color: '#764ba2' },
      { name: '王芳', role: '工程师', color: '#f56c6c' },
      { name: '刘强', role: '工程师', color: '#67c23a' }
    ]
  },
  {
    id: 2,
    name: '后端研发组',
    count: 6,
    activity: 88,
    members: [
      { name: '陈静', role: '组长', color: '#e6a23c' },
      { name: '赵伟', role: '架构师', color: '#09c3fc' },
      { name: '周敏', role: '工程师', color: '#909eff' },
      { name: '吴涛', role: '工程师', color: '#f56c6c' }
    ]
  },
  {
    id: 3,
    name: '产品设计组',
    count: 4,
    activity: 85,
    members: [
      { name: '孙丽', role: '组长', color: '#667eea' },
      { name: '郑刚', role: '设计师', color: '#764ba2' },
      { name: '钱伟', role: '设计师', color: '#67c23a' },
      { name: '冯敏', role: '产品经理', color: '#e6a23c' }
    ]
  }
]);

const total = computed(() => slides.value.length);
const prev = () => {
  idx.value = (idx.value - 1 + total.value) % total.value;
};
const next = () => {
  idx.value = (idx.value + 1) % total.value;
};
</script>

<template>
  <div class="c" :style="{ width: `${props.width}px`, height: `${props.height}px` }">
    <div class="h">
      <PanelHeader :title="title" :show-title="config.showBuiltinTitle" :more="config.builtinMore" @more="handleMore" />
      <span class="ct">{{ idx + 1 }} / {{ total }}</span>
    </div>
    <div class="b">
      <div class="carousel">
        <div class="track" :style="{ transform: `translateX(-${idx * 100}%)` }">
          <div v-for="s in slides" :key="s.id" class="slide">
            <div class="sg">
              <div class="sh">
                <span class="sn">{{ s.name }}</span>
                <span class="sc">{{ s.count }}人</span>
              </div>
              <div class="grid">
                <div v-for="m in s.members" :key="m.name" class="mc">
                  <div class="av" :style="{ background: m.color }">{{ m.name[0] }}</div>
                  <div class="mn">{{ m.name }}</div>
                  <div class="mr">{{ m.role }}</div>
                </div>
              </div>
              <div class="sf">⏱ 本周活跃度: {{ s.activity }}%</div>
            </div>
          </div>
        </div>
      </div>
      <div class="nav">
        <button :disabled="idx === 0" @click="prev">‹</button>
        <div class="dots">
          <span v-for="(_, i) in slides" :key="i" :class="{ active: i === idx }" @click="idx = i" />
        </div>
        <button :disabled="idx === total - 1" @click="next">›</button>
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
.ct {
  margin-right: 16px;
  flex-shrink: 0;
  font-size: 13px;
  color: #9ca3af;
}
.b {
  flex: 1;
  padding: 14px;
  display: flex;
  flex-direction: column;
}
.carousel {
  flex: 1;
  overflow: hidden;
  border-radius: 10px;
}
.track {
  display: flex;
  transition: transform 0.35s ease;
  height: 100%;
}
.slide {
  flex: 0 0 100%;
  height: 100%;
  padding: 0 2px;
  box-sizing: border-box;
}
.sg {
  height: 100%;
  border-radius: 10px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  color: #fff;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}
.sh {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}
.sn {
  font-size: 16px;
  font-weight: 600;
}
.sc {
  font-size: 11px;
  background: rgba(255, 255, 255, 0.2);
  padding: 3px 10px;
  border-radius: 10px;
}
.grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
  flex: 1;
}
.mc {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  padding: 10px;
  background: rgba(255, 255, 255, 0.95);
  border-radius: 8px;
  color: #111827;
}
.av {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  font-weight: 700;
  color: #fff;
}
.mn {
  font-size: 12px;
  font-weight: 600;
}
.mr {
  font-size: 10px;
  color: #9ca3af;
}
.sf {
  font-size: 12px;
  opacity: 0.9;
  margin-top: 8px;
}
.nav {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 14px;
  margin-top: 10px;
}
.nav button {
  width: 28px;
  height: 28px;
  border: 1px solid #d1d5db;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 50%;
  cursor: pointer;
  font-size: 14px;
}
.nav button:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.dots {
  display: flex;
  gap: 6px;
}
.dots span {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #d1d5db;
  cursor: pointer;
  transition: all 0.2s;
}
.dots span.active {
  width: 18px;
  border-radius: 4px;
  background: #667eea;
}
</style>
