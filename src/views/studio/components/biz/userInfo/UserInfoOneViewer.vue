<!--
  20261006-chenweihua
  UserInfoOneViewer — 用户信息(一)
  对标 design/editor：标题栏 + Bell徽标 + 在线状态 + 3 统计 + 3 快捷操作 + 渐变紫背景
  保持极简、单一职责、零外部依赖
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * 用户信息(一)：完整对标 design/editor 版
 * 所有默认值通过 config 注入，fallback 为设计稿静态值
 */
import { computed } from 'vue';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import Avatar from '../shared/Avatar.vue';
import { resolveBizValue } from '../../../core/data/bizData';

interface UserInfoOneConfig {
  name?: string;
  avatar?: string;
  dept?: string;
  role?: string;
  /** 职位，默认回退到 role */
  position?: string;
  title?: string;
  /** 是否显示标题栏（默认：true），与全局契约 showBuiltinTitle 对齐 */
  showBuiltinTitle?: boolean;
  unreadCount?: number;
  online?: boolean;
  stats?: Array<{ label: string; value: number }>;
  quickActions?: Array<{ id: string; label: string; icon: string }>;
}

interface Props {
  config: UserInfoOneConfig;
  width?: number;
  height?: number;
}

const props = withDefaults(defineProps<Props>(), { width: 300, height: 260 });
const emit = defineEmits<{ action: [id: string] }>();

const title = computed(() => props.config?.title || '个人信息');
const showTitle = computed(() => props.config?.showBuiltinTitle !== false);
const unreadCount = computed(() => props.config?.unreadCount ?? 3);
const isOnline = computed(() => props.config?.online !== false);

// 20261013-chenweihua：`||` 把「用户清空昵称」当成未登录 ⇒ 清空后冒出「未登录」。
// 但这里保留「未登录」作为**真正没配**时的兜底，所以 ?? 后面仍要给默认值。
const displayName = computed(() => resolveBizValue(props.config, 'name', { mock: '未登录' }) ?? '未登录');
const avatarUrl = computed(() => props.config?.avatar || '');
const department = computed(() => props.config?.dept || '');
const position = computed(() => props.config?.position || props.config?.role || '');

/** 三统计：config > 默认值 */
const displayStats = computed(() => {
  const fallback = [
    { label: '待办任务', value: 8 },
    { label: '待审批', value: 5 },
    { label: '未读消息', value: 12 }
  ];
  const cfg = props.config?.stats;
  if (!cfg || cfg.length === 0) return fallback;
  return cfg;
});

/** 快捷操作：config > 默认值（内联 SVG 避免图标库依赖） */
const ACTIONS_FALLBACK = [
  {
    id: 'flow',
    label: '发起流程',
    iconSvg:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>'
  },
  {
    id: 'message',
    label: '消息中心',
    iconSvg:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>'
  },
  {
    id: 'setting',
    label: '个人设置',
    iconSvg:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06A1.65 1.65 0 0 0 4.67 15 1.65 1.65 0 0 0 3 13.51V13a2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 6.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06A1.65 1.65 0 0 0 9 4.67V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0-1 1.51z"/></svg>'
  }
];

const actions = computed(() => {
  const cfg = props.config?.quickActions;
  if (!cfg || cfg.length === 0) return ACTIONS_FALLBACK;
  // 若外部只传 label/icon 字符串，则 fallback 用通用 icon；渲染前统一消毒
  return cfg.map(c => ({
    id: c.id,
    label: c.label,
    iconSvg: sanitizeRichTextHtml(
      c.icon ||
        ACTIONS_FALLBACK.find(a => a.id === c.id)?.iconSvg ||
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/></svg>'
    )
  }));
});

function onAction(id: string) {
  emit('action', id);
}
</script>

