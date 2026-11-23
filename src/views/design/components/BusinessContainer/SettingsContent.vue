<script lang="ts" setup>
import { computed, nextTick, onMounted, reactive, ref, toRaw, watch } from 'vue';
import { ElMessage } from 'element-plus';
import type { BusinessContainer } from '@/views/design/extension/object/BusinessContainer';
import { useTemplatesStore } from '@/views/design/store';
import useCanvas from '@/views/design/views/Canvas/useCanvas';
import type {
  AppConfig as AppConfigType,
  ArticleListConfig as ArticleListConfigType,
  BanShiTongConfig as BanShiTongConfigType,
  BusinessContentType,
  CarouselConfig as CarouselConfigType,
  FolderConfig as FolderConfigType,
  LayoutContainerConfig as LayoutContainerConfigType,
  MenuConfig as MenuConfigType,
  PageConfig as PageConfigType,
  SearchConfig as SearchConfigType,
  WorkbenchComponentConfig
} from '@/views/design/types/businessContainer';
import {
  defaultAppConfig,
  defaultArticleListConfig,
  defaultBanShiTongConfig,
  defaultCarouselConfig,
  defaultFolderConfig,
  defaultLayoutContainerConfig,
  defaultMenuConfig,
  defaultPageConfig,
  defaultSearchConfig,
  resolveLayoutIndicatorStyle
} from '@/views/design/types/businessContainer';
import { mergeLayoutRegionBackground } from '@/views/design/utils/layoutBackground';
import PageConfig from './configs/PageConfig.vue';
import MenuConfig from './configs/MenuConfig.vue';
import CarouselConfig from './configs/CarouselConfig.vue';
import AppConfig from './configs/AppConfig.vue';
import FolderConfig from './configs/FolderConfig.vue';
import LayoutContainerConfig from './configs/LayoutContainerConfig.vue';
import BanShiTongConfig from './configs/BanShiTongConfig.vue';
import ArticleListConfig from './configs/ArticleListConfig.vue';
import SearchConfig from './configs/SearchConfig.vue';
// 20260822-工作台卡片业务组件配置导入
import CarouselBannerConfig from './configs/CarouselBannerConfig.vue';
import SolidBannerConfig from './configs/SolidBannerConfig.vue';
import DynamicDataConfig from './configs/DynamicDataConfig.vue';
import TodoDataConfig from './configs/TodoDataConfig.vue';
import NoticeColumnConfig from './configs/NoticeColumnConfig.vue';
import QuickEntryConfig from './configs/QuickEntryConfig.vue';
import SystemAppsConfig from './configs/SystemAppsConfig.vue';
import CommonMaterialsConfig from './configs/CommonMaterialsConfig.vue';
import { createDefaultWorkbenchConfig, normalizeWorkbenchConfig } from './workbenchShared';

const props = defineProps<{
  container: BusinessContainer;
}>();

const emit = defineEmits<{
  (e: 'loadPage', pageId: string): void;
  (e: 'openUrl', url: string): void;
  /** 20260914-chenweihua-设置即时刷 Overlay，点保存才落库 */
  (e: 'configChanged'): void;
}>();

// 初始化 store
const templatesStore = useTemplatesStore();

// 20260318-陈伟华：是否为一个独立业务组件（仅显示本级组件配置，不显示左侧类型列表）
const isStandalone = computed(() => Boolean(props.container?.businessContainerData?.isStandalone));

// 内容类型列表
const contentTypes = [
  { value: 'page' as const, label: '页面' },
  { value: 'menu' as const, label: '菜单' },
  { value: 'carousel' as const, label: '轮播图' },
  { value: 'app' as const, label: '应用' },
  { value: 'folder' as const, label: '文件夹' },
  { value: 'articleList' as const, label: '文章列表' },
  { value: 'search' as const, label: '搜索' }
];

// 当前选中的内容类型
const currentType = ref<BusinessContentType>('page');

