<script setup lang="ts">
import { ref, watch } from 'vue';
import { breakpointsTailwind, useBreakpoints } from '@vueuse/core';

const props = withDefaults(defineProps<Props>(), {
  defaultExpanded: false,
  siderTitle: undefined,
  siderWidth: 260,
  collapsed: undefined,
  fitViewport: false
});

const emit = defineEmits<{
  /** 收起状态被 trigger bar 改变时同步给父级；父级主动改写 collapsed 时也会回灌内部状态 */
  (e: 'update:collapsed', value: boolean): void;
}>();

defineOptions({
  name: 'TableSiderLayout'
});

interface Props {
  defaultExpanded?: boolean;
  siderTitle?: string;
  /** 20261026-陈伟华：左侧栏宽度。默认 260 保持其它业务页原样，个别页面可传更窄的值 */
  siderWidth?: number;
  /**
   * 20261113-chenweihua：桌面分支左侧栏的收起状态，可选的「外部接管」入口。
   *
   * 为什么是可选（undefined 表示不接管）而不是普通的受控 prop：
   * 本组件被十几个业务页共用，绝大多数页面只需要 NLayoutSider 自带 trigger bar
   * 的收起/展开。如果把它做成强受控（:collapsed 恒由父级给值），这些页面不监听
   * update:collapsed，trigger bar 点下去状态就被父级的固定值顶回来，等于把原有
   * 交互改坏。所以这里以内部状态为准，只有父级显式传值时才双向同步。
   *
   * 用法：传 :collapsed 并监听 @update:collapsed，即可在页面其它位置（如文件管理
   * 面包屑左侧的展开按钮）主动展开侧栏。
   */
  collapsed?: boolean;
  /**
   * 【20261203-chenweihua】锁定视口高度模式：整页不滚动，由页面内部的表格
   * 自行滚动（页面 NDataTable 需配合 flex-height）。
   *
   * 默认 false：保持历史行为——NLayout 的 min-height: calc(100vh - 196px) 会把
   * 页面撑得略高于视口剩余空间，数据多了整页滚动。
   * 传 true：min-height 归 0，高度严格沿 flex 链（h-full/min-h-0）传递到页面卡片，
   * 配合页面的 NDataTable flex-height 实现"框架固定、数据内滚"的形态。
   * 默认值保持旧行为是为了不影响其余十几个共用页面。
   */
  fitViewport?: boolean;
}

/** 收起状态的真正来源：父级未传 collapsed 时完全由本组件自管。
    20261118-chenweihua：默认收起，把宽度让给主内容区；需要分类树时点 trigger bar 展开 */
const siderCollapsed = ref(true);

// 父级传值时才跟随父级（undefined = 不接管）；immediate 让首屏就能取到父级给的初值。
// 本组件自身触发的变更会经由 emit 写回父级，再回流到这里，值已相同，不会形成循环。
watch(
  () => props.collapsed,
  value => {
    if (value !== undefined) siderCollapsed.value = value;
  },
  { immediate: true }
);

function handleCollapsedChange(value: boolean) {
  siderCollapsed.value = value;
  emit('update:collapsed', value);
}

const time = new Date().getTime();
const breakpoints = useBreakpoints(breakpointsTailwind);
const isCollapse = breakpoints.smaller('lg');
</script>

