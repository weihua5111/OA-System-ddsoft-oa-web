<script setup lang="ts">
// 20261115-mavis：对外采购网站外壳（站点公告条 + 顶栏 + 内容插槽 + 页脚 + 窄屏底部导航 + toast 提示挂载）。
// 依赖：vue-router（全局搜索落点）、demo/identity.ts（底部导航的工作台落点）、demo/store.ts（toast 队列）、PqSiteHeader、PqSiteFooter。
// 被依赖：views/partner/procurement/site/** 全部对外页面。
// 约束：配色一律走 --pv-* 别名（映射 OA 主题令牌），随明暗与主色联动；公告条关闭态记 sessionStorage，
// 不污染其他页面与后续会话；对外页面不 import partner-shell.vue（内部作业台外壳）。
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ROLE_LANDING, currentIdentity } from '../../demo/identity';
import { dismissToast, toasts } from '../../demo/store';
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
    <PqSiteHeader @search="onSearch">
      <template #extra>
        <slot name="header-extra" />
      </template>
    </PqSiteHeader>

    <!-- 20261117-chenweihua：公告条按需求移到 header 之下、main 之上 -->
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

    <!-- toast 提示挂载：对外页 pushToast（报名/保证金/投标的校验与结果反馈）统一在此渲染，口径与内部 partner-shell 一致 -->
    <TransitionGroup name="pv-toast" tag="div" class="toast-wrap">
      <div v-for="t in toasts" :key="t.id" class="toast" :class="t.type">
        <span class="toast-ico" />
        <span class="toast-text">{{ t.text }}</span>
        <button
          v-if="t.undo"
          class="toast-undo"
          @click="
            t.undo();
            dismissToast(t.id);
          "
        >
          撤销
        </button>
        <button class="toast-close" @click="dismissToast(t.id)">×</button>
      </div>
    </TransitionGroup>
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
  --pv-success: rgb(var(--success-color));
  --pv-warning: rgb(var(--warning-color));
  --pv-error: rgb(var(--error-color));
  --pv-info: rgb(var(--info-color));
  --pv-radius: 6px;
  --pv-radius-sm: 4px;

  /* 20261115-mavis：修复「页面没法下拉看到底部」。对外页挂在 layout.blank 下，
     其根与 GlobalContent 的 page-host 都是 h-full + overflow-hidden（窗口本身不滚动），
     外壳原来 min-height:100vh 走文档流，超出视口的内容被 page-host 直接裁剪、无任何滚动容器。
     改为外壳自身即滚动容器（与 partner-shell 的 .pv-content 同一手法）：
     height:100% 撑满内容区、overflow-y:auto 承担滚动，吸顶顶栏在本容器内 sticky 生效。 */
  height: 100%;
  box-sizing: border-box;
  overflow-y: auto;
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
/* toast 提示：与内部 partner-shell 同一套口径（颜色走 --pv-*，随主题联动） */
.toast-wrap {
  position: fixed;
  right: 24px;
  bottom: 24px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  z-index: 100;
}
.toast {
  display: flex;
  align-items: center;
  gap: 10px;
  background: var(--pv-surface);
  border-radius: var(--pv-radius);
  padding: 12px 16px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
  border: 1px solid var(--pv-border-soft);
  border-left: 3px solid var(--pv-primary);
  min-width: 260px;
  max-width: 380px;
}
.toast.success {
  border-left-color: var(--pv-success);
}
.toast.warning {
  border-left-color: var(--pv-warning);
}
.toast.error {
  border-left-color: var(--pv-error);
}
.toast.info {
  border-left-color: var(--pv-info);
}
.toast-ico {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: currentColor;
}
.toast.success .toast-ico {
  color: var(--pv-success);
}
.toast.warning .toast-ico {
  color: var(--pv-warning);
}
.toast.error .toast-ico {
  color: var(--pv-error);
}
.toast.info .toast-ico {
  color: var(--pv-info);
}
.toast-text {
  flex: 1;
  font-size: 13px;
  color: var(--pv-text);
}
.toast-undo {
  background: var(--pv-primary);
  color: #fff;
  border: 0;
  padding: 4px 12px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.toast-close {
  background: transparent;
  border: 0;
  color: var(--pv-faint);
  font-size: 18px;
  cursor: pointer;
  line-height: 1;
}
.pv-toast-enter-active,
.pv-toast-leave-active {
  transition: all 0.2s cubic-bezier(0.22, 1, 0.36, 1);
}
.pv-toast-enter-from {
  opacity: 0;
  transform: translateX(40px);
}
.pv-toast-leave-to {
  opacity: 0;
  transform: translateX(40px) scale(0.95);
}
@media (max-width: 767px) {
  .pq-notice-inner {
    padding: 6px 12px;
  }
  .pq-container {
    padding: 12px;
  }
  /* 底部导航为 fixed，需给滚动容器留出底部净空，否则页脚被导航遮住（间距只用阶梯值）。
     20261115-mavis：净空从 .pq-main 移到 .pq-site（滚动容器）——原来只保护主内容，
     页脚排在 main 之后，滚到底时页脚最后 32px 仍会被 fixed 导航盖住。 */
  .pq-site {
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
  /* 窄屏底部导航占住视口底边，toast 上移避免被导航遮挡 */
  .toast-wrap {
    bottom: 48px;
  }
}
</style>
