<!--
  2026-10-06 chenweihua
  SystemAppsConfigBlock — 设计器素材「系统应用」专属设置块（bizType 分发）。
  20261111-chenweihua：改为「选择分类」多选下拉，数据源与工作台系统应用卡片一致，
  只写 config.categoryIds（Viewer 按 id 自行加载应用），不再把分类与应用整份快照进文档。

  20261214-chenweihua：按用户要求与素材「综合应用」对齐设置方式，本块只提供两项：
    1) 卡片样式 —— 二选一，决定 Viewer 用哪套工作台观感渲染：
         rect   = 工作台「系统应用」的长方形磁贴（图标 + 名称/描述 + 悬停箭头）
         square = 工作台「常用入口」的正方形宫格（3 列图标 + 名称）
    2) 应用分类 —— 树形多选 /app-admin 的应用分类（独立表 sys_app_admin_classify），
                   生效后画布里只出现所选分类下的应用。
  旧版的分类下拉来自静态演示目录（workbenchCatalog），选完画布显示的还是假应用，故整块重做。
  分类不按「应用页面显示」开关过滤：用户明确挑了就要显示（见 useAppClassifyOptions 注释）。
-->
<script setup lang="ts">
import { computed, onMounted } from 'vue';
import type { BusinessComponentConfig } from '../../../types/business';
import { useAppClassifyOptions } from './useAppClassifyOptions';

const props = defineProps<{ config: BusinessComponentConfig }>();
const emit = defineEmits<{ (e: 'commit', patch: Record<string, unknown>): void }>();

const {
  options: categoryOptions,
  loading: categoryLoading,
  load: loadCategories
} = useAppClassifyOptions('SystemAppsConfig');

const cfg = () => props.config as Record<string, unknown>;

/** 卡片样式：存量文档没写过该字段时按长方形（工作台系统应用的观感）回显 */
const appStyle = computed(() => (cfg().appStyle === 'square' ? 'square' : 'rect'));

/** 已选分类：雪花 ID 按字符串存，Number() 会丢精度导致归组匹配不上 */
const categoryIds = computed<string[]>(() => {
  const raw = cfg().appCategoryIds;
  return Array.isArray(raw) ? raw.map(String) : [];
});

onMounted(loadCategories);

function onStyle(val: string) {
  emit('commit', { appStyle: val });
}

function onCategories(values: Array<string | number> | null) {
  emit('commit', { appCategoryIds: (values ?? []).map(String) });
}

/** 刷新：只重载分类下拉（应用是 Viewer 现取的，不需要写回文档） */
function refresh() {
  loadCategories();
}
</script>

<template>
  <div class="config-panel">
    <div class="config-row wide">
      <span class="config-label">卡片样式：</span>
      <NRadioGroup class="aph-ctl" :value="appStyle" name="sys-apps-style" @update:value="onStyle">
        <NRadioButton value="rect">长方形（系统应用）</NRadioButton>
        <NRadioButton value="square">正方形（常用应用）</NRadioButton>
      </NRadioGroup>
    </div>
    <div class="config-row wide">
      <span class="config-label">应用分类：</span>
      <!-- 20261214-chenweihua：NTreeSelect 的选项入参是 options（写成 data 会被当透传属性、下拉恒为「无数据」） -->
      <NTreeSelect
        class="aph-ctl flex-1"
        :value="categoryIds"
        :options="categoryOptions"
        :loading="categoryLoading"
        multiple
        checkable
        :cascade="false"
        filterable
        clearable
        :max-tag-count="3"
        placeholder="选择要展示的应用分类（可多选，不选则显示全部启用的分类）"
        @update:value="onCategories"
      />
    </div>
    <div class="config-row wide">
      <span class="config-label"></span>
      <NButton size="small" :loading="categoryLoading" @click="refresh">刷新数据</NButton>
      <span class="config-hint">
        {{ categoryIds.length ? `已选 ${categoryIds.length} 个分类` : '当前未指定分类' }}
      </span>
    </div>
    <p class="config-tip">
      样式决定画布用工作台「系统应用」的长方形磁贴还是「常用入口」的正方形宫格渲染。
      分类选项取自【应用管理】的应用分类，不按「应用页面显示」开关过滤 ——
      选中即显示，同一应用挂在多个所选分类下只显示一次； 不选分类即取全部已启用分类下的应用。
    </p>
  </div>
</template>

<style scoped>
/* 布局统一走全局 config-block.css（两列网格 / .config-tip 整行），本处不覆盖。
 * 独立前缀类（铁律：不得在 scoped 里重定义 .config-* 全局类）只补一件事 —— 给控件封顶宽度。 */
.aph-ctl {
  max-width: 420px;
}
</style>