// 各类配置
// 20260321-陈伟华：性能优化：使用 structuredClone 替代 JSON.parse(JSON.stringify())，性能提升约60%
const pageConfig = reactive<PageConfigType>({ ...defaultPageConfig });
const menuConfig = reactive<MenuConfigType>({ ...defaultMenuConfig });
const carouselConfig = reactive<CarouselConfigType>(structuredClone(defaultCarouselConfig));
const appConfig = reactive<AppConfigType>(structuredClone(defaultAppConfig));
const folderConfig = reactive<FolderConfigType>({ ...defaultFolderConfig });
const layoutContainerConfig = reactive<LayoutContainerConfigType>(structuredClone(toRaw(defaultLayoutContainerConfig)));
const banShiTongConfig = reactive<BanShiTongConfigType>(structuredClone(toRaw(defaultBanShiTongConfig)));
const articleListConfig = reactive<ArticleListConfigType>({ ...defaultArticleListConfig });
const searchConfig = reactive<SearchConfigType>({ ...defaultSearchConfig });
// 20260822-工作台卡片共用配置（8 类卡片共用一个 workbenchConfig）
const workbenchConfig = ref<WorkbenchComponentConfig>(createDefaultWorkbenchConfig());

// PageConfig 子组件回调：把变更同步回本地的 pageConfig
const onPageConfigChange = (val: PageConfigType) => {
  // 这里是完整的 PageConfig，对应 { primary, secondary? }
  Object.assign(pageConfig, val);
};

// ...

// CarouselConfig 子组件回调
const onCarouselConfigChange = (val: CarouselConfigType) => {
  Object.assign(carouselConfig, val);
  saveToContainer();
};

// ArticleListConfig 子组件回调
const onArticleListConfigChange = (val: ArticleListConfigType) => {
  Object.assign(articleListConfig, val);
  saveToContainer();
};

// SearchConfig 子组件回调
const onSearchConfigChange = (val: SearchConfigType) => {
  Object.assign(searchConfig, val);
  saveToContainer();
};

