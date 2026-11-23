<script setup lang="ts">
/**
 * CRM 页面外壳
 *
 * 20261026-chenweihua：把「页头（标题 + 说明 + 右侧操作）」与「内容卡片」收敛成一个壳，
 * 50 个页面才不会各写一遍标题栏 —— 标题栏的间距、字号一旦各页自己定，
 * 同一个模块里翻两页就像两个系统。
 *
 * 20261103-chenweihua-重做视觉：
 *   原来这个壳是「平的」—— 它的根节点就是页面根，global-content 会给它挂上 bg-layout，
 *   于是卡片刷的是**页面底色**而不是卡片色，和周围背景一模一样 ⇒ 整页没有「卡片」，
 *   筛选条 / 工具栏 / 表格全糊在同一层，看着像原型不像成品。
 *   现在改成：卡片面（surface）+ 0.5px 发丝描边 + 分层阴影 + 圆角，
 *   页头与正文之间一条发丝线分开，标题用负字距的小字号层级。
 *
 * 20261103-chenweihua-再重做（结构层）：
 *   上面那版把**整页**装进一张 NCard，结果是「一张大到贴满视口的白卡」——
 *   表格只有两行时，卡片下半截全是空的，看着比原型还糙；而且 global-content 给页面根挂的
 *   `flex-grow` 会把卡片拉满高度，空卡片就成了一大片白。
 *
 *   改成**两层结构**，与桌面应用的惯例一致：
 *   - 页头带（标题 / 说明 / 右侧操作）直接落在页面底色上，不占卡片；
 *   - 内容装进**唯一一张**面板卡（surface + 发丝描边 + 分层阴影 + 圆角）。
 *   这样层级是「页面底色 → 标题带 → 内容面板」，卡片只包住真正有内容的东西，
 *   表格数据少时卡片跟着收短，露出的页面底色正好把空白吃掉。
 *
 *   variant='plain' 供工作台用：工作台本身要拼好几张卡（指标卡 / 漏斗 / 待办），
 *   再套一层外壳卡就又变回「整页一张大白卡」，所以 plain 模式下不出面板卡，
 *   内容直接铺在页面底色上，由页面自己组卡片。
 *
 * 20261123-chenweihua：页头「标题 + 说明」改单行显示（原上下两行）——
 *   标题不缩不截断，说明吃剩余宽度、超长省略号；全部 crms 页面统一生效。
 *
 * 【内容面板为什么还用 NCard，而不是普通 div】
 *   20261103-chenweihua：改成普通 div 之后，CRM 里约 30 个用普通元素写的组件
 *   集体失灵 —— 它们靠 naive 的 CSS 变量取色（`var(--n-color)` / `rgb(var(--n-color-hover))` /
 *   `rgb(var(--n-color-embed))`…），这些变量原本是**壳里那张 NCard 提供的**
 *   （NCard 的 theme 里带 --n-color / --n-color-embedded / --n-text-color-* / --n-border-color）。
 *   把 NCard 去掉，变量就没了出处：CSS 变量会向上继承，
 *   于是 CrmStatCard 的 `background: var(--n-color, transparent)` 继承到了外层某个蓝色 --n-color，
 *   指标卡整片变成蓝底蓝字。
 *   ⇒ 面板继续用 NCard（保住变量上下文），只在样式上把它调成 CRM 的卡片面；
 *   组件自己要用颜色，优先用 --crm-* 令牌，不要依赖 naive 的内部变量。
 */
interface Props {
  /** 页面标题 */
  title: string;
  /** 副标题/说明 */
  description?: string;
  /**
   * 面板形态。
   *
   * - card（默认）：内容装在一张面板卡里 —— 列表页、详情页用这种。
   * - plain：内容直接铺在页面底色上，页面自己组卡片 —— 工作台用这种。
   */
  variant?: 'card' | 'plain';
}

withDefaults(defineProps<Props>(), {
  description: undefined,
  variant: 'card'
});
</script>

<template>
  <div class="crm-page-shell" :class="`crm-page-shell--${variant}`">
    <!-- 有中间槽时切成三列等宽布局，中间内容才是「页面居中」而不是「剩余空间居中」 -->
    <header class="crm-page-shell__header" :class="{ 'crm-page-shell__header--center': $slots.center }">
      <div class="crm-page-shell__title-group">
        <h2 class="crm-page-shell__title">{{ title }}</h2>
        <p v-if="description" class="crm-page-shell__desc">{{ description }}</p>
      </div>
      <!--
        中间槽：页头里需要「与右侧操作同一行、又居中」的内容（如工作台快捷入口）。
        没有插槽时不渲染节点，其余页面的 header 仍是「标题 + 右侧操作」两段，外观与布局零变化。
      -->
      <div v-if="$slots.center" class="crm-page-shell__center">
        <slot name="center" />
      </div>
      <!-- 没有 extra 插槽时不要留空节点，否则右端会多出一段占位宽度 -->
      <div v-if="$slots.extra" class="crm-page-shell__extra">
        <slot name="extra" />
      </div>
    </header>

    <NCard :bordered="false" class="crm-page-shell__panel">
      <slot />
    </NCard>
  </div>
</template>

