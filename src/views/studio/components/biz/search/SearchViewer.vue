<!--
  20261006-chenweihua
  SearchViewer — 搜索组件
  替代 design/editor 中仅占位打印的搜索
  点搜索/回车/点热门词跳门户搜索页并带词（配了【搜索跳转地址】则跳自定义地址）
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * SearchViewer — 搜索组件（跳页式搜索）
 */
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import type { SearchConfig } from '../../../types/business';
import { resolveBizList } from '../../../core/data/bizData';

interface Props {
  config: SearchConfig;
  width?: number;
  height?: number;
}

const props = withDefaults(defineProps<Props>(), {
  width: 400,
  height: 60
});

/** 门户搜索页路径：编排【搜索】素材没配跳转地址时的默认目标（同 layouts/global-search 的入口） */
const PORTAL_SEARCH_PATH = '/portal/portal/search';

const keyword = ref('');
const router = useRouter();

// 20261013-chenweihua：原 `a || b || []` 的链式兜底里，推荐词配了空数组
// 会被当成「没配」而回落到旧键 hotKeywords ⇒ 用户清空推荐词却还显示旧数据。
const hotKeywords = computed(() => {
  const byNewKey = resolveBizList<string>(props.config, 'recommendKeywords');
  return byNewKey.length ? byNewKey : resolveBizList<string>(props.config, 'hotKeywords');
});

/** 当前样式变体（兼容旧数据无 style 的 default 兜底） */
const styleVariant = computed(() => props.config.style || 'default');

/** 文字按钮仅样式 1/2 使用（design 一致）；3/4/5/6 为放大镜图标按钮 */
const showTextBtn = computed(
  () => styleVariant.value === '1' || styleVariant.value === '2' || styleVariant.value === 'default'
);

/** 图标按钮（放大镜）用于样式 3/4/5/6 */
const showIconBtn = computed(() => ['3', '4', '5', '6'].includes(styleVariant.value));

/** 按钮主色：取配置搜索颜色，缺省回退主题蓝 */
const btnStyle = computed(() => ({ background: props.config.backgroundColor || '#2563eb' }));

/**
 * 搜索动作：只在「点搜索按钮 / 回车 / 点热门词」时跳页。
 *
 * 20261215-chenweihua：未配置【搜索跳转地址】时默认跳门户搜索页 /portal/portal/search，
 * 用 kw 把搜索词带过去（该页读到 kw 就直接出结果，跳进去不用再点一次）。
 *
 * <p>必须开<b>新标签</b>，不能同页 router.push —— 编排预览页不该被搜索结果顶掉。</p>
 *
 * <p>用 window.open 有两个坑必须避开：</p>
 * <ul>
 *   <li>不能传第三个参数 {@code 'noopener'}：window.open 一旦带窗口特性参数，Chrome 就按「弹窗」
 *       处理，命中站点弹窗拦截时静默返回 null，用户侧表现就是「点了搜索没反应」。只传
 *       {@code target='_blank'} 属于「开新标签」，在点击手势内不会被拦；切断 opener 改用
 *       {@code win.opener = null}，与 noopener 等价。</li>
 *   <li>解析地址只能按 path，不能按 name：本项目的业务路由是后端菜单动态注册的
 *       （router/index.ts 启动只挂 builtin），name 没注册时 router.resolve 会<b>直接抛错</b>，
 *       函数在抛错处中断、后面的 open 根本执行不到 —— 这正是之前「点了没反应」的真因。
 *       按 path 解析不会抛错，未命中时也只是落到 not-found 通配路由。</li>
 * </ul>
 *
 * <p>新标签是整页加载，会先跑一遍路由守卫把动态路由装上再落地搜索页，所以不存在「同页 push
 * 命中 not-found 变 404」的问题。开不出来时<b>什么都不做</b>：产品要求搜索不能覆盖当前页，
 * 宁可不动也不能把编排预览页顶掉。</p>
 *
 * <p>同时删掉原来的「输入防抖 300ms 自动搜索」：本组件的搜索是<b>跳页</b>，防抖自动触发
 * 等于每停顿一次就跳走一次（旧代码配了 searchUrl 时已有这毛病），改成显式触发才有意义。</p>
 */
function handleSearch() {
  const kw = keyword.value.trim();
  if (!kw) return;
  const url = props.config.searchUrl;
  if (url) {
    // 自定义跳转地址：替换占位符或拼接参数，外部地址仍开新标签
    const target = url.includes('{q}')
      ? url.replace('{q}', encodeURIComponent(kw))
      : `${url}?q=${encodeURIComponent(kw)}`;
    window.open(target, '_blank');
    return;
  }
  // href 由 router 生成，已带 VITE_BASE_URL 与 hash 模式前缀，不用自己拼 origin
  const { href } = router.resolve({ path: PORTAL_SEARCH_PATH, query: { kw } });
  const win = window.open(href, '_blank');
  // 只在新标签真开出来时切断 opener（等价 'noopener'，但不走窗口特性参数，不触发弹窗拦截）。
  // 开不出来就什么都不做 —— 产品要求：绝不覆盖当前页，宁可没反应也不能把编排预览顶掉。
  if (win) win.opener = null;
}
</script>