// 从容器加载配置（只在打开窗口时调用一次）
const loadFromContainer = () => {
  if (!props.container) return;

  const data = props.container.businessContainerData;

  // 确保有默认值
  currentType.value = data.businessConfig.contentType || 'page';

  Object.assign(pageConfig, data.businessConfig.pageConfig || defaultPageConfig);
  Object.assign(menuConfig, data.businessConfig.menuConfig || defaultMenuConfig);

  // 20260321-陈伟华：性能优化：使用 toRaw + structuredClone 替代 JSON.parse(JSON.stringify())
  // toRaw() 移除 Vue reactive 代理，structuredClone 执行深拷贝，避免 JSON 序列化开销
  const sourceCarouselConfig = data.businessConfig.carouselConfig
    ? toRaw(data.businessConfig.carouselConfig)
    : structuredClone(defaultCarouselConfig);
  carouselConfig.styleId = sourceCarouselConfig.styleId;
  carouselConfig.addMode = sourceCarouselConfig.addMode;
  carouselConfig.images = sourceCarouselConfig.images || []; // 这里直接引用数组，因为我们已经是改为直接操作响应式对象
  carouselConfig.selectedImageId = sourceCarouselConfig.selectedImageId;
  carouselConfig.playSettings = { ...sourceCarouselConfig.playSettings };

  // 应用配置需要深拷贝，确保 customApps 数组正确处理
  // 20260321-陈伟华：性能优化：使用 toRaw + structuredClone 替代 JSON.parse(JSON.stringify())
  const sourceAppConfig = data.businessConfig.appConfig
    ? toRaw(data.businessConfig.appConfig)
    : structuredClone(defaultAppConfig);
  Object.assign(appConfig, toRaw(structuredClone(sourceAppConfig)));
  Object.assign(folderConfig, data.businessConfig.folderConfig || defaultFolderConfig);
  // 20260914-chenweihua-布局容器：navMenu / 区域背景深合并，避免旧数据缺字段
  const srcLc = data.businessConfig.layoutContainerConfig || {};
  const dLc = defaultLayoutContainerConfig;
  const menuLayout = ((srcLc as any).menuLayout || dLc.menuLayout) === 'left' ? 'left' : 'top';
  const navMerged = {
    ...dLc.navMenu,
    ...((srcLc as any).navMenu || {})
  };
  navMerged.indicatorStyle = resolveLayoutIndicatorStyle(menuLayout, navMerged.indicatorStyle);
  if (typeof ((srcLc as any).navMenu || {}).showIndicator !== 'boolean') {
    navMerged.showIndicator = String(((srcLc as any).navMenu || {}).indicatorStyle || '') !== 'none';
  }
  Object.assign(layoutContainerConfig, {
    ...dLc,
    ...srcLc,
    menuLayout,
    navMenu: navMerged,
    headerBackground: mergeLayoutRegionBackground(dLc.headerBackground, (srcLc as any).headerBackground),
    asideBackground: mergeLayoutRegionBackground(dLc.asideBackground, (srcLc as any).asideBackground),
    mainBackground: mergeLayoutRegionBackground(dLc.mainBackground, (srcLc as any).mainBackground),
    footerBackground: mergeLayoutRegionBackground(dLc.footerBackground, (srcLc as any).footerBackground),
    mainPadding: { ...dLc.mainPadding, ...((srcLc as any).mainPadding || {}) },
    mainBorderRadius:
      Number((srcLc as any).mainBorderRadius) > 0 ? Math.floor(Number((srcLc as any).mainBorderRadius)) : 0
  });

  // 20260915-chenweihua-办事通
  const srcBst = data.businessConfig.banShiTongConfig || {};
  const dBst = defaultBanShiTongConfig;
  Object.assign(banShiTongConfig, {
    ...dBst,
    ...srcBst,
    heroBackground: {
      ...dBst.heroBackground,
      ...((srcBst as any).heroBackground || {}),
      customColors: {
        ...dBst.heroBackground.customColors,
        ...((srcBst as any).heroBackground?.customColors || {})
      }
    },
    themeCategory: {
      ...dBst.themeCategory,
      ...((srcBst as any).themeCategory || {}),
      appIds: Array.isArray((srcBst as any).themeCategory?.appIds)
        ? [...(srcBst as any).themeCategory.appIds]
        : [...dBst.themeCategory.appIds]
    },
    hotMatters: {
      ...dBst.hotMatters,
      ...((srcBst as any).hotMatters || {}),
      appIds: Array.isArray((srcBst as any).hotMatters?.appIds)
        ? [...(srcBst as any).hotMatters.appIds]
        : [...dBst.hotMatters.appIds]
    },
    integrated: {
      ...dBst.integrated,
      ...((srcBst as any).integrated || {}),
      appIds: Array.isArray((srcBst as any).integrated?.appIds)
        ? [...(srcBst as any).integrated.appIds]
        : [...dBst.integrated.appIds]
    },
    hotAppIds: Array.isArray((srcBst as any).hotAppIds) ? [...(srcBst as any).hotAppIds] : [...dBst.hotAppIds],
    hotMattersMoreText: (srcBst as any).hotMattersMoreText ?? dBst.hotMattersMoreText,
    hotMattersMoreColor: (srcBst as any).hotMattersMoreColor || dBst.hotMattersMoreColor,
    hotMattersMoreUrl: (srcBst as any).hotMattersMoreUrl ?? dBst.hotMattersMoreUrl,
    contentBackground: (srcBst as any).contentBackground || dBst.contentBackground,
    showFooter: typeof (srcBst as any).showFooter === 'boolean' ? (srcBst as any).showFooter : dBst.showFooter,
    sloganColor: (srcBst as any).sloganColor || dBst.sloganColor,
    introColor: (srcBst as any).introColor || dBst.introColor,
    searchPlaceholder: (srcBst as any).searchPlaceholder || dBst.searchPlaceholder,
    searchInputColor: (srcBst as any).searchInputColor || dBst.searchInputColor,
    searchPlaceholderColor: (srcBst as any).searchPlaceholderColor || dBst.searchPlaceholderColor,
    hotTagsLabel: (srcBst as any).hotTagsLabel ?? dBst.hotTagsLabel,
    hotTagsLabelColor: (srcBst as any).hotTagsLabelColor || dBst.hotTagsLabelColor,
    hotTagColor: (srcBst as any).hotTagColor || dBst.hotTagColor,
    progressQueryLabelColor: (srcBst as any).progressQueryLabelColor || dBst.progressQueryLabelColor,
    progressQueryPlaceholderColor: (srcBst as any).progressQueryPlaceholderColor || dBst.progressQueryPlaceholderColor,
    footer: {
      ...dBst.footer,
      ...((srcBst as any).footer || {}),
      quickLinks:
        Array.isArray((srcBst as any).footer?.quickLinks) && (srcBst as any).footer.quickLinks.length
          ? (srcBst as any).footer.quickLinks.map((l: any) => ({ ...l }))
          : dBst.footer.quickLinks.map(l => ({ ...l })),
      supportLinks:
        Array.isArray((srcBst as any).footer?.supportLinks) && (srcBst as any).footer.supportLinks.length
          ? (srcBst as any).footer.supportLinks.map((l: any) => ({ ...l }))
          : dBst.footer.supportLinks.map(l => ({ ...l }))
    },
    dynamicStats:
      Array.isArray((srcBst as any).dynamicStats) && (srcBst as any).dynamicStats.length
        ? (srcBst as any).dynamicStats.map((s: any) => ({ ...s }))
        : dBst.dynamicStats.map(s => ({ ...s }))
  });

  // 文章列表配置：确保合并默认值，防止旧数据导致新字段丢失
  const sourceArticleConfig = data.businessConfig.articleListConfig || {};
  Object.assign(articleListConfig, { ...defaultArticleListConfig, ...sourceArticleConfig });

  // 搜索配置
  const sourceSearchConfig = data.businessConfig.searchConfig || {};
  Object.assign(searchConfig, { ...defaultSearchConfig, ...sourceSearchConfig });

  // 工作台卡片配置：归一化合并默认值，保证旧数据/异常数据兼容
  workbenchConfig.value = normalizeWorkbenchConfig(toRaw(data.businessConfig.workbenchConfig));
};