<template>
  <!-- min-w-0：与桌面分支同理，防止窄屏堆叠布局被宽表 min-content 顶出容器 -->
  <NGrid
    v-if="isCollapse"
    class="min-h-500px flex-col-stretch gap-16px overflow-auto min-w-0"
    :x-gap="12"
    :y-gap="12"
    item-responsive
    responsive="screen"
  >
    <NGridItem span="24 s:24 1034:10 m:8 l:7 xl:6 xxl:5">
      <NCard
        :bordered="false"
        size="small"
        class="sider-layout-card h-full card-wrapper"
        content-class="sider-layout-card-content"
      >
        <NCollapse v-if="isCollapse" :default-expanded-names="defaultExpanded ? [`table-sider-layout${time}`] : []">
          <NCollapseItem :title="siderTitle" :name="`table-sider-layout${time}`" display-directive="show">
            <div v-if="siderTitle || $slots['header-extra']" class="sider-title">
              <span>{{ siderTitle }}</span>
              <slot name="header-extra" />
            </div>
            <slot name="sider" />
          </NCollapseItem>
        </NCollapse>
      </NCard>
    </NGridItem>
    <NGridItem class="content" span="24 s:24 m:16 l:17 xl:18 xxl:19">
      <slot />
    </NGridItem>
  </NGrid>
  <!--
 【20261203-chenweihua】根布局与内容区补 min-w-0（flex item 的 min-width:auto 会被
       子内容 min-content 撑开）：表格类页面 NDataTable 内部表格有 min-width（如 10 列
       ≈1400px，应由表格自身滚动容器消化），若无此约束，宽表会把 NLayoutContent →
       NLayout 逐层顶宽，最终把 main 撑出视口——表现为"下拉查看更多数据时表格超出
       页面宽度、内容区被顶得脱离正常位置"。高度方向早有 h-full/min-h-0 链，宽度同理补齐。
  -->
      <!--
        fitViewport：锁定视口高度（整页不滚、页面内表格自行滚动）。
        类选择器用 !important 压过下方 :deep 的 min-height: calc(100vh - 196px) 默认撑高规则
      -->
      <NLayout v-else has-sider class="relative h-full min-w-0" :class="{ 'sider-layout-fit': fitViewport }">
    <NLayoutSider
      collapse-mode="width"
      :collapsed-width="0"
      :width="siderWidth"
      :collapsed="siderCollapsed"
      :native-scrollbar="false"
      :show-trigger="siderCollapsed ? false : 'bar'"
      @update:collapsed="handleCollapsedChange"
    >
      <NCard
        :bordered="false"
        size="small"
        class="sider-layout-card h-full card-wrapper"
        content-class="sider-layout-card-content"
      >
        <!-- 未传标题且无额外操作时不渲染标题行（含下边框），交给业务侧自带导航头 -->
        <div v-if="siderTitle || $slots['header-extra']" class="sider-title">
          <span>{{ siderTitle }}</span>
          <slot name="header-extra" />
        </div>
        <slot name="sider" />
      </NCard>
    </NLayoutSider>
    <!--
      20261118-chenweihua：收起态的细条 trigger 太隐蔽，换成首页折叠按钮同款的箭头按钮，
      贴在侧栏边线上垂直居中，展开入口更醒目；展开态仍用 bar 收起，两种状态控件形态不同
    -->
    <div v-if="siderCollapsed" class="sider-expand-trigger">
      <MenuToggler arrow-icon collapsed @click="handleCollapsedChange(false)" />
    </div>
    <!--
      20261118-chenweihua：左中缝改内联 style 直控（内联优先级最高，不会被业务页同名 deep 规则顶掉）：
      收起态侧栏宽度为 0，中缝失去意义置 0 让内容贴左缘；展开态保持 24px
    -->
    <NLayoutContent
      content-class="bg-transparent h-full min-w-0"
      class="table-sider-content min-w-0"
      :style="{ paddingLeft: siderCollapsed ? '0' : '24px' }"
    >
      <div class="h-full min-w-0">
        <slot />
      </div>
    </NLayoutContent>
  </NLayout>
</template>

<style scoped>
/* 20260829-macOS：字号对齐 Apple 类型阶梯（Title 3 = 15px / 正文 = 13px），
   分割线 1px → 0.5px 发丝线 */
.title {
  font-weight: 500;
  font-size: 15px;
  transition: color 0.3s var(--n-bezier);
  flex: 1;
  min-width: 0;
  color: var(--n-title-text-color);
}

.sider-title {
  /* 20261016-chenweihua：标题与 header-extra 操作区同处一行，操作区靠右，避免按钮被挤到下一行 */
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-weight: 500;
  font-size: 13px;
  color: var(--n-title-text-color);
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 0.5px solid var(--n-border-color);
}

.content {
  min-height: calc(100vh - 196px - var(--calc-footer-height, 0px));
}

/* 20261119-chenweihua：naive-ui 的 .n-layout 默认 overflow:hidden，会把骑跨布局左缘、
   探出外侧的半个展开按钮裁掉（只显示一半）。这里对本组件的布局根放开 overflow，
   让按钮能完整骑在边线上；侧栏/内容区内部各有独立滚动容器兜底，放开外层不会溢内容。
   不用 :deep——scope 属性直接落在选择器上，精确命中本组件 NLayout 根（子组件根带父 scope），
   不影响全站其它 NLayout */
.n-layout--has-sider {
  overflow: visible;
}

/* 20261118-chenweihua：收起态展开按钮的定位容器。侧栏收起后宽度为 0，
   布局左缘即原侧栏边线；绝对定位不占布局空间。
   20261119-chenweihua：translate(-50%,-50%) 让按钮中心骑在布局左边框线上（半内半外）；
   探出的半个按钮（约 10px）落在页面内容区统一 16px 左留白里（page-host p-16px），
   裁切问题由上方 .n-layout--has-sider 的 overflow:visible 解决，按钮完整可见 */
.sider-expand-trigger {
  position: absolute;
  top: 50%;
  left: 0;
  z-index: 1;
  transform: translate(-50%, -50%);
}

/* 20261118-chenweihua：边线展开按钮去掉 NButton 默认左右 14px 内边距，只留图标宽度，
   更贴边线。选择器限定在本触发器内，不影响首页等其它 MenuToggler/ButtonIcon 实例 */
.sider-expand-trigger :deep(.n-button) {
  padding-left: 0;
  padding-right: 0;
  /* 20261118-chenweihua：默认透明底骑在边线上像悬空图标，补白底+浅阴影做成实体小把手。
     内联样式只写了 --n-color 变量，这里直接覆盖 background-color，优先级压过 .n-button 基础规则；
     悬停时图标仍走 NButton 自带的变蓝反馈 */
  background-color: var(--surface-bg-color, #fff);
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.12);
}

/* 20261111：侧栏卡片改为纵向 flex，内容区撑满剩余高度，
   避免分类树条目少时卡片内容区比侧栏容器矮、底部留出空白 */