<style scoped>
/**
 * 页面根：透明，不刷卡片色。
 *
 * 20261103-chenweihua：global-content 会给页面根挂 `bg-layout`（页面底色）+ `flex-grow`。
 * 这里刻意**不覆盖**底色 —— 底色属于页面，卡片色属于面板，
 * 两者分层才看得出「白卡片压在页面底色上」。
 * flex 方向改成列，页头带与内容面板上下排。
 *
 * flex: 1 0 auto 是关键：
 * 全局给页面根挂了 `flex-grow min-h-0`（min-height:0），
 * 页面内容比视口高时，这个 flex 项会被**压扁**到视口高度，
 * 多出来的内容既撑不起页面根、也进不了布局的滚动容器
 * （#__SCROLL_EL_ID__ 的 scrollHeight 等于视口高）⇒ 页面下半截滚不到。
 * 1 0 auto = 空间富余时撑满视口（flex-grow）、空间不足时按内容高度溢出（不缩），
 * 溢出的高度由布局的滚动容器接管。
 */
.crm-page-shell {
  display: flex;
  flex-direction: column;
  gap: var(--crm-space-gap);
  flex: 1 0 auto;
  min-height: 0;
}

/**
 * 页头带。
 *
 * 20261103-chenweihua：标题与内容之间只留 12px，
 * 原来「卡片内 padding 20px + gap 16px + 卡片内 padding 20px」叠出 56px，
 * 标题与筛选区之间看着空出一大块。
 */
.crm-page-shell__header {
  display: flex;
  /* 20261123-chenweihua：标题带改单行后，右侧操作与标题垂直居中（原 flex-start 配两行标题） */
  align-items: center;
  justify-content: space-between;
  gap: var(--crm-space-section);
  padding: 0 2px;
}

/**
 * 带中间槽时的页头：三列 `1fr auto 1fr`。
 * 两侧等宽 ⇒ 中间内容落在页面正中，不受「标题长、右侧按钮少」影响；
 * 只有两个子项的老页面不带这个类，仍是原来的两端对齐 flex，布局零变化。
 */
.crm-page-shell__header--center {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: center;
  column-gap: var(--crm-space-section);
}

.crm-page-shell__header--center .crm-page-shell__title-group {
  justify-self: start;
}

.crm-page-shell__header--center .crm-page-shell__extra {
  justify-self: end;
}

/* 窄屏放不下「标题 + 八入口 + 周期」一行：中间区落到第二行，从左边排 */
@media (max-width: 1100px) {
  .crm-page-shell__header--center {
    display: flex;
    flex-wrap: wrap;
  }

  .crm-page-shell__header--center .crm-page-shell__center {
    flex: 1 1 100%;
    order: 3;
    justify-content: flex-start;
  }
}

/* 20261123-chenweihua：标题与说明同一行（baseline 对齐不同字号）；
   整组可缩（flex: 0 1 auto），说明超长时省略号截断，不会把右侧操作挤出页头 */
.crm-page-shell__title-group {
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex: 0 1 auto;
  min-width: 0;
}

/**
 * 页头中间区：吃掉剩余宽度，内容在其中居中。
 * 用 flex: 1 而不是绝对定位 —— 左右两侧宽度变化（标题长短、右侧按钮多少）时，
 * 中间内容自动跟着居中，不会和两侧重叠。
 */
.crm-page-shell__center {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: var(--crm-space-field);
  min-width: 0;
}

.crm-page-shell__title {
  /* 20261123-chenweihua：标题永不截断/换行，空间不够时由说明让位 */
  flex-shrink: 0;
  white-space: nowrap;
  margin: 0;
  color: var(--crm-text);
  font-size: var(--crm-font-title-size);
  font-weight: var(--crm-font-title-weight);
  line-height: var(--crm-font-title-line);
  letter-spacing: var(--crm-title-tracking);
}

/* 20261123-chenweihua：同行后去掉上边距；overflow:hidden 让 flex 子项可缩，
   超长说明省略号截断而不是撑破页头 */
.crm-page-shell__desc {
  overflow: hidden;
  margin: 0;
  color: var(--crm-text-secondary);
  font-size: var(--crm-font-body-size);
  line-height: var(--crm-font-body-line);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.crm-page-shell__extra {
  display: flex;
  flex-wrap: wrap;
  gap: var(--crm-space-field);
  align-items: center;
  flex-shrink: 0;
}

/**
 * 内容面板：整页唯一的一张卡。
 *
 * 卡片面（底色 / 圆角 / 阴影）盖掉 NCard 的默认外观，
 * 权重 0,2,0 > naive 的 .n-card（0,1,0）。
 */
.crm-page-shell__panel {
  background: var(--crm-surface);
  border-radius: var(--crm-radius-card);
  box-shadow: var(--crm-shadow-card);
}

/**
 * 面板内容区。
 *
 * 20261103-chenweihua：naive 的内容区类名是 `.n-card-content`（**单**下划线），
 * 标题栏是 `.n-card-header`、页脚是 `.n-card__footer`、操作区是 `.n-card__action` ——
 * 四个名字四种写法，写错一个样式就静默不生效。
 * 内容区改成 flex 列 + 统一 gap，页面里的块之间才有稳定的间距。
 */
.crm-page-shell__panel :deep(.n-card-content) {
  display: flex;
  flex-direction: column;
  gap: var(--crm-space-gap);
  padding: var(--crm-space-page);
}

/**
 * plain 模式：不出面板卡。
 *
 * 工作台要拼指标卡、漏斗卡、待办卡、快捷入口卡，
 * 外层再来一张大卡就回到「整页一张大白卡」了。
 * NCard 本身保留（它提供 naive 的 CSS 变量上下文，见文件头注释）。
 */
.crm-page-shell--plain .crm-page-shell__panel {
  background: transparent;
  border-radius: 0;
  box-shadow: none;
}

.crm-page-shell--plain .crm-page-shell__panel :deep(.n-card-content) {
  padding: 0;
}
</style>
