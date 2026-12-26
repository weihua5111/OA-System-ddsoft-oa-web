<script setup lang="ts">
import { computed, onMounted, onUnmounted, watch } from 'vue';
import { useRoute } from 'vue-router';
import { LAYOUT_SCROLL_EL_ID } from '@sa/materials';
import { useAppStore } from '@/store/modules/app';
import { useThemeStore } from '@/store/modules/theme';
import { useRouteStore } from '@/store/modules/route';
import { useTabStore } from '@/store/modules/tab';

// 20260817-性能优化（4-H）：路由 chunk 加载时的内容区骨架屏（替代 NSpin 转圈）
import Skeleton from '@/components/Skeleton/skeleton.vue';

const props = withDefaults(defineProps<Props>(), {
  showPadding: true
});

defineOptions({
  name: 'GlobalContent',
  inheritAttrs: false
});

interface Props {
  /** Show padding for content */
  showPadding?: boolean;
}

const appStore = useAppStore();
const themeStore = useThemeStore();
const routeStore = useRouteStore();
const tabStore = useTabStore();

const route = useRoute();
const transitionName = computed(() => (themeStore.page.animate ? themeStore.page.animateMode : ''));

/**
 * 20261113-修复「后台/被遮挡标签页里内容不可见但可点击」：
 * Vue <Transition> 的入场靠 requestAnimationFrame 推进（nextFrame 移除 *-enter-from）。
 * 当 document.visibilityState === 'hidden'（后台标签、窗口被遮挡）时 rAF 不触发，
 * `fade-slide-enter-from{opacity:0}` 永不移除 → 整块内容 opacity 0 却仍可交互（用户只能盲点）。
 * setTimeout 在 hidden 下仍会触发（仅节流），用它兜底强制收尾入场过渡，
 * 让内容可见性不依赖 rAF；正常可见场景该兜底在过渡早已完成后空跑，无副作用。
 */
let enterFallbackTimer: ReturnType<typeof setTimeout> | null = null;
function forceFinishEnter() {
  document.querySelectorAll('[class*="-enter-from"]').forEach(el => {
    Array.from(el.classList)
      .filter(c => /-enter-(from|active|to)$/.test(c))
      .forEach(c => el.classList.remove(c));
  });
}
function scheduleEnterFallback(delay = 350) {
  if (enterFallbackTimer) clearTimeout(enterFallbackTimer);
  enterFallbackTimer = setTimeout(forceFinishEnter, delay);
}
watch(
  () => route.fullPath,
  () => scheduleEnterFallback(),
  { immediate: true }
);
function onVisibilityChange() {
  scheduleEnterFallback(50);
}
onMounted(() => {
  document.addEventListener('visibilitychange', onVisibilityChange);
  scheduleEnterFallback();
});
onUnmounted(() => {
  document.removeEventListener('visibilitychange', onVisibilityChange);
  if (enterFallbackTimer) clearTimeout(enterFallbackTimer);
});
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
 *
 * 20261104-chenweihua-间距增加「页面级豁免」：meta.noPadding 为 true 的页面不注入间距。
 * 原有的 FULLSCREEN_NO_PADDING_PREFIXES 名单只作用于全屏模式（base-layout / blank-layout
 * 在调用处算好 show-padding 传进来），框架 Tab 模式下走的是 <GlobalContent /> 默认值 true，
 * 于是同一页面在新窗口贴边、在标签页里左右各空 16px。改成在此统一收口：
 * props.showPadding 是布局模式给的开关，meta.noPadding 是页面自己的声明，两者都允许才加间距。
 */
/**
 * 20261110-chenweihua：工作流详情页（业务表单 + 步骤条 + 意见区）内容密度高，
 * 外框留白由 16px 收到 12px，与其内部卡片间距保持一致。
 * 注意：不能直接把 p-16px 改成 p-12px —— page-host 是全站页面共用的外壳，
 * 那样会连带改掉所有其它页面的内容区留白。这里按路由精确限定，只影响该详情页。
 * 20261111-chenweihua：路由名实际是连字符形式（workflow-form-detail，见 base-layout），
 * 原先只匹配下划线形式导致条件永不成立、页面仍是 16px；两种写法与路径都纳入判断。
 * 20261115-chenweihua：伙伴管理（/partner）自带侧栏 + 顶栏外壳，外框留白由 16px 收到 12px，
 * 与外壳内容区（partner-shell .pv-content）的 12px 间距对齐；同样按路由前缀精确限定，
 * 不改全站其它页面的默认留白。
 */
