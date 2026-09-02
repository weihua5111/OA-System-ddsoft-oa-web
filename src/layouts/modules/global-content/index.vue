<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { LAYOUT_SCROLL_EL_ID } from '@sa/materials';
import { useAppStore } from '@/store/modules/app';
import { useThemeStore } from '@/store/modules/theme';
import { useRouteStore } from '@/store/modules/route';
import { useTabStore } from '@/store/modules/tab';

// 20260817-性能优化（4-H）：路由 chunk 加载时的内容区骨架屏（替代 NSpin 转圈）
import Skeleton from '@/components/Skeleton/skeleton.vue';

defineOptions({
  name: 'GlobalContent',
  inheritAttrs: false
});

interface Props {
  /** Show padding for content */
  showPadding?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  showPadding: true
});

const appStore = useAppStore();
const themeStore = useThemeStore();
const routeStore = useRouteStore();
const tabStore = useTabStore();

const route = useRoute();
const transitionName = computed(() => (themeStore.page.animate ? themeStore.page.animateMode : ''));
const footerVar = computed(() => themeStore.footer.visible);

/** 企业微信纯路由子页面（/wecom/workbench、/wecom/services 等，不含 /wecom 主页）统一 10px 边距 */
const isWecomDetailPage = computed(() => route.path.startsWith('/wecom/'));

/** 通用背景样式（纯色/渐变/图片），用户未设时返回空对象——空对象时仍由 <component> 上的 bg-layout 兜底 */
const bgStyle = computed(() => themeStore.backgroundStyle);

/** 用户是否设置了背景：有 backgroundStyle 时移除子级 bg-layout 实色覆盖，让父级 bgStyle 透出；未设置时保留 bg-layout 兜底（macOS 紫调/暗色）
   注意：image 类型但 image 字段为空时 backgroundImage='none'，等价于无背景，按未设处理 */
const hasCustomBackground = computed(() => {
  const style = themeStore.backgroundStyle;
  if (Object.keys(style).length === 0) return false;
  // image 类型但 URL 为空，按未设处理
  if (style.backgroundImage === 'none') return false;
  return true;
});

const componentClass = computed(() => ({
  'p-16px': props.showPadding,
  'footer-var': footerVar,
  'flex-grow min-h-0 transition-300': true,
  'bg-layout': !hasCustomBackground.value
}));

function resetScroll() {
  const el = document.querySelector(`#${LAYOUT_SCROLL_EL_ID}`);

  el?.scrollTo({ left: 0, top: 0 });
}
</script>

<template>
  <!-- 纵向 flex + min-h-0：子路由（如设计器）才能在 flex 容器内正确限高，避免整页被撑高后出现双滚动条 -->
  <div class="h-full min-h-0 flex flex-col" :class="{ 'p-10px': isWecomDetailPage }" :style="bgStyle" v-bind="$attrs">
    <RouterView v-slot="{ Component, route }">
      <Transition
        :name="transitionName"
        mode="out-in"
        @before-leave="appStore.setContentXScrollable(true)"
        @after-leave="resetScroll"
        @after-enter="appStore.setContentXScrollable(false)"
      >
        <!-- 20260718-陈伟华-修复：只渲染有效的组件，避免 "Invalid vnode type when creating vnode: undefined" 警告
             这通常发生在动态导入的组件还没加载完成时就尝试渲染 -->
        <!-- 20260822-性能优化：增加 :max="15" 缓存上限。
             此前 KeepAlive 无上限，配合全量缓存名单导致长会话内存无限膨胀；
             超过 15 个缓存页时，Vue 自动销毁"最久未被访问"的缓存组件（标准 LRU 行为），
             被销毁的页面下次进入时重新加载，对日常使用几乎无感。 -->
        <KeepAlive v-if="Component" :include="routeStore.cacheRoutes" :exclude="routeStore.excludeCacheRoutes" :max="15">
          <component
            :is="Component"
            v-if="appStore.reloadFlag"
            :key="tabStore.getTabIdByRoute(route)"
            :class="componentClass"
          />
        </KeepAlive>
        <!-- 20260817-性能优化（4-H）：组件 chunk 加载时的内容区骨架屏（替代 NSpin 转圈，感知性能更好） -->
        <div v-else class="flex-grow min-h-0 bg-layout overflow-hidden">
          <div class="content-skeleton">
            <div class="content-skeleton__header">
              <Skeleton type="text" :height="'18px'" width="30%" />
              <Skeleton type="rect" :height="'32px'" width="120px" />
            </div>
            <div class="content-skeleton__card bg-container">
              <Skeleton type="text" :height="'14px'" width="60%" />
              <Skeleton type="text" :height="'14px'" />
              <Skeleton type="text" :height="'14px'" />
              <Skeleton type="text" :height="'14px'" width="80%" />
            </div>
          </div>
        </div>
      </Transition>
    </RouterView>
  </div>
</template>

<style>
.footer-var {
  --calc-footer-height: var(--soy-footer-height);
}
</style>

<!-- 20260817-性能优化（4-H）：内容区骨架屏样式 -->
<style scoped>
.content-skeleton {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 16px;
}

.content-skeleton__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

/* 20260829-macOS：background 由硬编码 #fff 改为 bg-container 类（走主题变量），
   否则暗色模式下骨架屏是一块突兀的白色。圆角 8px 已符合 macOS 卡片规范。 */
.content-skeleton__card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  border-radius: 8px;
}
</style>