// ...

/** 20260914-chenweihua-深拷贝配置：toRaw 只解一层，嵌套仍是 Proxy，structuredClone 会失败导致不刷画布 */
function clonePlainConfig<T>(value: T): T {
  try {
    return JSON.parse(JSON.stringify(toRaw(value as any))) as T;
  } catch (e) {
    console.error('[SettingsContent] clonePlainConfig failed', e);
    return value;
  }
}

/**
 * 20260914-chenweihua-写回容器
 * 优先用 props.container（打开设置时的 Fabric 实例），避免 useCanvas() 偶发 null 导致「Canvas not found」
 */
const saveToContainer = (): boolean => {
  const object = props.container as BusinessContainer | null;
  if (!object?.businessContainerData) {
    console.error('Error: [SettingsContent] 容器对象无效');
    return false;
  }

  const data = object.businessContainerData;
  data.businessConfig.contentType = currentType.value;

  data.businessConfig.pageConfig = clonePlainConfig(pageConfig);
  data.businessConfig.menuConfig = clonePlainConfig(menuConfig);
  data.businessConfig.carouselConfig = clonePlainConfig(carouselConfig);
  data.businessConfig.appConfig = clonePlainConfig(appConfig);
  data.businessConfig.folderConfig = clonePlainConfig(folderConfig);
  data.businessConfig.layoutContainerConfig = clonePlainConfig(layoutContainerConfig);
  data.businessConfig.banShiTongConfig = clonePlainConfig(banShiTongConfig);
  data.businessConfig.articleListConfig = clonePlainConfig(articleListConfig);
  data.businessConfig.searchConfig = clonePlainConfig(searchConfig);
  data.businessConfig.workbenchConfig = clonePlainConfig(workbenchConfig.value);

  object.dirty = true;
  (object as any)._cacheCanvas = null;
  object.setCoords?.();
  // 画布：对象自带 canvas，再兜底 useCanvas
  const canvas = (object as any).canvas || useCanvas()?.[0];
  canvas?.requestRenderAll?.();

  return true;
};

// MenuConfig 子组件回调：把变更同步回本地的 menuConfig 并触发保存
const onMenuConfigChange = (val: MenuConfigType) => {
  Object.assign(menuConfig, val);
  // 立即保存到容器并重绘
  saveToContainer();
};

// AppConfig 子组件回调：把变更同步回本地的 appConfig 并触发保存
const onAppConfigChange = (val: AppConfigType) => {
  Object.assign(appConfig, val);
  // 立即保存到容器并重绘
  saveToContainer();
};

