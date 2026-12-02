<script setup lang="ts">
/* eslint-disable no-underscore-dangle -- _node 是默认菜单树携带后台节点的既有约定（见 use-default-menu），非本次新引入命名 */
/**
 * 20261117-chenweihua：顶栏应用按钮（九点图标）+ 内容自适应弹框
 *
 * - 按钮：material-symbols:apps（九个圆点，离线图标包已内置，不依赖远程请求）。
 * - 位置由配置决定：left=现折叠按钮位置（global-header 左侧插槽）；right=用户头像右边。
 *   组件按 position prop 只在自己负责的位置渲染，另一位置渲染空。
 * - 弹框内容随配置类型：
 *   menu=该节点子菜单的应用网格，样式1-6 对应UI参考图；
 *   url=「指定URL」内容：站内地址直接挂路由组件，站外地址才用 iframe
 *       （仅放行 http(s)/同源相对路径，防 javascript: 注入）；
 *   rest=剩余菜单，占位未实现。
 * - 弹框大小随内容自适应（NPopover 按内容撑开），仅限制不超出视口。
 * - 应用点击复用 useDefaultMenu.handleMenuSelect 统一分发；弹框内一律新浏览器窗口打开（见 clickLeaf），访问弹框仍遵循菜单配置。
 * - 样式1/6 中含子菜单的节点渲染为文件夹，点击下钻、可返回（参考图2的文件夹卡片）。
 */
import { type Component, computed, defineAsyncComponent, ref, shallowRef, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useElementBounding } from '@vueuse/core';
import { NPopover } from 'naive-ui';
import { useThemeStore } from '@/store/modules/theme';
import SmartIcon from '@/components/business/smart-icon/SmartIcon.vue';
import type { DefaultMenuOption } from '@/layouts/modules/global-menu/composables/use-default-menu';
import { useAppLauncher } from './use-app-launcher';

const props = defineProps<{
  /** 本实例负责的位置：left=折叠按钮处；right=头像右边 */
  position: 'left' | 'right';
}>();

defineOptions({ name: 'AppLauncher' });

const { appConfig, handleMenuSelect } = useAppLauncher();
// 20261120-chenweihua：弹框深色适配需读系统深浅色（html.dark class 的唯一开关，含 auto 跟随系统）
const themeStore = useThemeStore();

/** 有配置且位置匹配才渲染按钮（未配置时顶栏保持原折叠按钮） */
const active = computed(() => appConfig.value !== null && appConfig.value.pos === props.position);
/** 弹框内统一用非空配置（active 已保证非空） */
const cfg = computed(() => appConfig.value!);

// 弹框状态与下钻

const show = ref(false);
/**
 * 20261118-chenweihua：弹框内容是否已挂载过。
 * NPopover 用 display-directive="show" 后弹层不再随关闭销毁，但它在首次打开前就会渲染插槽，
 * 所以内容再用本标志兜一层：首次点击前不挂载（不提前发请求），首次打开后常驻，
 * 之后每次点击只是显隐切换，iframe / 内联页都不会重新加载，没有等待感。
 */
const opened = ref(false);
/**
 * 20261118-chenweihua：弹框锚点=标签栏容器左上角（global-tab 上的 data-app-launcher-anchor 标记）。
 * NPopover 的 x/y 会透传给 vueuc Follower 作为"点锚"（取代触发按钮的 rect），
 * 配合 placement=bottom-start，弹框左上角就精确落在 (x, y)=容器左上角；
 * useElementBounding 经 ResizeObserver+窗口 resize/scroll 自动重算，侧栏收扩、窗口缩放都跟随，无需手动测量。
 */
const anchorEl = ref<HTMLElement | null>(null);
const { left: anchorLeft, top: anchorTop, update: updateAnchor } = useElementBounding(anchorEl);
/** 样式1/6 文件夹下钻栈：空栈=配置节点根目录 */
const drillStack = ref<DefaultMenuOption[]>([]);
/** 当前目录（下钻栈顶，未下钻时为配置节点） */
const current = computed(() => drillStack.value[drillStack.value.length - 1] ?? cfg.value.option);
/** 当前目录的子项（应用/文件夹/分组） */
const items = computed(() => current.value.children ?? []);

