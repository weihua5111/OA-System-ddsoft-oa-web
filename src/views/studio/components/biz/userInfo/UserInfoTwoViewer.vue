<!--
  20261006-chenweihua
  UserInfoTwoViewer — 用户信息(二)
  快捷工作台：标题栏 + 实时时钟 + 问候语 + 日期 + 天气 + 6宫格捷径
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * 用户信息(二)：快捷工作台
 * 对标 design/editor：问候语按时段 + 实时时钟每秒刷新 + 日期 + 天气 + 6 宫格
 */
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import Avatar from '../shared/Avatar.vue';
import { resolveBizValue } from '../../../core/data/bizData';

interface QuickItem {
  id: string;
  label: string;
  icon: string; // svg path d
  bgColor: string;
  count: number;
  /** 渲染用 SVG（数据层消毒后由 quickItems 注入） */
  iconSvg?: string;
}

interface UserInfoTwoConfig {
  name?: string;
  avatar?: string;
  title?: string;
  /** 是否显示标题栏（默认：true），与全局契约 showBuiltinTitle 对齐 */
  showBuiltinTitle?: boolean;
  /** 可覆盖自动问候语 */
  greeting?: string;
  /** 可覆盖自动日期 */
  date?: string;
  weather?: { icon?: string; temperature?: string };
  quickItems?: QuickItem[];
}

interface Props {
  config: UserInfoTwoConfig;
  width?: number;
  height?: number;
}

const props = withDefaults(defineProps<Props>(), { width: 360, height: 420 });
const emit = defineEmits<{ click: [id: string] }>();

const title = computed(() => props.config?.title || '快捷工作台');
const showTitle = computed(() => props.config?.showBuiltinTitle !== false);
// 20261013-chenweihua：同 UserInfoOne，昵称显式配空串时不再被顶成「未登录」。
const displayName = computed(() => resolveBizValue(props.config, 'name', { mock: '未登录' }) ?? '未登录');
const avatarUrl = computed(() => props.config?.avatar || '');

/* ---------- 时钟 ---------- */
const currentTime = ref('');
const currentDate = ref('');
let timer: ReturnType<typeof setInterval> | null = null;

function updateClock() {
  const now = new Date();
  currentTime.value = now.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  currentDate.value = now.toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long'
  });
}

onMounted(() => {
  updateClock();
  timer = setInterval(updateClock, 1000);
});
onUnmounted(() => {
  if (timer) clearInterval(timer);
});

/* ---------- 问候语 ---------- */
const greetingText = computed(() => {
  if (props.config?.greeting) return props.config.greeting;
  const h = new Date().getHours();
  if (h < 12) return '早上好';
  if (h < 18) return '下午好';
  return '晚上好';
});

/* ---------- 天气 ---------- */
const weatherIcon = computed(() => props.config?.weather?.icon || '☀️');
const weatherTemp = computed(() => props.config?.weather?.temperature || '26°C');

/* ---------- 6 宫格 ---------- */
const ICONS: Record<string, string> = {
  doc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>',
  check:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>',
  clock:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
  folder:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>',
  bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>'
};

const DEFAULT_ITEMS: QuickItem[] = [
  { id: 'apply', label: '发起申请', icon: 'doc', bgColor: '#1890ff', count: 0 },
  { id: 'todo', label: '待办任务', icon: 'check', bgColor: '#52c41a', count: 8 },
  { id: 'flow', label: '我的流程', icon: 'clock', bgColor: '#faad14', count: 3 },
  { id: 'fav', label: '我的收藏', icon: 'star', bgColor: '#f5222d', count: 0 },
  { id: 'file', label: '文件管理', icon: 'folder', bgColor: '#722ed1', count: 0 },
  { id: 'msg', label: '消息通知', icon: 'bell', bgColor: '#eb2f96', count: 12 }
];