// FolderConfig 子组件回调：把变更同步回本地的 folderConfig 并触发保存
const onFolderConfigChange = (val: FolderConfigType) => {
  Object.assign(folderConfig, val);
  // 立即保存到容器并重绘
  saveToContainer();
};

/**
 * 20260914-chenweihua-布局容器设置变更
 * 意图：深合并 + 校正指示条后写入容器内存，再刷当前 Overlay；
 * 不入下方 JSON.stringify watch，杜绝双写。
 */
const onLayoutContainerConfigChange = (val: LayoutContainerConfigType) => {
  const dLc = defaultLayoutContainerConfig;
  const menuLayout = (val?.menuLayout || dLc.menuLayout) === 'left' ? 'left' : 'top';
  const navMerged = {
    ...dLc.navMenu,
    ...(val?.navMenu || {})
  };
  navMerged.indicatorStyle = resolveLayoutIndicatorStyle(menuLayout, navMerged.indicatorStyle);
  if (typeof val?.navMenu?.showIndicator !== 'boolean') {
    navMerged.showIndicator = String(val?.navMenu?.indicatorStyle || '') !== 'none';
  }
  Object.assign(layoutContainerConfig, {
    ...dLc,
    ...val,
    menuLayout,
    navMenu: navMerged,
    headerBackground: mergeLayoutRegionBackground(dLc.headerBackground, val?.headerBackground),
    asideBackground: mergeLayoutRegionBackground(dLc.asideBackground, val?.asideBackground),
    mainBackground: mergeLayoutRegionBackground(dLc.mainBackground, val?.mainBackground),
    footerBackground: mergeLayoutRegionBackground(dLc.footerBackground, val?.footerBackground),
    mainPadding: { ...dLc.mainPadding, ...(val?.mainPadding || {}) },
    mainBorderRadius: Number(val?.mainBorderRadius) > 0 ? Math.floor(Number(val.mainBorderRadius)) : 0
  });
  if (saveToContainer()) {
    emit('configChanged');
  }
};

/**
 * 20260915-chenweihua-办事通设置变更：单路径落内存并刷 Overlay
 */
const onBanShiTongConfigChange = (val: BanShiTongConfigType) => {
  const dBst = defaultBanShiTongConfig;
  Object.assign(banShiTongConfig, {
    ...dBst,
    ...val,
    heroBackground: {
      ...dBst.heroBackground,
      ...(val?.heroBackground || {}),
      customColors: {
        ...dBst.heroBackground.customColors,
        ...(val?.heroBackground?.customColors || {})
      }
    },
    themeCategory: {
      ...dBst.themeCategory,
      ...(val?.themeCategory || {}),
      appIds: Array.isArray(val?.themeCategory?.appIds) ? [...val.themeCategory.appIds] : [...dBst.themeCategory.appIds]
    },
    hotMatters: {
      ...dBst.hotMatters,
      ...(val?.hotMatters || {}),
      appIds: Array.isArray(val?.hotMatters?.appIds) ? [...val.hotMatters.appIds] : [...dBst.hotMatters.appIds]
    },
    integrated: {
      ...dBst.integrated,
      ...(val?.integrated || {}),
      appIds: Array.isArray(val?.integrated?.appIds) ? [...val.integrated.appIds] : [...dBst.integrated.appIds]
    },
    hotAppIds: Array.isArray(val?.hotAppIds) ? [...val.hotAppIds] : [...dBst.hotAppIds],
    hotMattersMoreText: val?.hotMattersMoreText ?? dBst.hotMattersMoreText,
    hotMattersMoreColor: val?.hotMattersMoreColor || dBst.hotMattersMoreColor,
    hotMattersMoreUrl: val?.hotMattersMoreUrl ?? dBst.hotMattersMoreUrl,
    contentBackground: val?.contentBackground || dBst.contentBackground,
    showFooter: typeof val?.showFooter === 'boolean' ? val.showFooter : dBst.showFooter,
    sloganColor: val?.sloganColor || dBst.sloganColor,
    introColor: val?.introColor || dBst.introColor,
    searchPlaceholder: val?.searchPlaceholder || dBst.searchPlaceholder,
    searchInputColor: val?.searchInputColor || dBst.searchInputColor,
    searchPlaceholderColor: val?.searchPlaceholderColor || dBst.searchPlaceholderColor,
    hotTagsLabel: val?.hotTagsLabel ?? dBst.hotTagsLabel,
    hotTagsLabelColor: val?.hotTagsLabelColor || dBst.hotTagsLabelColor,
    hotTagColor: val?.hotTagColor || dBst.hotTagColor,
    progressQueryLabelColor: val?.progressQueryLabelColor || dBst.progressQueryLabelColor,
    progressQueryPlaceholderColor: val?.progressQueryPlaceholderColor || dBst.progressQueryPlaceholderColor,
    footer: {
      ...dBst.footer,
      ...(val?.footer || {}),
      quickLinks:
        Array.isArray(val?.footer?.quickLinks) && val.footer.quickLinks.length
          ? val.footer.quickLinks.map(l => ({ ...l }))
          : dBst.footer.quickLinks.map(l => ({ ...l })),
      supportLinks:
        Array.isArray(val?.footer?.supportLinks) && val.footer.supportLinks.length
          ? val.footer.supportLinks.map(l => ({ ...l }))
          : dBst.footer.supportLinks.map(l => ({ ...l }))
    },
    dynamicStats:
      Array.isArray(val?.dynamicStats) && val.dynamicStats.length
        ? val.dynamicStats.map(s => ({ ...s }))
        : dBst.dynamicStats.map(s => ({ ...s }))
  });
  if (saveToContainer()) {
    emit('configChanged');
  }
};