/** 弹框开关：关闭时清空下钻栈，下次打开回到根目录 */
function handleShowChange(value: boolean) {
  show.value = value;
  if (value) {
    opened.value = true;
    // 20261118-chenweihua：锚点是布局节点，首次打开时必然已渲染；懒取并缓存，
    // 取到后立即同步重算一次坐标，保证弹框首帧就落在容器左上角（不等 ResizeObserver 异步回调）
    if (!anchorEl.value) {
      anchorEl.value = document.querySelector<HTMLElement>('[data-app-launcher-anchor]');
      updateAnchor();
    }
  } else drillStack.value = [];
}

/** 叶子应用点击：关闭弹框并清空下钻栈，再走菜单统一点击分发 */
function clickLeaf(item: DefaultMenuOption) {
  show.value = false;
  // 20261117-chenweihua：受控 NPopover 程序化关闭不会触发 @update:show，
  // 必须在此手动清空下钻栈，否则下次打开会残留上次的文件夹层级
  drillStack.value = [];
  // 20261120-chenweihua：弹框内打开的应用一律新浏览器窗口，不受节点自身打开方式配置限制（仅本弹框单独处理）：
  // 浅克隆 item 并只覆盖 _node.openWay='newPage'——resolveOpenBehavior 优先读 openWay，
  // 会盖过旧字段 open_way/urlOpen 的任意配置；分发端对带 _node 的传入项原样使用，
  // 克隆不会污染原菜单树，侧栏等其它入口仍按节点配置打开。
  // verifyType/href 等其余字段原样保留，访问门禁/访问弹框逻辑不变，
  // 无验证配置时 window.open 仍在用户手势同步链内，不会被浏览器拦截。
  handleMenuSelect(item.key, { ...item, _node: { ...item._node, openWay: 'newPage' } });
}

/** 文件夹点击：下钻展示其子菜单 */
function enterFolder(item: DefaultMenuOption) {
  drillStack.value.push(item);
}

/** 返回上一级目录 */
function goBack() {
  drillStack.value.pop();
}

// 渲染数据（一次计算，模板不递归）

/** 递归收集分组下的叶子应用（样式2/4/5 的卡片/行/ chips 数据） */
function leavesOf(item: DefaultMenuOption): DefaultMenuOption[] {
  if (!item.children?.length) return [item];
  return item.children.flatMap(leavesOf);
}

/** 样式2/4/5 分组数据：分组 + 其叶子应用列表 */
const groups = computed(() => items.value.map(group => ({ group, apps: leavesOf(group) })));

/** 样式3 列数据：顶层分组为列；列内有子菜单的二级节点作灰色小标题，叶子直接作链接 */
const columns = computed(() =>
  items.value.map(group => ({
    group,
    blocks: (group.children?.length ? group.children : [group]).map(sub =>
      sub.children?.length ? { label: sub.label, apps: sub.children } : { label: '', apps: [sub] }
    )
  }))
);

/** 图标取值：优先新版图标配置 structureValue，兼容旧版 icon 字段 */
function iconOf(item: DefaultMenuOption): string {
  const v = String(item._node?.structureValue || item._node?.icon || '').trim();
  // 20261118-chenweihua：菜单无图标时落库为 '#'，SmartIcon 会当图片地址规范成 '/#' 渲染裂图；
  // 这里视为无图标返回 ''，走 SmartIcon 自带的灰底占位块（占位不裂图）
  return v === '#' || v === '/#' ? '' : v;
}

/** 应用描述：菜单副标题一 */
function descOf(item: DefaultMenuOption): string {
  return String(item._node?.subNameOne || '');
}

/** 占位文字：无图标时取名称首字 */
function fallbackOf(item: DefaultMenuOption): string {
  return (item.label || '').charAt(0);
}

// type=url 的内容（站内组件 / 站外 iframe）