<template>
  <div class="search-viewer" :style="{ width: width + 'px', height: height + 'px' }">
    <div
      class="search-viewer__box"
      :class="`search-viewer__box--${styleVariant}`"
      :style="{ '--sw-border': config.backgroundColor || '#d0021b' }"
    >
      <i class="search-viewer__icon i-lucide-search" />
      <input
        v-model="keyword"
        type="text"
        class="search-viewer__input"
        :placeholder="config.placeholder || '请输入关键词搜索...'"
        @keyup.enter="handleSearch"
      />
      <button
        v-if="showTextBtn && config.buttonText !== false"
        type="button"
        class="search-viewer__btn"
        @click="handleSearch"
      >
        {{ config.buttonText || '搜索' }}
      </button>
      <button v-if="showIconBtn" type="button" class="search-viewer__icon-btn" :style="btnStyle" @click="handleSearch">
        <i class="i-lucide-search" />
      </button>
    </div>
    <div v-if="hotKeywords.length" class="search-viewer__hot">
      <span class="search-viewer__hot-label">热门：</span>
      <button
        v-for="kw in hotKeywords"
        :key="kw"
        type="button"
        class="search-viewer__hot-tag"
        @click="
          keyword = kw;
          handleSearch();
        "
      >
        {{ kw }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.search-viewer {
  /*
    20261215-chenweihua：让组件高度严格等于画布节点高度（物料默认只有 300×48）。
    根元素的宽高由上层按节点盒像素值行内传入，原先缺 box-sizing —— 默认 content-box 会把
    上下 24px 内边距算在 height 之外，实际占位 = 节点高 + 24；而父级 .studio-node__body /
    .business-container-viewer 都是 overflow:hidden 并垂直居中，于是节点一矮，搜索框就
    上下各被裁掉一截（表现即「搜索只显示一半」）。
    border-box 之外再把布局改成纵向弹性：搜索框吃满可用高度（夹在 32~52px 之间），
    热门词排在它下面，空间不够时被 overflow:hidden 裁掉，优先保证输入框完整可点。
  */
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
  overflow: hidden;
  width: 100%;
  padding: 6px 16px;
}
.search-viewer__box {
  display: flex;
  align-items: center;
  gap: 8px;
  /* 纵向内边距去掉：高度由弹性分配决定，控件本身（按钮 34 / 放大镜 32）已撑起视觉高度 */
  padding: 0 12px;
  box-sizing: border-box;
  flex: 1 1 auto;
  min-height: 32px;
  max-height: 52px;
  background: #f3f4f6;
  border-radius: 8px;
  border: 1px solid transparent;
  transition: border-color 0.2s;
}
.search-viewer__box:focus-within {
  border-color: #2563eb;
  background: rgb(var(--container-bg-color, 255 255 255));
}
.search-viewer__icon {
  width: 18px;
  height: 18px;
  color: #9ca3af;
  flex-shrink: 0;
}
.search-viewer__input {
  flex: 1;
  min-width: 0;
  padding: 4px 0;
  font-size: 14px;
  color: #111827;
  background: transparent;
  border: none;
  outline: none;
}
.search-viewer__input::placeholder {
  color: #9ca3af;
}
.search-viewer__btn {
  padding: 6px 16px;
  font-size: 14px;
  color: #fff;
  background: #2563eb;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: background 0.15s;
  flex-shrink: 0;
}
.search-viewer__btn:hover {
  background: #1d4ed8;
}
/* 放大镜图标按钮（样式 3/4/5/6） */
.search-viewer__icon-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  color: #fff;
  background: #2563eb;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: background 0.15s;
  flex-shrink: 0;
}
.search-viewer__icon-btn:hover {
  background: #1d4ed8;
}
/* 六款样式变体（对齐 design SearchConfig SVG 语义） */
/* 1 直角经典：白底直角框 + 文字按钮 */
.search-viewer__box--1 {
  background: rgb(var(--container-bg-color, 255 255 255));
  border-color: #d1d5db;
  border-radius: 0;
}
/* 2 圆角搜索：白底圆角框 + 文字按钮 */
.search-viewer__box--2 {
  background: rgb(var(--container-bg-color, 255 255 255));
  border-color: #d1d5db;
  border-radius: 6px;
}
/* 3 通栏圆角：整条通栏圆角背景，右侧实色按钮 */
.search-viewer__box--3 {
  background: rgb(var(--container-bg-color, 255 255 255));
  border-color: #bfdbfe;
  border-radius: 6px;
}
.search-viewer__box--3 .search-viewer__btn {
  border-radius: 6px;
}
/* 4 分段胶囊：无底色，仅描边胶囊框 + 右侧放大镜 */
.search-viewer__box--4 {
  background: transparent;
  border-color: var(--sw-border, #d0021b);
  border-radius: 999px;
}
.search-viewer__box--4 .search-viewer__input {
  text-align: center;
}
.search-viewer__box--4 .search-viewer__icon-btn {
  border-radius: 999px;
}
/* 5 描边搜索：大圆角白底描边 + 右侧放大镜 */
.search-viewer__box--5 {
  background: rgb(var(--container-bg-color, 255 255 255));
  border-color: #d1d5db;
  border-radius: 30px;
}
.search-viewer__box--5 .search-viewer__icon-btn {
  border-radius: 999px;
}
/* 6 圆角放大镜：直角白框 + 右侧放大镜图标 */
.search-viewer__box--6 {
  background: rgb(var(--container-bg-color, 255 255 255));
  border-color: #d1d5db;
  border-radius: 4px;
}
.search-viewer__hot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  /* 20261215-chenweihua：行距交给根容器的 gap（margin 在弹性压缩时照样占位）；不参与伸缩，节点太矮时整行被裁掉，先保住输入框 */
  flex: 0 0 auto;
  padding-left: 4px;
}
.search-viewer__hot-label {
  font-size: 12px;
  color: #9ca3af;
}
.search-viewer__hot-tag {
  padding: 2px 10px;
  font-size: 12px;
  color: #6b7280;
  background: #f3f4f6;
  border: none;
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.15s;
}
.search-viewer__hot-tag:hover {
  background: #e5e7eb;
  color: #374151;
}
</style>