<template>
  <div class="u1" :style="{ width: width + 'px', height: height + 'px' }">
    <!-- 标题栏 -->
    <div v-if="showTitle" class="u1__header">
      <span class="u1__title">{{ title }}</span>
      <span class="u1__bell" :class="{ 'u1__bell--zero': unreadCount <= 0 }">
        <svg class="u1__bell-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        <span class="u1__badge">{{ unreadCount }}</span>
      </span>
    </div>

    <div class="u1__body">
      <!-- 用户卡片 -->
      <div class="u1__card">
        <div class="u1__avatar-wrap">
          <Avatar :name="displayName" :src="avatarUrl" size="lg" />
          <div v-if="isOnline" class="u1__online">
            <span class="u1__dot" />
            在线
          </div>
        </div>
        <div class="u1__info">
          <div class="u1__name">{{ displayName }}</div>
          <div class="u1__position">{{ position }} · {{ department }}</div>
          <div class="u1__stats">
            <div v-for="s in displayStats" :key="s.label" class="u1__stat">
              <span class="u1__stat-val">{{ s.value }}</span>
              <span class="u1__stat-lbl">{{ s.label }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 快捷操作 -->
      <div class="u1__actions">
        <button v-for="a in actions" :key="a.id" type="button" class="u1__btn" @click="onAction(a.id)">
          <!-- eslint-disable-next-line vue/no-v-html -- iconSvg 已在 actions 数据层消毒，无 XSS 风险 -->
          <span class="u1__btn-icon" v-html="sanitizeRichTextHtml(a.iconSvg)" />
          <span>{{ a.label }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.u1 {
  display: flex;
  flex-direction: column;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 12px;
  overflow: hidden;
  color: #fff;
  box-sizing: border-box;
}

/* 标题栏 */
.u1__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  background: rgba(255, 255, 255, 0.08);
  backdrop-filter: blur(8px);
}
.u1__title {
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.2px;
}
.u1__bell {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  cursor: pointer;
  opacity: 1;
  transition: opacity 0.2s;
}
.u1__bell--zero {
  opacity: 0.45;
}
.u1__bell-icon {
  width: 18px;
  height: 18px;
  color: #fff;
}
.u1__badge {
  position: absolute;
  top: -4px;
  right: -6px;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  font-size: 10px;
  font-weight: 700;
  line-height: 16px;
  text-align: center;
  color: #fff;
  background: #ff4d4f;
  border-radius: 999px;
  box-sizing: border-box;
}

/* 主体 */
.u1__body {
  flex: 1;
  padding: 12px 14px 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  overflow: auto;
}

/* 用户卡片 */
.u1__card {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 10px;
  padding: 12px;
  color: #1f2937;
}
.u1__avatar-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}
.u1__online {
  display: flex;
  align-items: center;
  gap: 3px;
  font-size: 11px;
  color: #22c55e;
}
.u1__dot {
  width: 7px;
  height: 7px;
  background: #22c55e;
  border-radius: 50%;
  animation: u1-pulse 2s ease-in-out infinite;
}
@keyframes u1-pulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.45;
  }
}

.u1__info {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.u1__name {
  font-size: 17px;
  font-weight: 700;
  line-height: 1.2;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.u1__position {
  font-size: 12px;
  color: #6b7280;
}
.u1__stats {
  display: flex;
  gap: 12px;
  margin-top: 6px;
}
.u1__stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}
.u1__stat-val {
  font-size: 16px;
  font-weight: 700;
  color: #667eea;
}
.u1__stat-lbl {
  font-size: 11px;
  color: #9ca3af;
}

/* 快捷操作 */
.u1__actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.u1__btn {
  flex: 1 1 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-width: 72px;
  padding: 7px 10px;
  font-size: 12px;
  font-weight: 500;
  color: #4b5563;
  background: rgb(var(--container-bg-color, 255 255 255));
  border: none;
  border-radius: 8px;
  cursor: pointer;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
  transition:
    transform 0.12s,
    box-shadow 0.12s;
}
.u1__btn:hover {
  transform: translateY(-1px);
  box-shadow: 0 3px 8px rgba(0, 0, 0, 0.08);
}
.u1__btn:active {
  transform: translateY(0);
}
.u1__btn-icon {
  display: inline-flex;
  width: 14px;
  height: 14px;
  color: #6b7280;
}
</style>