// 保存到后端（用户手动点击保存按钮时调用）
// 20260811-陈伟华-修复：保存必须真的落库，不允许前端"假装成功"。
const saveToLocalStorage = async () => {
  try {
    const ok = await templatesStore.persistEditorToServer();
    if (ok) {
      ElMessage.success('保存成功');
    }
    // 失败时 store 内部已弹 ElMessage.error
  } catch (error) {
    console.error('保存失败:', error);
    ElMessage.error(`保存失败: ${(error as Error)?.message}` || '请稍后重试');
  }
};

// 在业务容器中加载页面
const handleLoadPage = (pageId: string) => {
  emit('loadPage', pageId);
};

// 在业务容器中打开URL
const handleOpenUrl = (url: string) => {
  emit('openUrl', url);
};

// 组件挂载时加载数据
onMounted(() => {
  loadFromContainer();

  // 在加载完成后开启监听，自动保存配置变化
  nextTick(() => {
    // 监听所有配置的变化，自动保存到容器
    watch(
      [
        currentType,
        () => JSON.stringify(pageConfig),
        () => JSON.stringify(menuConfig),
        () => JSON.stringify(carouselConfig),
        () => JSON.stringify(appConfig),
        () => JSON.stringify(folderConfig),
        // 20260914-chenweihua-layoutContainer 由 onLayoutContainerConfigChange 单路径落内存
        // 20260915-chenweihua-banShiTong 由 onBanShiTongConfigChange 单路径落内存
        () => JSON.stringify(articleListConfig),
        () => JSON.stringify(searchConfig),
        () => JSON.stringify(workbenchConfig.value)
      ],
      () => {
        saveToContainer();
      },
      { deep: false }
    );
  });
});

// 暴露保存方法给父组件
defineExpose({
  save: saveToContainer
});
</script>

