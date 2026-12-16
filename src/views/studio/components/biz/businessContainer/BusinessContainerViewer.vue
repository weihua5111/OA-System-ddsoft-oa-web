<!--
  20261006-chenweihua
  BusinessContainerViewer — 业务容器分发器
  轻量级 type -> viewer 映射，替代 design/editor 中 746 行的全量注册表
  按类型动态分发到对应 viewer，不耦合具体业务
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * BusinessContainerViewer — 业务容器分发器
 * 按 config.type 动态映射到对应 viewer 组件
 *
 * 20261009-chenweihua：viewer 映射抽取至 viewerRegistry.ts，
 * 新增组件只需在注册表追加一行，分发器无需改动，符合开闭原则。
 *
 * 20261216-chenweihua：新增「被菜单当显示容器用」的运行态地址覆盖 ——
 * 【菜单】组件在设置里把本页某个业务容器选为「显示容器」后，点菜单会把目标页面写进
 * stores/containerNav.ts，本容器按自己的节点 id 读出来并覆盖 page 桶的 url；
 * 不进文档、不落库，刷新即回到设计时配置的页面。
 */
import { computed, inject, unref } from 'vue';
import type { ComputedRef } from 'vue';
import type { BusinessComponentConfig, BusinessContainerContentType } from '../../../types/business';
import { BUSINESS_CONTAINER_CONFIG_KEYS, BUSINESS_CONTAINER_CONTENT_TYPES } from '../../../types/business';
import PanelHeader from '../shared/PanelHeader.vue';
import { hasPanelTitleContent } from '../shared/panelHeader';
// 20261216-chenweihua：改用带缓存的 resolveViewerComponent，避免每次 config 变化都新建异步组件定义
// 20261216-chenweihua：【菜单】把本容器设为「显示容器」后，点菜单注入的运行态地址走 containerNav
import { useContainerNavStore } from '../../../stores';
import { STUDIO_RUNTIME_KEY } from '../../../core/runtime/context';
import type { StudioRuntimeContext } from '../../../core/runtime/context';
import { resolveViewerComponent } from './viewerRegistry';

interface Props {
  config: BusinessComponentConfig;
  width?: number;
  height?: number;
  /**
   * 20261008-chenweihua：是否可交互。
   * 由画布按「编辑态 / 预览态」透传（对齐 BanShiTongViewer 的同名口径），
   * 只有真正带表单的 viewer 会消费它；其余 viewer 收到也会忽略。
   */
  interactive?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  width: 400,
  height: 300,
  interactive: false
});

/**
 * 20261216-chenweihua：本容器对应的运行态导航地址（由【菜单】的「显示容器」绑定写入）。
 *
 * 节点 id 只能从 DomNode provide 的运行时上下文取（本组件的 props 里没有 node）。
 * 这里刻意不用 useStudioRuntime()：DomNode 实际 provide 的是一个 ComputedRef
 * （context.ts 的注入类型标注与实现不符），当成普通对象读 .nodeId 会拿到 undefined，
 * 所以注入进来先 unref 摊平，两种形态都能取到。
 * 没有 provider（单测直接挂载本组件）时 nodeId 为空串 → urlOf 返回 '' → 覆盖不生效，
 * 渲染结果与改动前逐字节一致。
 */
const containerNav = useContainerNavStore();
const runtime = inject(STUDIO_RUNTIME_KEY, null) as StudioRuntimeContext | ComputedRef<StudioRuntimeContext> | null;
const selfNodeId = computed(() => unref(runtime)?.nodeId ?? '');
/** 空串 = 没被导航过，容器照渲染自己 pageConfig 里配置的页面 */
const navUrl = computed(() => containerNav.urlOf(selfNodeId.value));

/** 从集中注册表解析对应 viewer（组件定义按 type 全局缓存，身份稳定） */
const resolvedViewer = computed(() => resolveViewerComponent(props.config.type));

/**
 * 20261009-chenweihua
 * 业务容器（type=businessContainer）按 contentType 渲染内容 —— 对齐 design/editor：
 * 容器自身只决定「装什么」（页面/菜单/轮播图/应用/文件夹/文章列表/搜索），
 * 具体参数从对应子配置桶（pageConfig/menuConfig/...）里取，与设置面板同一份数据。
 */

/** 内容类型：缺失/非法值回退 page（与设置面板同一口径） */
const contentType = computed<BusinessContainerContentType>(() => {
  const raw = (props.config as { contentType?: string }).contentType;
  return BUSINESS_CONTAINER_CONTENT_TYPES.some(item => item.value === raw)
    ? (raw as BusinessContainerContentType)
    : 'page';
});

/** 子配置桶摊平成子 viewer 期望的整体 config */
const innerConfig = computed<BusinessComponentConfig>(() => {
  const raw = (props.config as Record<string, unknown>)[BUSINESS_CONTAINER_CONFIG_KEYS[contentType.value]];
  const bucket = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const inner: Record<string, unknown> = { type: contentType.value, ...bucket };
  // 20261216-chenweihua：被设为菜单的「显示容器」后，用点菜单注入的地址覆盖 pageConfig.url。
  // 只覆盖 page 桶（其余内容类型没有 url 语义），且只改这份临时对象、不回写文档 ——
  // 所以刷新 / 切页 / 撤销栈都看不到它，容器始终回到设计时配置的那一页。
  if (contentType.value === 'page' && navUrl.value) inner.url = navUrl.value;
  return inner as BusinessComponentConfig;
});