const isCompactSpacingPage = computed(() => {
  const name = String(route.name ?? '');
  const path = String(route.path ?? '');
  return (
    name === 'workflow-form-detail' ||
    name.endsWith('workflow_form_detail') ||
    path.includes('/workflow/form-detail') ||
    path.startsWith('/partner') ||
    // 20261115-chenweihua：流程步骤设置页内容密度高，外框留白同样收到 12px，
    // 与其内部卡片间距对齐；按路径精确限定，不影响其他页面。
    path.includes('/workflow/workflow/step-settings')
  );
});

const hostClass = computed(() => {
  const paddingEnabled = props.showPadding && !route.meta.noPadding;
  return {
    'p-16px': paddingEnabled && !isCompactSpacingPage.value,
    'p-12px': paddingEnabled && isCompactSpacingPage.value,
    'footer-var': footerVar
  };
});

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
  <!--
 纵向 flex + min-h-0：子路由（如设计器）才能在 flex 容器内正确限高，避免整页被撑高后出现双滚动条。
       20260902-统一间距（p-16px）改在此容器注入，不依赖页面根元素 $attrs 透传，见 hostClass 注释
-->
  <!-- relative：骨架屏宿主 absolute inset-0 的定位基准（见下方骨架屏注释） -->
  <div class="page-host relative h-full min-h-0 flex flex-col" :class="hostClass" :style="bgStyle" v-bind="$attrs">
    <RouterView v-slot="{ Component, route }">
      <!-- 20260903-chenweihua：不用 mode="out-in"——离场动画与懒加载 chunk 就绪、v-if 翻转叠加会渲染失配，内容区偶发卡空白。 -->
      <Transition
        :name="transitionName"
        @before-leave="appStore.setContentXScrollable(true)"
        @after-leave="resetScroll"
        @after-enter="appStore.setContentXScrollable(false)"
      >
        <!--
 20260718-陈伟华-修复：只渲染有效的组件，避免 "Invalid vnode type when creating vnode: undefined" 警告
             这通常发生在动态导入的组件还没加载完成时就尝试渲染
-->
        <!--
 20260822-性能优化：增加 :max="15" 缓存上限。
             此前 KeepAlive 无上限，配合全量缓存名单导致长会话内存无限膨胀；
             超过 15 个缓存页时，Vue 自动销毁"最久未被访问"的缓存组件（标准 LRU 行为），
             被销毁的页面下次进入时重新加载，对日常使用几乎无感。
-->
        <KeepAlive
          v-if="Component"
          :include="routeStore.cacheRoutes"
          :exclude="routeStore.excludeCacheRoutes"
          :max="15"
        >
          <component
            :is="Component"
            v-if="appStore.reloadFlag"
            :key="tabStore.getTabIdByRoute(route)"
            :class="componentClass"
          />
        </KeepAlive>
        <!-- 20260817-性能优化（4-H）：组件 chunk 加载时的内容区骨架屏（替代 NSpin 转圈，感知性能更好） -->
        <!--
 【20261203-chenweihua】修复：刷新页面时内容区上方出现约半屏空白的根因在此。
             首次导航期间 Component 为 undefined 渲染本骨架屏，chunk 就绪后切到页面组件。
             Transition 未用 mode="out-in"（上文注释：用了会偶发卡空白），骨架屏 leave 与
             页面 enter 并存 ~0.3s；骨架屏宿主与页面根都是 flex-grow:1，在 page-host
             （flex 纵向容器）里平分高度——骨架屏淡出后视觉不可见却仍占着一半，
             页面被压到下半屏，上半屏就是用户看到的"刷新后上方大空白"。
             给宿主禁用过渡后 Vue 计算出时长为 0，骨架屏立即退场，并存期消失；
             页面组件自身的 enter 动画不受影响。
        -->
        <!--
 【20261203-chenweihua】骨架屏宿主改为绝对定位浮层（page-host 已加 relative 配合）。
             背景：Transition 未用 mode="out-in"（上文注释：用了会偶发卡空白），chunk 就绪
             切到页面组件时骨架屏 leave 与页面 enter 并存；骨架屏宿主此前是 flex-grow:1
             的流内元素，与页面根（也是 flex-grow:1）平分高度——骨架屏淡出后视觉不可见
             却占着一半，页面被压到下半屏，即"刷新后上方大空白"。曾尝试给宿主
             transition:none 让 leave 瞬时完成，实测在真实构建里仍有并存占位（样式竞争
             不可控）。改为绝对定位后宿主脱离文档流，无论过渡何时结束都不参与布局分配，
             页面永远独占内容区——这是不依赖过渡时序的根治方案。
        -->
        <div v-else class="content-skeleton-host absolute inset-0 overflow-hidden bg-layout">
          <div class="content-skeleton">
            <div class="content-skeleton__header">
              <Skeleton type="text" height="18px" width="30%" />
              <Skeleton type="rect" height="32px" width="120px" />
            </div>
            <div class="content-skeleton__card bg-container">
              <Skeleton type="text" height="14px" width="60%" />
              <Skeleton type="text" height="14px" />
              <Skeleton type="text" height="14px" />
              <Skeleton type="text" height="14px" width="80%" />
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