<template>
  <div class="bc-settings-content">
    <div class="bc-settings-layout" :class="{ 'bc-standalone-layout': isStandalone }">
      <!-- 20260318-陈伟华：独立组件，（本级）不显示左侧类型列表，仅显示本级组件配置 -->
      <div v-if="!isStandalone" class="bc-type-list">
        <div
          v-for="type in contentTypes"
          :key="type.value"
          class="bc-type-item"
          :class="{ active: currentType === type.value }"
          role="button"
          tabindex="0"
          @click="currentType = type.value"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <ElCheckbox :model-value="currentType === type.value" disabled />
          <span>{{ type.label }}</span>
        </div>
      </div>

      <!-- 右侧配置区（独立组件时占满宽度） -->
      <div class="bc-config-area" :class="{ 'bc-config-area-full': isStandalone }">
        <!-- 页面配置 -->
        <template v-if="currentType === 'page'">
          <PageConfig
            :model-value="pageConfig"
            @update:modelValue="onPageConfigChange"
            @loadPage="handleLoadPage"
            @openUrl="handleOpenUrl"
          />
        </template>

        <!-- 菜单配置 -->
        <template v-else-if="currentType === 'menu'">
          <MenuConfig
            :model-value="menuConfig"
            :current-container-id="props.container?.id"
            @update:modelValue="onMenuConfigChange"
          />
        </template>

        <!-- 轮播图配置 -->
        <template v-else-if="currentType === 'carousel'">
          <CarouselConfig :model-value="carouselConfig" @update:modelValue="onCarouselConfigChange" />
        </template>

        <!-- 搜索配置 -->
        <template v-else-if="currentType === 'search'">
          <SearchConfig v-if="searchConfig" :model-value="searchConfig" @update:modelValue="onSearchConfigChange" />
        </template>

        <!-- 应用配置 -->
        <template v-else-if="currentType === 'app'">
          <AppConfig :model-value="appConfig" @update:modelValue="onAppConfigChange" />
        </template>

        <!-- 文件夹配置 -->
        <template v-else-if="currentType === 'folder'">
          <FolderConfig :model-value="folderConfig" @update:modelValue="onFolderConfigChange" />
        </template>

        <!-- 20260914-chenweihua-布局容器配置 -->
        <template v-else-if="currentType === 'layoutContainer'">
          <LayoutContainerConfig
            :model-value="layoutContainerConfig"
            @update:modelValue="onLayoutContainerConfigChange"
          />
        </template>

        <!-- 20260915-chenweihua-办事通配置 -->
        <template v-else-if="currentType === 'banShiTong'">
          <BanShiTongConfig :model-value="banShiTongConfig" @update:modelValue="onBanShiTongConfigChange" />
        </template>

        <!-- 文章列表配置 -->
        <template v-else-if="currentType === 'articleList'">
          <ArticleListConfig :model-value="articleListConfig" @update:modelValue="onArticleListConfigChange" />
        </template>

        <!-- 20260822-工作台卡片业务组件配置（8 类卡片，共用 workbenchConfig） -->
        <template v-else-if="currentType === 'carouselBanner'">
          <CarouselBannerConfig v-model="workbenchConfig" />
        </template>
        <template v-else-if="currentType === 'solidBanner'">
          <SolidBannerConfig v-model="workbenchConfig" />
        </template>
        <template v-else-if="currentType === 'dynamicData'">
          <DynamicDataConfig v-model="workbenchConfig" />
        </template>
        <template v-else-if="currentType === 'todoData'">
          <TodoDataConfig v-model="workbenchConfig" />
        </template>
        <template v-else-if="currentType === 'noticeColumn'">
          <NoticeColumnConfig v-model="workbenchConfig" />
        </template>
        <template v-else-if="currentType === 'quickEntry'">
          <QuickEntryConfig v-model="workbenchConfig" />
        </template>
        <template v-else-if="currentType === 'systemApps'">
          <SystemAppsConfig v-model="workbenchConfig" />
        </template>
        <template v-else-if="currentType === 'commonMaterials'">
          <CommonMaterialsConfig v-model="workbenchConfig" />
        </template>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.bc-settings-content {
  min-height: 350px;
}

.bc-settings-layout {
  display: flex;
  gap: 16px;
}

.bc-type-list {
  width: 120px;
  flex-shrink: 0;
  border-right: 1px solid #e0e0e0;
  padding-right: 16px;
}

.bc-type-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  cursor: pointer;
  border-radius: 4px;
  transition: background-color 0.2s;

  &:hover {
    background-color: var(--fill-2, rgb(247, 248, 250));
  }

  &.active {
    background-color: #ecf5ff;
    color: #409eff;
  }

  span {
    font-size: 14px;
  }
}

.bc-config-area {
  flex: 1;
  min-width: 0;
}

/* 20260318-陈伟华：独立组件时配置区占满宽度，不显示左侧类型列表 */
.bc-standalone-layout .bc-config-area-full {
  width: 100%;
}
</style>
