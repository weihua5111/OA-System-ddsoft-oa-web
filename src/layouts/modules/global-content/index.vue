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

/** 通用背景样式（纯色/渐变/图片），用户未设时返回空对象——空对象时仍由 <component> 上的 bg-layout 兜底 */
const bgStyle = computed(() => themeStore.backgroundStyle);

/**
 * 用户设置了主题背景时，移除子级 bg-layout 实色覆盖，让根容器的背景透出；
 * 未设置时保留 bg-layout 兜底（亮色 macOS 紫调 / 暗色 28 28 30）。
 * 判定逻辑统一收敛在 themeStore.hasCustomBackground（image 类型但地址为空按未设处理）。
 */
const hasCustomBackground = computed(() => themeStore.hasCustomBackground);

/**
 * 自带全屏独立视觉的页面：登录页、可视化设计器、表单设计器。
 * 这些页面的首屏背景属于自身设计，不参与"页面根让位给系统背景"，否则会破坏观感。
 */
const STANDALONE_VISUAL_PAGE_PREFIXES = ['/login', '/design', '/form-create', '/svc/formdesign'];

const isStandaloneVisualPage = computed(() =>
  STANDALONE_VISUAL_PAGE_PREFIXES.some(prefix => route.path.startsWith(prefix))
);

/**
 * 内容包裹层（page-host）上的布局类：间距、底部留白、背景兜底。
 * 20260902-统一间距改为在 page-host 这一层注入，而不是依赖 <component :is> 的
 * $attrs 透传到页面根元素。原因：不少页面根元素是组件（NDialogProvider / 业务包装组件）
 * 或 scoped 写了 padding:0，导致 class 透传丢失或被覆盖，统一 16px 间距对这些页面失效
 * （典型：/portal/portal/carousel、/wecom/edit、/icon-generator）。
 * 把 padding 上移到 page-host 后，无论页面根元素是什么都能稳定拿到四周统一间距。
 */
const hostClass = computed(() => ({
  'p-16px': props.showPadding,
  'footer-var': footerVar
}));

const componentClass = computed(() => ({
  'flex-grow min-h-0 transition-300': true,
  'bg-layout': !hasCustomBackground.value,
  // 页面根标记：global.css 据此在"用户设置了系统背景"时去掉页面自身的实色底
  'page-root': !isStandaloneVisualPage.value,
  // 独立视觉页标记：global.css 据此把 NLayout 等骨架的透明规则排除在它及其后代之外，
  // 避免设计器/表单设计器自身的画布底色被系统背景顶掉
  'standalone-visual': isStandaloneVisualPage.value
}));

function resetScroll() {
  const el = document.querySelector(`#${LAYOUT_SCROLL_EL_ID}`);

  el?.scrollTo({ left: 0, top: 0 });
}
</script>

<template>
  <!-- 纵向 flex + min-h-0：子路由（如设计器）才能在 flex 容器内正确限高，避免整页被撑高后出现双滚动条。
       20260902-统一间距（p-16px）改在此容器注入，不依赖页面根元素 $attrs 透传，见 hostClass 注释 -->
  <div class="page-host h-full min-h-0 flex flex-col" :class="hostClass" :style="bgStyle" v-bind="$attrs">
    <RouterView v-slot="{ Component, route }">
      <Transition
        :name="transitionName"
        mode="out-in"
        @before-leave="appStore.setContentXScrollable(true)"
        @after-leave="resetScroll"
        @after-enter="appStore.setContentXScrollable(false)"
      >
        <!-- 20260902-修复偶发白屏（绿屏）：
             此前 <KeepAlive v-if="Component"> + <div v-else>骨架屏 都作为 Transition mode="out-in" 的
             直接子节点。点菜单跳转时懒加载 chunk 未就绪 → Component 短暂为 undefined →
             v-if 变 false 使 KeepAlive 被整体销毁（缓存全丢），同帧 v-else 骨架屏插入；
             chunk 就绪后 Component 变 truthy → KeepAlive 又被重建。out-in 的离开动画未结束时
             v-if/v-else 换子导致 vnode 渲染失配，页面偶尔渲染成空白，刷新才恢复。
             修复：KeepAlive 改为永久节点（v-if 下移到内层 <component>），缓存不再随组件加载态销毁；
             "只渲染有效组件"由 <component :is="Component" v-if="Component && reloadFlag"> 保证，
             避免 "Invalid vnode type ... undefined" 警告 -->
        <!-- 20260822-性能优化：增加 :max="15" 缓存上限（标准 LRU 行为，超过 15 个缓存页时
             自动销毁最久未访问的缓存组件，防止长会话内存无限膨胀）。 -->
        <KeepAlive :include="routeStore.cacheRoutes" :exclude="routeStore.excludeCacheRoutes" :max="15">
          <component
            :is="Component"
            v-if="Component && appStore.reloadFlag"
            :key="tabStore.getTabIdByRoute(route)"
            :class="componentClass"
          />
        </KeepAlive>
      </Transition>
      <!-- 20260817-性能优化（4-H）：组件 chunk 加载时的内容区骨架屏（替代 NSpin 转圈）。
           20260902-骨架屏改为 Transition 外层的独立 v-if，不再作为 KeepAlive 的 v-else 兄弟，
           避免与 out-in 过渡形成多子节点竞争 -->
      <div v-if="!Component || !appStore.reloadFlag" class="flex-grow min-h-0 bg-layout overflow-hidden">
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
   否则暗色模式下骨架屏是一块突兀的白色。圆角跟随主题 themeRadius（Naive 注入 --n-border-radius）。 */
.content-skeleton__card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  border-radius: var(--n-border-radius, 8px);
}
</style>