const innerViewer = computed(() => resolveViewerComponent(contentType.value));

/**
 * 标题栏是否渲染：必须与 PanelHeader 的 `headerVisible` 严格一致。
 *
 * 2026-10-10 chenweihua：用户反馈「开启标题」开关关掉后标题栏仍在显示。
 * 根因是这里与 PanelHeader 都用了 `A || B`（基础开关 或 更多按钮）——
 * 只要「更多」启用，showBuiltinTitle=false 也拦不住。
 *
 * 现在改为「总开关优先」：`showBuiltinTitle === false` 时整条横条不渲染，
 * 「更多」按钮也随之隐藏（设置面板里两者是独立开关，用户预期前者是总开关）。
 *
 *  两处判定必须同步改，否则横条消失后 body 仍会预留 46px 高度，
 *    表现为内容区顶部凭空多一块空白（hasHeader 用于 bodyHeight 计算）。
 *
 * 20261217-chenweihua：这条注释预警的漂移真的又踩了一次 —— PanelHeader 新增
 * 「标题为空白串就不渲染」后，这里仍按有横条扣 46px，内容区比实际可用空间矮 46px，
 * 表现为「页面型内容（iframe）下边不到底、还剩一块空白」。
 * 内容判定不再手抄，改为 import shared/panelHeader 的 hasPanelTitleContent，单一真源。
 */
const hasHeader = computed(() => {
  const cfg = props.config as Record<string, unknown>;
  // 总开关：显式 false 时整条横条不渲染（含更多按钮）
  if (cfg.showBuiltinTitle === false) return false;
  const titleMode = (cfg.titleText as { mode?: string } | undefined)?.mode;
  // 标题文字/自定义图标至少有一个能渲染出来，横条才有存在意义
  const titleShown =
    titleMode !== 'hidden' &&
    hasPanelTitleContent(cfg.title as string | undefined, cfg.icon as { mode?: string; image?: string } | undefined);
  // 2026-10-10 chenweihua：与 PanelHeader.headerMore 保持同一优先级 ——
  // config.more 存在时只看它，否则回退 builtinMore。此处若仍用「或」，
  // 会与 PanelHeader 得出不同结论（按钮没了但仍预留 46px）。
  const advMore = cfg.more as { enabled?: boolean } | undefined;
  const builtinMore = cfg.builtinMore as { enabled?: boolean } | undefined;
  const moreEnabled = advMore ? Boolean(advMore.enabled) : Boolean(builtinMore?.enabled);
  return titleShown || moreEnabled;
});

/** 标题栏高度：自定义高度优先，否则取默认 46px（padding 12*2 + 行高 ~22 + 下边框 1） */
const headerHeight = computed(() => {
  const cfg = props.config as Record<string, unknown>;
  const custom = (cfg.height as { mode?: string; value?: number } | undefined) ?? undefined;
  if (custom?.mode === 'custom' && custom.value) return custom.value;
  return 46;
});

/** 内容区尺寸：容器尺寸扣掉标题栏，避免子 viewer 按原始高度撑破容器 */
const bodyWidth = computed(() => props.width);
const bodyHeight = computed(() => Math.max(0, props.height - (hasHeader.value ? headerHeight.value : 0)));
</script>

<template>
  <div class="business-container-viewer">
    <!--
      2026-10-07 chenweihua
      businessContainer 自身渲染：带统一标题栏（PanelHeader）+ 内容区。
      之前缺少该分支，落到 fallback，导致标题设置后画布不可见。
      2026-10-09 chenweihua：内容区按 contentType 渲染对应 viewer，
      与【设置】面板的内容类型选择联动（对齐 design/editor）。
    -->
    <div v-if="config.type === 'businessContainer'" class="bc-root">
      <PanelHeader
        :title="config.title"
        :show-title="config.showBuiltinTitle !== false"
        :more="config.builtinMore"
        :config="config"
      />
      <div class="bc-root__body">
        <component
          :is="innerViewer"
          v-if="innerViewer"
          :config="innerConfig"
          :width="bodyWidth"
          :height="bodyHeight"
          :interactive="interactive"
        />
        <div v-else class="bc-root__placeholder">
          <i class="i-lucide-box" />
          <span>业务容器</span>
        </div>
      </div>
    </div>

    <component
      :is="resolvedViewer"
      v-else-if="resolvedViewer"
      :config="config"
      :width="width"
      :height="height"
      :interactive="interactive"
    />
    <div v-else class="business-container-viewer__fallback">
      <i class="i-lucide-box" />
      <span>业务容器: {{ config.type }}</span>
    </div>
  </div>
</template>

<style scoped>
.business-container-viewer {
  width: 100%;
  height: 100%;
}

/* businessContainer 自身根：纵向弹性布局，标题栏固定高度，内容区自适应 */
.bc-root {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  overflow: hidden;
}
.bc-root__body {
  flex: 1;
  min-height: 0;
  overflow: auto;
}
.bc-root__placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  height: 100%;
  color: #9ca3af;
}
.bc-root__placeholder i {
  width: 24px;
  height: 24px;
}

.business-container-viewer__fallback {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  height: 100%;
  color: #9ca3af;
  background: #f9fafb;
  border-radius: 8px;
}
.business-container-viewer__fallback i {
  width: 32px;
  height: 32px;
}
</style>