.sider-layout-card {
  display: flex;
  flex-direction: column;
}

:deep(.sider-layout-card-content) {
  flex: 1 1 auto;
  min-height: 0;
}

:deep(.n-collapse-item__header) {
  padding-top: 0 !important;
}

:deep(.n-layout-content) {
  background-color: transparent;
  /* 20260829-macOS：25px → 24px，对齐 8px 网格 */
  padding-left: 24px;
}

/* 20261124-chenweihua：收起态必须真正归零宽。naive-ui 收起只写内联 max-width:0，
   而 global.css 为保证 trigger bar 不被裁给 .n-layout-sider 加了 overflow:visible!important，
   使 flex 子项的自动最小尺寸（min-width:auto=内容 min-content）生效并顶掉 max-width:0，
   侧栏收不到 0、白底露成一条全高空白列。这里在收起态显式清零 min/width/max 并裁切溢出；
   展开态不命中本规则，trigger bar 突出显示等原有行为保持不变 */
:deep(.n-layout-sider.n-layout-sider--collapsed) {
  width: 0 !important;
  min-width: 0 !important;
  max-width: 0 !important;
  overflow: hidden !important;
}

:deep(.n-layout-sider) {
  /* 让 NCard 自身作为白底圆角容器；sider 透明避免被 html.has-custom-bg 的 !important 透明规则反向覆盖
     （实测：sider 背景会被 global.css 的 .has-custom-bg 强制 transparent，写这里没用） */
  overflow: hidden;
  border-radius: var(--app-radius);
  display: flex;
  flex-direction: column;
  /* 20261118-chenweihua：宽度渐变动画会让内容区大表格每帧重排，展开/收起明显卡顿；
     改瞬时收合，去掉逐帧重排，交互跟手 */
  transition: none;
}

/* Naive UI NLayoutSider 内部用 NScrollbar 包装滚动，scrollbar 默认是 block 布局，
   子元素不自动撑满，需要把整条 flex 链拉起来让 NCard 撑到底部 */
:deep(.n-layout-sider > .n-scrollbar) {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  height: 100%;
}
:deep(.n-layout-sider > .n-scrollbar > .n-scrollbar-container) {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
}
:deep(.n-layout-sider > .n-scrollbar > .n-scrollbar-container > .n-scrollbar-content) {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
}

/* 左侧卡片：白底 + 圆角 + flex 撑满高度（不再依赖 NLayoutSider 提供背景/圆角）
   20261113-chenweihua：圆角与右侧 .file-content 统一写法 var(--app-radius, 8px)。
   这条其实被 global.css 的 :where(.sider-layout-card){border-radius:var(--app-radius)!important}
   覆盖（!important 优先），保留兜底只是防止该全局规则被改动后左右再次不一致。
   左卡四角变直角的真正根因在 store/modules/theme/shared.ts：主题变量表拼接时漏了结尾
   分号，把紧随其后的 --app-radius 吞进了上一条声明的值里，:root 上从未定义成功，
   所有不带兜底的 var(--app-radius) 因此在计算期失效（圆角退化为 0）。 */
:deep(.n-card.sider-layout-card) {
  background-color: var(--surface-bg-color);
  border-radius: var(--app-radius, 8px);
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

/* NLayout 撑满视口高度，替代 h-full 的 height:100% */
:deep(.n-layout.n-layout--has-sider) {
  min-height: calc(100vh - 196px - var(--calc-footer-height, 0px));
}

/* 【20261203-chenweihua】fitViewport 模式：min-height 撑高规则会让页面略高于视口
   剩余空间（calc 里的 196px 是历史硬编码，与实际 header+tab+padding 不完全一致），
   数据多了就把整页顶出滚动。fitViewport 页面（如流程监控）要求框架固定视口、
   表格内部滚动，这里归 0 让高度严格走 flex 链。!important 用于压过上面
   :deep 规则（编译后特异性更高），且仅命中显式传 fit-viewport 的页面。 */
.sider-layout-fit {
  min-height: 0 !important;
}

/* 保证 NGrid 模式下父容器高度足够 */
.min-h-500px {
  min-height: 500px;
  height: 100%;
  display: flex;
  flex-direction: column;
}

/* NGridItem 需要 flex 拉伸 */
:deep(.n-grid-item) {
  display: flex;
  flex-direction: column;
  height: 100%;
}

/* 隐藏侧边栏滚动条 */
/* 滚动容器：flex 撑满 NLayoutSider，内部卡片 flex 拉伸 */
:deep(.n-layout-sider-scroll-container) {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
}
:deep(.n-layout-sider-scroll-container)::-webkit-scrollbar,
:deep(.n-card.sider-layout-card .n-card__content)::-webkit-scrollbar {
  width: 0 !important;
  height: 0 !important;
  display: none !important;
}
:deep(.n-card.sider-layout-card .n-card__content) {
  flex: 1;
  overflow-y: auto;
  min-height: 0;
}
:deep(.n-layout-sider-scroll-container) {
  scrollbar-width: none !important;
  -ms-overflow-style: none !important;
}
</style>
