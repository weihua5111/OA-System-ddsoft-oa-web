<script setup lang="ts">
// 20261127-chenweihua：问答子系统左侧导航（品牌区 + 分组导航 + 数据源状态页脚），手法同 /partner、/pm。
// 依赖：nav.ts（唯一菜单来源）、demo/mode、useAuth（管理入口按 answer:admin:list 门控）、vue-router。
// 被依赖：answer-shell.vue。
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NIcon } from 'naive-ui';
import { ChatbubbleEllipsesOutline } from '@vicons/ionicons5';
import { useAuth } from '@/hooks/business/auth';
import { demoMode } from '../demo/mode';
import { ANSWER_NAV, isAnswerNavActive } from '../nav';

const route = useRoute();
const router = useRouter();
const { hasAuth } = useAuth();

const groups = computed(() =>
  ANSWER_NAV.map(group => ({
    ...group,
    items: group.items.filter(item => !item.perm || hasAuth(item.perm))
  })).filter(group => group.items.length)
);

function go(path: string): void {
  if (route.path === path) return;
  router.push(path);
}
</script>

<template>
  <aside class="answer-side">
    <div class="brand">
      <div class="brand-mark">
        <NIcon :size="20"><ChatbubbleEllipsesOutline /></NIcon>
      </div>
      <div class="brand-text">
        <strong>知识问答</strong>
        <span>Q&amp;A · 企业知识交流</span>
      </div>
    </div>

    <nav class="nav">
      <div v-for="g in groups" :key="g.title" class="nav-group">
        <div class="nav-title">{{ g.title }}</div>
        <button
          v-for="it in g.items"
          :key="it.path"
          class="nav-item"
          :class="{ active: isAnswerNavActive(it, route.path) }"
          @click="go(it.path)"
        >
          <NIcon class="nav-ico" :size="17"><component :is="it.icon" /></NIcon>
          <span class="nav-label">{{ it.title }}</span>
        </button>
      </div>
    </nav>

    <div class="side-foot">
      <span class="foot-dot" :class="{ live: !demoMode }" />
      {{ demoMode ? '静态演示数据' : '后台服务 · 实时' }}
    </div>
  </aside>
</template>

<style scoped>
.answer-side {
  width: 216px;
  flex: 0 0 216px;
  display: flex;
  flex-direction: column;
  min-height: 0;
  background: var(--pv-surface);
  border-right: 1px solid var(--pv-border-soft);
}

.brand {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 18px 16px 14px;
}

.brand-mark {
  flex: 0 0 auto;
  width: 38px;
  height: 38px;
  display: grid;
  place-items: center;
  border-radius: var(--pv-radius);
  background: var(--pv-primary-soft);
  color: var(--pv-primary);
}

.brand-text strong {
  display: block;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.3;
  color: var(--pv-text);
}

.brand-text span {
  display: block;
  margin-top: 2px;
  font-size: 11px;
  letter-spacing: 0.02em;
  color: var(--pv-muted);
}

.nav {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 4px 8px 12px;
}

.nav-group + .nav-group {
  margin-top: 10px;
}

.nav-title {
  padding: 6px 10px 4px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.06em;
  color: var(--pv-faint);
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  height: 34px;
  padding: 0 10px;
  border: 0;
  border-radius: var(--pv-radius-sm);
  background: transparent;
  color: var(--pv-text-2);
  font-size: 13px;
  text-align: left;
  cursor: pointer;
  transition:
    background-color 0.16s ease,
    color 0.16s ease;
}

.nav-item:hover {
  background: var(--pv-fill);
  color: var(--pv-text);
}

.nav-item.active {
  background: var(--pv-primary-soft);
  color: var(--pv-primary);
  font-weight: 600;
}

.nav-ico {
  flex: 0 0 auto;
  opacity: 0.85;
}

.nav-label {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.side-foot {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 12px 16px 14px;
  border-top: 1px solid var(--pv-border-soft);
  font-size: 11px;
  color: var(--pv-faint);
}

.foot-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--pv-warning);
}

.foot-dot.live {
  background: var(--pv-success);
}

/* 窄屏：侧栏收成顶部横向导航条，避免 216px 固定宽度在手机上挤掉内容区 */
@media (max-width: 860px) {
  .answer-side {
    width: 100%;
    flex: 0 0 auto;
    flex-direction: row;
    align-items: center;
    border-right: 0;
    border-bottom: 1px solid var(--pv-border-soft);
  }

  .brand,
  .nav-title,
  .side-foot {
    display: none;
  }

  .nav {
    display: flex;
    gap: 6px;
    width: 100%;
    padding: 8px 10px;
    overflow-x: auto;
    overflow-y: hidden;
  }

  .nav-group {
    display: flex;
    flex: 0 0 auto;
    gap: 4px;
    margin-top: 0;
  }

  .nav-item {
    flex: 0 0 auto;
    width: auto;
    height: 32px;
    padding: 0 12px;
  }
}
</style>
