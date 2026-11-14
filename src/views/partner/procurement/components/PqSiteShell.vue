<script setup lang="ts">
// 20261115-mavis：对外采购网站外壳（站点公告条 + 顶栏 + 内容插槽 + 页脚 + 窄屏底部导航）。
// 依赖：vue-router（全局搜索落点）、demo/identity.ts（底部导航的工作台落点）、PqSiteHeader、PqSiteFooter。
// 被依赖：views/partner/procurement/site/** 全部对外页面。
// 约束：配色一律走 --pv-* 别名（映射 OA 主题令牌），随明暗与主色联动；公告条关闭态记 sessionStorage，
// 不污染其他页面与后续会话；对外页面不 import partner-shell.vue（内部作业台外壳）。
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ROLE_LANDING, currentIdentity } from '../../demo/identity';
import PqSiteHeader from './PqSiteHeader.vue';
import PqSiteFooter from './PqSiteFooter.vue';

const props = withDefaults(
  defineProps<{
    maxWidth?: number | string;
    showFooter?: boolean;
    announcement?: string;
    announcementLink?: string;
    contentClass?: string;
  }>(),
  {
    maxWidth: 1280,
    showFooter: true,
    announcement: '演示环境：公告与结果公示均为静态演示数据；切换右上角身份可查看不同视角的可见范围。',
    announcementLink: '/procurement/notices',
    contentClass: ''
  }
);

const router = useRouter();

/** 公告条关闭态只记本标签页会话，不写 localStorage，避免用户长期看不到站点公告 */
const NOTICE_DISMISS_KEY = 'pq-site-notice-dismissed';

function isNoticeDismissed(): boolean {
  try {
    return sessionStorage.getItem(NOTICE_DISMISS_KEY) === '1';
  } catch {
    // 隐私模式 / 禁用存储时读不到，按未关闭处理，不阻断页面渲染
    return false;
  }
}

/** 同步读取而非挂载后补读，避免公告条先闪现再消失 */
const noticeVisible = ref(!isNoticeDismissed());

const containerStyle = computed(() => ({
  maxWidth: typeof props.maxWidth === 'number' ? `${props.maxWidth}px` : props.maxWidth
}));

/** 窄屏底部导航：工作台入口跟随当前身份落点，访客态给登录入口 */
const bottomNav = computed(() => {
  const landing = ROLE_LANDING[currentIdentity.value];
  const isGuest = currentIdentity.value === 'guest';
  return [
    { label: '首页', path: '/procurement' },
    { label: '采购公告', path: '/procurement/notices' },
    { label: '结果公示', path: '/procurement/results' },
    { label: isGuest ? '登录' : '工作台', path: isGuest ? '/procurement/login' : landing }
  ];
});

function dismissNotice(): void {
  noticeVisible.value = false;
  try {
    sessionStorage.setItem(NOTICE_DISMISS_KEY, '1');
  } catch {
    // 存储不可用时仅本次会话隐藏，刷新后重新出现
  }
}

function onSearch(keyword: string): void {
  router.push({ path: '/procurement/notices', query: keyword ? { keyword } : {} });
}
</script>

<template>
  <div class="pq-site">
    <div v-if="noticeVisible" class="pq-notice">
      <div class="pq-notice-inner">
        <span class="pq-notice-tag">公告</span>
        <RouterLink v-if="props.announcementLink" :to="props.announcementLink" class="pq-notice-text">
          {{ props.announcement }}
        </RouterLink>
        <span v-else class="pq-notice-text">{{ props.announcement }}</span>
        <NButton quaternary size="tiny" class="pq-notice-close" title="关闭公告" @click="dismissNotice">×</NButton>
      </div>
    </div>

    <PqSiteHeader @search="onSearch">
      <template #extra>
        <slot name="header-extra" />
      </template>
    </PqSiteHeader>

    <main class="pq-main">
      <div class="pq-container" :class="props.contentClass" :style="containerStyle">
        <slot />
      </div>
    </main>

    <PqSiteFooter v-if="props.showFooter">
      <slot name="footer-extra" />
    </PqSiteFooter>

    <nav class="pq-bottom">
      <RouterLink v-for="item in bottomNav" :key="item.path" :to="item.path" class="pq-bottom-item">
        {{ item.label }}
      </RouterLink>
    </nav>
  </div>
</template>

<style scoped>
/* 主题变量别名：映射 :root 主题令牌，随主题色 / 明暗模式联动 */
.pq-site {
  --pv-primary: rgb(var(--primary-color));
  --pv-primary-soft: rgb(var(--primary-color) / 0.12);
  --pv-primary-softer: rgb(var(--primary-color) / 0.07);
  --pv-surface: rgb(var(--container-bg-color));
  --pv-layout: rgb(var(--layout-bg-color));
  --pv-text: rgb(var(--base-text-color));
  --pv-text-2: rgb(var(--base-text-color) / 0.72);
  --pv-muted: rgb(var(--base-text-color) / 0.55);
  --pv-faint: rgb(var(--base-text-color) / 0.38);
  --pv-border: rgb(var(--base-text-color) / 0.12);
  --pv-border-soft: rgb(var(--base-text-color) / 0.08);
  --pv-fill: rgb(var(--base-text-color) / 0.045);
  --pv-radius: 6px;
  --pv-radius-sm: 4px;

  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background: var(--pv-layout);
  color: var(--pv-text);
}
.pq-notice {
  background: var(--pv-primary-softer);
  border-bottom: 1px solid var(--pv-border-soft);
}
.pq-notice-inner {
  max-width: 1280px;
  margin: 0 auto;
  padding: 6px 20px;
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.pq-notice-tag {
  flex: 0 0 auto;
  padding: 1px 7px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
  /* 主色底上的文字必须恒为白：--pv-surface 在暗色下是深灰，会与主色底撞色看不清 */
  color: #fff;
  font-size: 11px;
  font-weight: 600;
}
.pq-notice-text {
  flex: 1 1 auto;
  min-width: 0;
  color: var(--pv-text-2);
  text-decoration: none;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
a.pq-notice-text:hover {
  color: var(--pv-primary);
}
.pq-notice-close {
  flex: 0 0 auto;
  padding: 0;
  color: var(--pv-faint);
  font-size: 16px;
  line-height: 1;
}
.pq-notice-close:hover {
  color: var(--pv-primary);
}
.pq-main {
  flex: 1 1 auto;
}
.pq-container {
  margin: 0 auto;
  width: 100%;
  padding: 20px;
  box-sizing: border-box;
}
.pq-bottom {
  display: none;
}
@media (max-width: 767px) {
  .pq-notice-inner {
    padding: 6px 12px;
  }
  .pq-container {
    padding: 12px;
  }
  /* 底部导航为 fixed，需给内容区留出净空，否则页尾被遮住（间距只用阶梯值） */
  .pq-main {
    padding-bottom: 32px;
  }
  .pq-bottom {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 20;
    display: flex;
    background: var(--pv-surface);
    border-top: 1px solid var(--pv-border);
  }
  .pq-bottom-item {
    flex: 1 1 0;
    text-align: center;
    padding: 6px 4px;
    font-size: 12px;
    color: var(--pv-text-2);
    text-decoration: none;
  }
  .pq-bottom-item:hover {
    color: var(--pv-primary);
  }
}
</style>