/** iframe 地址白名单：仅 http(s) 绝对地址或单 / 开头同源相对路径，其余视为无效 */
const iframeSrc = computed(() => {
  const url = cfg.value.url;
  // 20261117-chenweihua：相对路径须排除 // 与 /\ 开头——浏览器会把 \ 规范化为 /，
  // "/\evil.com" 实际等价协议相对地址 "//evil.com"，会加载外部站点，故用负向前瞻拦截
  return /^(https?:\/\/|\/(?![/\\]))/i.test(url) ? url : '';
});

/** 20261118-chenweihua：弹框内容样式；定位由 x/y 点锚负责（见 anchorEl），这里只管圆角与视口上限；
    20261120-chenweihua：深色适配（用户要求）——深色时弹层底色/文字色显式指定，与应用中心深色palette（#1e1e1e 底）一致，
    实测弹层在深色下仍白底，不依赖 naive 弹层自身深浅；浅色保持 naive 默认 */
const popStyle = computed(() => ({
  padding: 0,
  borderRadius: '8px',
  maxWidth: 'calc(100vw - 32px)',
  ...(themeStore.darkMode ? { background: '#1e1e1e', color: '#fff' } : null)
}));

/** URL 内容区尺寸：配置宽高 + CSS max-* 视口上限（窗口缩放自动跟随，无需 JS 监听 resize） */
const urlStyle = computed(() => ({
  width: `${cfg.value.width}px`,
  height: `${cfg.value.height}px`,
  // 20261117-chenweihua：上限交给 CSS calc，替代原 computed 内读 window.innerWidth/Height
  // （非响应式、缩放不更新）；纯 CSS 由浏览器布局引擎处理，零运行时开销
  maxWidth: 'calc(100vw - 64px)',
  maxHeight: 'calc(100vh - 120px)',
  border: '0',
  display: 'block'
}));

/**
 * 20261118-chenweihua：取「指定URL」里的站内路径，非站内返回空串。
 * 站内地址原来用 iframe 打开，等于把整个前端应用在 iframe 里重新启动一遍
 * （重新下载入口、重新登录态初始化、重新拉菜单），所以点开明显要等一下。
 */
function internalPathOf(url: string): string {
  if (/^\/(?![/\\])/.test(url)) return url;
  try {
    const parsed = new URL(url);
    return parsed.origin === window.location.origin ? parsed.pathname + parsed.search + parsed.hash : '';
  } catch {
    // 非绝对地址（如 "abc.html"）交给 iframe 分支处理
    return '';
  }
}

const router = useRouter();
/** 站内地址对应的页面组件；为空表示该地址只能走 iframe */
const innerView = shallowRef<Component | null>(null);