const quickItems = computed(() => {
  const cfg = props.config?.quickItems;
  if (!cfg || cfg.length === 0) return DEFAULT_ITEMS;
  // 图标可能来自外部配置，渲染前统一消毒
  return cfg.map(c => ({
    ...c,
    iconSvg: sanitizeRichTextHtml(
      ICONS[c.icon] || c.icon || '<svg viewBox="0 0 24 24"/><circle cx="12" cy="12" r="10"/></svg>'
    )
  }));
});

function onClick(id: string) {
  emit('click', id);
}
</script>

<template>
  <div class="u2" :style="{ width: width + 'px', height: height + 'px' }">
    <!-- 标题栏 -->
    <div v-if="showTitle" class="u2__header">
      <span class="u2__title">{{ title }}</span>
      <span class="u2__clock">{{ currentTime }}</span>
    </div>

    <div class="u2__body">
      <!-- 欢迎区 -->
      <div class="u2__hero">
        <div class="u2__welcome">
          <Avatar :name="displayName" :src="avatarUrl" size="md" />
          <div class="u2__text">
            <div class="u2__greeting">{{ greetingText }}，{{ displayName }}！</div>
            <div class="u2__date">{{ currentDate }}</div>
          </div>
        </div>
        <div class="u2__weather">
          <span class="u2__weather-icon">{{ weatherIcon }}</span>
          <span class="u2__temp">{{ weatherTemp }}</span>
        </div>
      </div>

      <!-- 6 宫格 -->
      <div class="u2__grid">
        <button v-for="item in quickItems" :key="item.id" type="button" class="u2__cell" @click="onClick(item.id)">
          <div class="u2__icon" :style="{ background: item.bgColor }">
            <!-- eslint-disable-next-line vue/no-v-html -- iconSvg 已在 quickItems 数据层消毒，无 XSS 风险 -->
            <span v-html="sanitizeRichTextHtml(item.iconSvg)" />
          </div>
          <span class="u2__label">{{ item.label }}</span>
          <span v-if="item.count > 0" class="u2__count">{{ item.count }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.u2 {
  display: flex;
  flex-direction: column;
  background: var(--fill-2, rgb(247, 248, 250));
  border-radius: 12px;
  overflow: hidden;
  box-sizing: border-box;
}

/* 标题栏 */
.u2__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-bottom: 1px solid #e5e7eb;
}
.u2__title {
  font-size: 14px;
  font-weight: 600;
  color: #1f2937;
}
.u2__clock {
  font-size: 13px;
  font-weight: 500;
  color: #2563eb;
  font-variant-numeric: tabular-nums;
}

/* 主体 */
.u2__body {
  flex: 1;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow: auto;
}

/* 欢迎区 */
.u2__hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 10px;
  color: #fff;
}
.u2__welcome {
  display: flex;
  align-items: center;
  gap: 10px;
}
.u2__text {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.u2__greeting {
  font-size: 16px;
  font-weight: 600;
}
.u2__date {
  font-size: 11px;
  opacity: 0.9;
}
.u2__weather {
  display: flex;
  align-items: center;
  gap: 6px;
}
.u2__weather-icon {
  font-size: 24px;
  line-height: 1;
}
.u2__temp {
  font-size: 18px;
  font-weight: 700;
}

/* 6 宫格 */
.u2__grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}
.u2__cell {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 14px 6px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border: none;
  border-radius: 10px;
  cursor: pointer;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.05);
  transition:
    transform 0.15s,
    box-shadow 0.15s;
}
.u2__cell:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.08);
}
.u2__cell:active {
  transform: translateY(0);
}
.u2__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border-radius: 10px;
  color: #fff;
}
.u2__icon :deep(svg) {
  width: 20px;
  height: 20px;
}
.u2__label {
  font-size: 12px;
  color: #374151;
  font-weight: 500;
}
.u2__count {
  position: absolute;
  top: 6px;
  right: 6px;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  font-size: 10px;
  font-weight: 700;
  line-height: 16px;
  text-align: center;
  color: #fff;
  background: #ef4444;
  border-radius: 999px;
  box-sizing: border-box;
}
</style>