/*
  【20261207-chenweihua】修复"刷新/切页瞬间内容区上方出现约半屏空白"的真正根因。

  现象：刷新 /workflow/workflow/monitor 等页面时，内容区上半屏是空的，页面卡片被压到
        下半屏，数据加载完成后恢复正常。

  根因：本文件的 <Transition> 没有用 mode="out-in"（原因见模板注释：用了会偶发卡空白），
        切换瞬间「离场中的旧页面」与「进入中的新页面」会同时在 .page-host 里存在约 300ms。
        两者都是 .page-root.flex-grow，而 .page-host 是纵向 flex 容器，
        于是按 flex-grow 平分高度（实测内容区 799px → 旧页 400 + 新页 400），
        新页面就被压到下半屏；旧页面此时已淡出（opacity≈0）看不见，视觉上只剩"上方一大片空白"。
        刷新时路由会先重定向再回到原地址，必然触发一次页面切换，所以每次刷新都能看到。

  修法：离场中的旧页面本来就在淡出，不需要占布局高度——改成绝对定位原地浮层
        （四个方向按其自身内边距回缩到原内容盒，尺寸位置与离场前完全一致），
        它不再参与 flex 高度分配，新页面在切换瞬间就拿到整屏高度；旧页面继续淡出，
        交叉淡出的观感保持不变。与 20261203 的骨架屏绝对定位改造互补：
        那条管"骨架屏阶段"，这条管"页面切换阶段"。
*/
/* 离场页绝对定位要精确落回原内容盒，先把 page-host 自身的内边距暴露成变量
   （与 hostClass 的 p-16px / p-12px / 无间距三种情况一一对应） */
.page-host {
  --page-host-pad: 0px;
}

.page-host.p-16px {
  --page-host-pad: 16px;
}

.page-host.p-12px {
  --page-host-pad: 12px;
}

.page-host > .page-root[class*='-leave-active'] {
  position: absolute;
  top: var(--page-host-pad);
  right: var(--page-host-pad);
  bottom: var(--page-host-pad);
  left: var(--page-host-pad);
  /* 页面根可能自带 h-full（如 TableSiderLayout 的 NLayout），绝对定位下要按四边拉伸，
     否则 height:100% 会按 padding box 解析、比内容盒高出一圈 */
  height: auto;
  min-height: 0 !important;
  /* 离场页只负责淡出，不能再接收点击（避免"看不见的旧页面"挡住新页面） */
  pointer-events: none;
}
</style>

<!-- 20260817-性能优化（4-H）：内容区骨架屏样式 -->
<style scoped>
/* 【20261203-chenweihua】骨架屏宿主禁用过渡：宿主已是绝对定位浮层（不占布局），
   这里再禁过渡让 leave/enter 视觉上瞬时完成，避免淡入淡出残影。 */
.content-skeleton-host {
  transition: none !important;
}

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
  border-radius: var(--app-radius);
}
</style>