// 20261118-chenweihua：配置就绪即解析并预取页面 chunk，点击时组件已在内存里，弹框直接出内容。
// 监听 appConfig 而非 cfg：未配置应用时 cfg 是 null 断言，读它会抛错。
watch(
  appConfig,
  config => {
    innerView.value = null;
    if (!config || config.type !== 'url') return;
    const path = internalPathOf(config.url);
    // 带 query/hash 或动态路由参数的地址仍走 iframe：内联挂载不经路由跳转，
    // 页面里的 useRoute() 拿不到这些参数，直接挂会渲染出错误内容
    if (!path || /[?#]/.test(path)) return;
    const { matched, params } = router.resolve(path);
    if (Object.keys(params).length) return;
    const raw = matched[matched.length - 1]?.components?.default;
    if (!raw) return;
    // 路由里注册的是 () => import('...') 懒加载器（零参函数），其余情况按已解析组件直接用
    if (typeof raw === 'function' && raw.length === 0) {
      const loader = raw as () => Promise<Component | { default: Component }>;
      loader().catch(() => undefined);
      innerView.value = defineAsyncComponent(loader);
    } else {
      innerView.value = raw as Component;
    }
  },
  { immediate: true }
);
</script>

<template>
  <div class="app-launcher">
    <!--
      20261119-chenweihua：按钮必须独立渲染，不能放 NPopover 的 trigger 插槽。
      naive-ui Popover 一旦收到 x/y（含初始 0）即进入「手动定位」模式（源码 positionManually），
      该模式下 trigger 插槽整个不渲染（VTarget 输出 null）——这正是「配置正常、active=true、
      容器已挂载，九宫格按钮却凭空消失」的根因。改为：按钮直接作顶栏子元素，点击切换受控 show；
      NPopover 只负责弹层，x/y 点锚定位行为不变。
    -->
    <ButtonIcon
      v-if="active"
      class="app-launcher-btn"
      tooltip-content="应用"
      :tooltip-placement="position === 'left' ? 'bottom-start' : 'bottom-end'"
      @click="handleShowChange(!show)"
    >
      <SvgIcon icon="material-symbols:apps" />
    </ButtonIcon>
    <!--
      20261118-chenweihua：x/y 点锚=标签栏容器左上角，bottom-start 使弹框左上角从该点开始；
      20261120-chenweihua：x 追加 16px 左间距、y 追加 9px 上间距（用户要求），弹框不再精确贴锚点
    -->
    <NPopover
      v-if="active"
      :show="show"
      trigger="click"
      display-directive="show"
      placement="bottom-start"
      :x="anchorLeft + 16"
      :y="anchorTop + 9"
      :show-arrow="false"
      :style="popStyle"
      @update:show="handleShowChange"
    >
      <!-- 20261118-chenweihua：菜单类内容四周留 16px；URL 类（站内页/iframe）保持齐平不加白边 -->
      <div v-if="opened" class="app-pop" :class="{ 'app-pop--flush': cfg.type === 'url' }">
        <!-- 类型=URL：站内地址直接挂页面组件（无 iframe 启动等待），站外地址才用 iframe -->
        <template v-if="cfg.type === 'url'">
          <div v-if="innerView" class="app-inner" :style="urlStyle">
            <component :is="innerView" />
          </div>
          <iframe v-else-if="iframeSrc" :src="iframeSrc" :style="urlStyle" />
          <div v-else class="app-empty">指定URL无效或未配置</div>
        </template>

        <!-- 类型=剩余菜单：占位，后续版本实现 -->
        <div v-else-if="cfg.type === 'rest'" class="app-empty">剩余菜单（暂未实现）</div>

        <!-- 类型=菜单：子菜单应用网格，样式1-6 -->
        <template v-else>
          <!-- 下钻后的返回条（仅样式1/6 可下钻） -->
          <div v-if="drillStack.length" class="app-back" @click="goBack">← 返回</div>
          <div v-if="!items.length" class="app-empty">暂无应用</div>

          <!-- 样式1：四列应用网格；含子菜单的节点=文件夹卡片（2x2 迷你图标），点击下钻 -->
          <div v-else-if="cfg.style === '1'" class="s1-grid">
            <div
              v-for="item in items"
              :key="item.key"
              class="s1-cell"
              :title="item.label"
              @click="item.children?.length ? enterFolder(item) : clickLeaf(item)"
            >
              <div v-if="item.children?.length" class="s1-folder">
                <!-- 20261118-chenweihua：迷你图标不传 fallback，无图标时渲染空灰底占位块（参考图2效果） -->
                <!-- 20261122-chenweihua：文件夹底卡缩到与普通图标同尺寸(44)，迷你图标 26→18 保证 2x2+间距放得下 -->
                <SmartIcon v-for="sub in item.children.slice(0, 4)" :key="sub.key" :icon="iconOf(sub)" :size="18" />
              </div>
              <SmartIcon v-else :icon="iconOf(item)" :size="44" :fallback="fallbackOf(item)" />
              <div class="s1-label">{{ item.label }}</div>
            </div>
          </div>

          <!-- 样式2：分组卡片（分组标题+共N个应用；卡片=图标+名称+描述） -->
          <div v-else-if="cfg.style === '2'" class="s2-wrap">
            <section v-for="{ group, apps } in groups" :key="group.key">
              <div class="s2-head">
                {{ group.label }}
                <span class="s2-count">共 {{ apps.length }} 个应用</span>
              </div>
              <div class="s2-cards">
                <div v-for="app in apps" :key="app.key" class="s2-card" :title="app.label" @click="clickLeaf(app)">
                  <SmartIcon :icon="iconOf(app)" :size="40" :fallback="fallbackOf(app)" />
                  <div class="s2-info">
                    <div class="s2-name">{{ app.label }}</div>
                    <div class="s2-desc">{{ descOf(app) }}</div>
                  </div>
                </div>
              </div>
            </section>
          </div>

          <!-- 样式3：多列纯文本（列=顶层分组；灰色小标题=二级分组；叶子=文本链接） -->
          <div v-else-if="cfg.style === '3'" class="s3-wrap">
            <div v-for="{ group, blocks } in columns" :key="group.key" class="s3-col">
              <div class="s3-title">{{ group.label }}</div>
              <div v-for="(block, bi) in blocks" :key="bi">
                <div v-if="block.label" class="s3-sub">{{ block.label }}</div>
                <div
                  v-for="app in block.apps"
                  :key="app.key"
                  class="s3-link"
                  :title="app.label"
                  @click="clickLeaf(app)"
                >
                  {{ app.label }}
                </div>
              </div>
            </div>
          </div>

          <!-- 样式4：灰底分栏面板（面板=分组标题+图标/名称/描述行） -->
          <div v-else-if="cfg.style === '4'" class="s4-wrap">
            <div v-for="{ group, apps } in groups" :key="group.key" class="s4-panel">
              <div class="s4-title">{{ group.label }}</div>
              <div v-for="app in apps" :key="app.key" class="s4-row" :title="app.label" @click="clickLeaf(app)">
                <SmartIcon :icon="iconOf(app)" :size="20" :fallback="fallbackOf(app)" />
                <span class="s4-name">{{ app.label }}</span>
                <span class="s4-desc">{{ descOf(app) }}</span>
              </div>
            </div>
          </div>

          <!-- 样式5：分组双列 chips（灰色小标题+图标/名称圆角条） -->
          <div v-else-if="cfg.style === '5'" class="s5-wrap">
            <section v-for="{ group, apps } in groups" :key="group.key">
              <div class="s5-label">{{ group.label }}</div>
              <div class="s5-chips">
                <div v-for="app in apps" :key="app.key" class="s5-chip" :title="app.label" @click="clickLeaf(app)">
                  <SmartIcon :icon="iconOf(app)" :size="18" :fallback="fallbackOf(app)" />
                  <span class="s5-name">{{ app.label }}</span>
                </div>
              </div>
            </section>
          </div>

          <!-- 样式6：双列图标+名称行；含子菜单的节点点击下钻 -->
          <div v-else class="s6-grid">
            <div
              v-for="item in items"
              :key="item.key"
              class="s6-row"
              :title="item.label"
              @click="item.children?.length ? enterFolder(item) : clickLeaf(item)"
            >
              <SmartIcon :icon="iconOf(item)" :size="36" :fallback="fallbackOf(item)" />
              <span class="s6-name">{{ item.label }}</span>
            </div>
          </div>
        </template>
      </div>
    </NPopover>

    <!--
    20261118-chenweihua：透明点击层。
    iframe 里的点击不会冒泡到父页面，NPopover 自带的 clickoutside 收不到，
    导致「点弹框外面关不掉」。这里在弹框下方铺一层全透明层接住这些点击并关闭弹框；
    完全透明、不拦截滚动，视觉上与原来的下拉弹框一致。
  -->
    <Teleport v-if="show" to="body">
      <div class="app-click-layer" @click="handleShowChange(false)" />
    </Teleport>
  </div>
</template>

<style scoped>
/* 20261118-chenweihua：根节点只为承载「按钮 + 透明点击层」两个并列节点，
   display:contents 让它不产生盒子，顶栏 flex 仍直接把按钮当子项，布局与原来完全一致 */
.app-launcher {
  display: contents;
}

/* 20261120-chenweihua：九点按钮 hover/按下/聚焦 去灰底、图标变主题蓝（用户要求）。
   20261203-chenweihua：naive 会把 --n-* 变量内联到按钮元素 style 上（元素级内联样式
   高于任何 CSS 规则），原普通声明全部被压住不生效——必须加 !important
   （规范：作者 !important 声明 > 元素内联非 important 声明）才能覆盖；
   图标 fill=currentColor 随文字色变主题色；顶栏与页头左槽两实例同款生效 */
.app-launcher :deep(.app-launcher-btn) {
  --n-color-hover: transparent !important;
  --n-color-pressed: transparent !important;
  --n-color-focus: transparent !important;
  --n-text-color-hover: rgb(var(--primary-color)) !important;
  --n-text-color-pressed: rgb(var(--primary-color)) !important;
  --n-text-color-focus: rgb(var(--primary-color)) !important;
}

/* 弹框内容容器：大小随内容自适应，仅限制不超出视口 */
.app-pop {
  /* 20261118-chenweihua：菜单类内容四周留 16px 内边距（用户浏览器检视器确认的效果） */
  padding: 16px;
  max-height: calc(100vh - 120px);
  overflow: auto;
}
/* URL 类内容（站内页面/iframe）与弹框边缘齐平，不加白边（保持原有功能不变） */
.app-pop--flush {
  padding: 0;
}
/* 站内页面容器：页面自身 height:100%，由这里的固定宽高撑开；滚动交给页面内部 */
.app-inner {
  overflow: hidden;
}
/* 20261119-chenweihua：弹框内嵌的菜单管理页四周留 8px（浏览器检视器确认的效果）。
   只作用于弹框里的 .menu-admin-home 根节点：独立菜单管理页的间距由 page-host 注入（p-16px），
   页面自身加 padding 会间距加倍，故收口在容器侧，页面组件零改动 */
.app-inner :deep(.menu-admin-home) {
  padding: 8px;
}

/* 透明点击层：盖住页面内容接住 iframe 区域的点击，z-index 低于 naive-ui 弹层起始值 2000 */
.app-click-layer {
  position: fixed;
  inset: 0;
  z-index: 1999;
}
.app-empty {
  padding: 24px 32px;
  color: #999;
  font-size: 13px;
}
.app-back {
  margin-bottom: 12px;
  color: #666;
  font-size: 13px;
  cursor: pointer;
  user-select: none;
}
.app-back:hover {
  color: #2080f0;
}

/* 样式1：四列应用网格 */
.s1-grid {
  /* 20261118-chenweihua：网格自身再留 16px 内边距（用户浏览器检视器确认的效果）；
     20261120-chenweihua：列宽 96→112、列距 12→16，弹框整体加宽（用户要求宽度大点） */
  padding: 16px;
  display: grid;
  grid-template-columns: repeat(4, 112px);
  gap: 20px 16px;
}
.s1-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}
/* 文件夹卡片：浅灰圆角底 + 2x2 迷你图标 */
.s1-folder {
  /* 20261122-chenweihua：与普通应用图标(44x44)同尺寸，网格行高对齐不再忽大忽小；
     迷你图标 18x18 + 4px 间距 = 40，居中后四周各留 2px */
  width: 44px;
  height: 44px;
  background: #f2f3f5;
  border-radius: 8px;
  display: grid;
  grid-template-columns: repeat(2, 18px);
  grid-auto-rows: 18px;
  place-content: center;
  gap: 4px;
}
.s1-label {
  /* 20261120-chenweihua：随列宽同步加宽，长名称少截断 */
  max-width: 112px;
  font-size: 12px;
  color: #333;
  text-align: center;
  line-height: 1.4;
}
.s1-cell:hover .s1-label {
  color: #2080f0;
}

/* 样式2：分组卡片 */
.s2-wrap {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.s2-head {
  padding-bottom: 8px;
  border-bottom: 1px solid #eee;
  margin-bottom: 12px;
  font-size: 14px;
  font-weight: 600;
  color: #333;
}
.s2-count {
  margin-left: 8px;
  font-size: 12px;
  font-weight: 400;
  color: #999;
}
.s2-cards {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.s2-card {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 240px;
  padding: 12px;
  border: 1px solid #f0f0f0;
  border-radius: 8px;
  background: #fff;
  cursor: pointer;
}
.s2-card:hover {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}
.s2-info {
  min-width: 0;
}
.s2-name {
  font-size: 14px;
  font-weight: 600;
  color: #333;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.s2-desc {
  margin-top: 4px;
  font-size: 12px;
  color: #999;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 样式3：多列纯文本 */
.s3-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 24px 40px;
}
.s3-col {
  width: 150px;
}
.s3-title {
  margin-bottom: 12px;
  font-size: 14px;
  font-weight: 600;
  color: #333;
}
.s3-sub {
  margin: 8px 0 4px;
  font-size: 12px;
  color: #999;
}
.s3-link {
  display: block;
  font-size: 13px;
  color: #333;
  line-height: 2.2;
  cursor: pointer;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.s3-link:hover {
  color: #2080f0;
}

/* 样式4：灰底分栏面板 */
.s4-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
}
.s4-panel {
  width: 280px;
  padding: 20px;
  background: #f7f8fa;
  border-radius: 8px;
}
.s4-title {
  margin-bottom: 16px;
  font-size: 15px;
  font-weight: 600;
  color: #333;
}
.s4-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 0;
  cursor: pointer;
}
.s4-row:hover .s4-name {
  color: #2080f0;
}
.s4-name {
  font-size: 14px;
  color: #333;
}
.s4-desc {
  margin-left: 4px;
  font-size: 12px;
  color: #999;
}

/* 样式5：分组双列 chips */
.s5-wrap {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.s5-label {
  margin-bottom: 8px;
  font-size: 12px;
  color: #999;
}
.s5-chips {
  display: grid;
  grid-template-columns: repeat(2, 220px);
  gap: 8px 12px;
}
.s5-chip {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: #f2f3f5;
  border-radius: 6px;
  cursor: pointer;
}
.s5-chip:hover {
  background: #e8e9eb;
}
.s5-name {
  font-size: 13px;
  color: #333;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 样式6：双列图标+名称行 */
.s6-grid {
  display: grid;
  grid-template-columns: repeat(2, 240px);
  gap: 16px 24px;
}
.s6-row {
  display: flex;
  align-items: center;
  gap: 12px;
  cursor: pointer;
}
.s6-row:hover .s6-name {
  color: #2080f0;
}
.s6-name {
  font-size: 14px;
  color: #333;
}

/* 20261120-chenweihua：深色主题适配（用户要求）。弹层底色已由 popStyle 按 darkMode 注入，
   这里把内部硬编码浅色系换深色palette（同应用中心：#2a2a2a 卡底 / #333 边框 / #eee 主文字）；
   html.dark 前缀只命中深色，浅色原值不变；hover 蓝规则特异性更高仍生效；
   :deep 仅作用于弹框内 SmartIcon 子节点，不影响其它页面 */
html.dark .s1-label,
html.dark .s2-head,
html.dark .s2-name,
html.dark .s3-title,
html.dark .s3-link,
html.dark .s4-title,
html.dark .s4-name,
html.dark .s5-name,
html.dark .s6-name {
  color: #eee;
}
html.dark .app-back {
  color: #ccc;
}
html.dark .s2-head {
  border-bottom-color: #333;
}
html.dark .s2-card {
  background: #2a2a2a;
  border-color: #333;
}
html.dark .s1-folder,
html.dark .s5-chip,
html.dark .s4-panel {
  background: #2a2a2a;
}
html.dark .s5-chip:hover {
  background: #333;
}
/* 无图标占位块：浅灰底换深灰底，深色下不刺眼 */
html.dark .app-pop :deep(.no-icon-placeholder) {
  background: #3a3a3a;
  color: #ccc;
}
/* iconify 图标颜色由菜单配置内联写死（#333 等深色），深底上不可见，深色下统一浅灰保证可见性 */
html.dark .app-pop :deep(.iconify-wrap) {
  color: #ccc !important;
}
</style>

<style>
/* 20261203-chenweihua：顶部类布局（按钮在 logo 左侧）时 svg 到按钮右缘的内边距为 0，
   左侧保留 14px 与屏幕左缘的呼吸空间；--n-padding 是 naive 内联变量，需 !important 覆盖。
   本规则必须全局（非 scoped）：flush 类由父组件传入，scoped 的 data-v 链路
   在「透传 class → 根元素(display:contents) → 子组件按钮」下匹配不到，全局规则绝无歧义 */
.app-launcher--flush .app-launcher-btn {
  --n-padding: 0 0 0 14px !important;
}
</style>
