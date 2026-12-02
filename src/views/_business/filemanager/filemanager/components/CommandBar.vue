<script setup lang="ts">
/**
 * 命令栏：面包屑地址栏 + 搜索 + 视图切换，固定 48px 单行。
 *
 * 20261111-chenweihua：「新建 / 上传」移到左侧导航上方，命令栏只保留浏览控制类控件。
 *
 * 这是本次重构的关键收敛点——原实现把工具栏、面包屑、上传面板拆成三行，
 * 首屏只剩 6~8 行列表。现在所有常驻控件压进一行，纵向空间全部还给内容区。
 */
import { computed, h, nextTick, ref } from 'vue';
import { type DropdownOption, NBreadcrumb, NBreadcrumbItem, NButton, NDropdown, NIcon, NInput } from 'naive-ui';
import {
  CheckmarkOutline,
  ChevronDownOutline,
  ChevronForwardOutline,
  FilterOutline,
  GridOutline,
  ImageOutline,
  ListOutline,
  RefreshOutline,
  SearchOutline,
  SettingsOutline,
  TrashOutline
} from '@vicons/ionicons5';
import { $t } from '@/locales';
import type { FileViewMode } from './composables/useViewPrefs';

interface Crumb {
  id: number | null;
  name: string;
}

interface Props {
  breadcrumbs: Crumb[];
  searchKeyword: string;
  sortLabel: string;
  sortOrder: 'asc' | 'desc';
  sortOptions: DropdownOption[];
  viewMode: FileViewMode;
  showClearRecycle?: boolean;
  /** 有选中项时右侧控件整体替换为批量操作条，避免一屏出现两组操作入口 */
  selectionMode?: boolean;
  /**
   * 20261113-chenweihua：左侧栏是否已收起。收起时面包屑左侧出现展开按钮，
   * 未收起时不占位（trigger bar 已足够明显，多一个按钮反而是噪音）。
   */
  siderCollapsed?: boolean;
  /** 20261115-chenweihua：P1-10 高级筛选是否激活（入口按钮高亮） */
  filterActive?: boolean;
  /**
   * 20261202-chenweihua：当前处于显示状态的列 key 集合。
   * 「列显示」下拉项据此打勾——之前无状态反馈，点击列名会静默切换显隐并落盘，
   * 在非详细信息视图下毫无可见变化，误关列后用户无从发现与恢复。
   */
  visibleColumns?: string[];
}

const props = withDefaults(defineProps<Props>(), {
  showClearRecycle: false,
  selectionMode: false,
  siderCollapsed: false,
  filterActive: false,
  visibleColumns: () => []
});

const emit = defineEmits<{
  (e: 'navigate', index: number): void;
  (e: 'update:searchKeyword', value: string): void;
  (e: 'search'): void;
  (e: 'open-filter'): void;
  (e: 'select-sort', key: string): void;
  (e: 'toggle-sort-order'): void;
  (e: 'refresh'): void;
  (e: 'update:viewMode', mode: FileViewMode): void;
  (e: 'toggle-column', key: string): void;
  (e: 'clear-recycle'): void;
  (e: 'expand-sider'): void;
}>();

/**
 * 搜索默认折叠为一个图标按钮（与「列设置」同款幽灵按钮），
 * 点击后才展开输入框 —— 命令栏常驻控件已满，搜索框长期占 180px 属于无效占位。
 */
const searchExpanded = ref(false);
const searchInputRef = ref<InstanceType<typeof NInput> | null>(null);

async function expandSearch() {
  searchExpanded.value = true;
  // 等输入框渲染出来再聚焦，否则 ref 还是 null
  await nextTick();
  searchInputRef.value?.focus();
}

// 失焦且没有关键字时收回成按钮；有关键字则保留输入框，避免用户看不清已生效的筛选条件
function collapseSearchIfEmpty() {
  if (!props.searchKeyword) searchExpanded.value = false;
}

// 20261115-chenweihua：P1-10 输入即搜——更新关键字并触发 search（父级 handleSearch 有 300ms 防抖，不会逐字符请求）。
function onSearchInput(value: string) {
  emit('update:searchKeyword', value);
  emit('search');
}

// 清空关键字时立即重查（恢复完整列表），并收回输入框
function onSearchClear() {
  emit('update:searchKeyword', '');
  emit('search');
  searchExpanded.value = false;
}

/**
 * 20261026-陈伟华：视图下拉（第 3 项）。
 * 命令栏一行放不下 7 个独立按钮，改用「当前视图图标 + 菜单」承载 Windows 的七种视图，
 * 菜单项左侧打勾表示当前选中项，与资源管理器一致。
 */
const VIEW_MODE_OPTIONS = computed(() => [
  { mode: 'large-icons' as const, label: $t('filemanager.commandBar.viewLargeIcons'), icon: GridOutline },
  { mode: 'medium-icons' as const, label: $t('filemanager.commandBar.viewMediumIcons'), icon: GridOutline },
  { mode: 'small-icons' as const, label: $t('filemanager.commandBar.viewSmallIcons'), icon: GridOutline },
  { mode: 'list' as const, label: $t('filemanager.commandBar.viewList'), icon: ListOutline },
  { mode: 'details' as const, label: $t('filemanager.commandBar.viewDetails'), icon: ListOutline },
  { mode: 'tiles' as const, label: $t('filemanager.commandBar.viewTiles'), icon: GridOutline },
  { mode: 'content' as const, label: $t('filemanager.commandBar.viewContent'), icon: ListOutline },
  { mode: 'gallery' as const, label: $t('filemanager.commandBar.viewGallery'), icon: ImageOutline }
]);

const viewModeOptions = computed<DropdownOption[]>(() =>
  VIEW_MODE_OPTIONS.value.map(item => ({
    key: `view:${item.mode}`,
    label: item.label,
    icon:
      item.mode === props.viewMode
        ? () => h(NIcon, null, { default: () => h(CheckmarkOutline) })
        : () => h(NIcon, null, { default: () => h(item.icon) })
  }))
);

/** 触发器图标跟随当前视图，用户不展开菜单也能看出当前处于哪种视图 */
const currentViewIcon = computed(() => {
  const hit = VIEW_MODE_OPTIONS.value.find(item => item.mode === props.viewMode);
  return hit?.icon ?? ListOutline;
});

function handleViewModeSelect(key: string) {
  emit('update:viewMode', key.slice('view:'.length) as FileViewMode);
}

/**
 * 20261026-陈伟华：列显示 + 排序合并进同一个下拉（第 9 项）。
 * 原来排序占一个下拉 + 一个升降序按钮，与列设置并列，命令栏拥挤且语义分散
 * （都属「怎么展示列表」）。key 加 `column:` / `sort:` 前缀在同一 select 回调里分流。
 */
const settingsOptions = computed<DropdownOption[]>(() => [
  {
    type: 'group',
    key: 'group-columns',
    label: $t('filemanager.commandBar.displayColumns'),
    // 20261202-chenweihua：显示中的列打勾（与视图下拉同一套勾选样式），
    // 让「点列名 = 切换显隐」有即时可见的状态反馈，避免误关列后无从察觉
    children: (
      [
        { key: 'fileName', label: $t('filemanager.column.fileName') },
        { key: 'fileSize', label: $t('filemanager.column.fileSize') },
        { key: 'fileType', label: $t('filemanager.column.fileType') },
        { key: 'updateTime', label: $t('filemanager.column.updateTime') }
      ] as Array<{ key: string; label: string }>
    ).map(item => ({
      label: item.label,
      key: `column:${item.key}`,
      icon: props.visibleColumns.includes(item.key)
        ? () => h(NIcon, null, { default: () => h(CheckmarkOutline) })
        : undefined
    }))
  },
  {
    type: 'group',
    key: 'group-sort',
    label: $t('filemanager.commandBar.sortBy'),
    // 原排序项 key 是 JSON 字符串（如 '{ "field": "updateDate" }'），加前缀后原样透传给父组件
    children: props.sortOptions.map(option => ({ ...option, key: `sort:${String(option.key)}` }))
  },
  {
    label: props.sortOrder === 'asc' ? $t('filemanager.commandBar.sortAsc') : $t('filemanager.commandBar.sortDesc'),
    key: 'sort:toggle-order'
  }
]);

function handleSettingsSelect(key: string) {
  if (key === 'sort:toggle-order') {
    emit('toggle-sort-order');
    return;
  }
  if (key.startsWith('sort:')) {
    emit('select-sort', key.slice('sort:'.length));
    return;
  }
  if (key.startsWith('column:')) {
    emit('toggle-column', key.slice('column:'.length));
  }
}

defineOptions({
  name: 'FileCommandBar'
});
</script>

<template>
  <div class="file-commandbar">
    <div class="commandbar-left">
      <!--
        20261113-chenweihua：侧栏收起后的展开入口。
        trigger bar 收起后只剩分隔处一条细线，用户很容易以为左边的目录树"没了"，
        因此在面包屑第一项（全部文件）左侧补一个显式按钮；只在收起态出现，
        点一下即展开，展开后自动消失，不额外占用常驻横向空间。
      -->
      <NButton
        v-if="siderCollapsed"
        size="small"
        quaternary
        title="展开侧栏"
        aria-label="展开侧栏"
        @click="emit('expand-sider')"
      >
        <template #icon>
          <NIcon>
            <ChevronForwardOutline />
          </NIcon>
        </template>
      </NButton>
      <NBreadcrumb separator="/">
        <NBreadcrumbItem
          v-for="(item, index) in breadcrumbs"
          :key="index"
          :clickable="index < breadcrumbs.length - 1"
          @click="emit('navigate', index)"
        >
          {{ item.name }}
        </NBreadcrumbItem>
      </NBreadcrumb>
      <NButton v-if="showClearRecycle" size="small" quaternary type="error" @click="emit('clear-recycle')">
        <template #icon>
          <NIcon>
            <TrashOutline />
          </NIcon>
        </template>
        {{ $t('filemanager.commandBar.clearRecycleBin') }}
      </NButton>
    </div>

    <div class="commandbar-right">
      <slot v-if="selectionMode" name="selection" />
      <template v-else>
        <!-- 20261115-chenweihua：P1-10 高级筛选入口（激活态由 filterActive 标记） -->
        <NButton
          quaternary
          :type="filterActive ? 'primary' : 'default'"
          :title="$t('filemanager.filter.title')"
          @click="emit('open-filter')"
        >
          <template #icon>
            <NIcon>
              <FilterOutline />
            </NIcon>
          </template>
        </NButton>
        <!-- 折叠态：与「列设置」一致的幽灵图标按钮；点击展开输入框 -->
        <NButton
          v-if="!searchExpanded"
          quaternary
          :title="$t('filemanager.commandBar.searchPlaceholder')"
          @click="expandSearch"
        >
          <template #icon>
            <NIcon>
              <SearchOutline />
            </NIcon>
          </template>
        </NButton>
        <NInput
          v-else
          ref="searchInputRef"
          :value="searchKeyword"
          :placeholder="$t('filemanager.commandBar.searchPlaceholder')"
          clearable
          class="commandbar-search"
          @update:value="onSearchInput"
          @keyup.enter="emit('search')"
          @keyup.esc="searchExpanded = false"
          @clear="onSearchClear"
          @blur="collapseSearchIfEmpty"
        >
          <template #prefix>
            <NIcon>
              <SearchOutline />
            </NIcon>
          </template>
        </NInput>

        <NButton quaternary :title="$t('common.refresh')" @click="emit('refresh')">
          <template #icon>
            <NIcon>
              <RefreshOutline />
            </NIcon>
          </template>
        </NButton>

        <!-- 20261026-陈伟华：视图下拉，承载 Windows 风格的 7 种视图 + 画廊 -->
        <NDropdown trigger="click" :options="viewModeOptions" @select="handleViewModeSelect">
          <NButton quaternary :title="$t('filemanager.commandBar.views')">
            <template #icon>
              <NIcon>
                <component :is="currentViewIcon" />
              </NIcon>
            </template>
            <NIcon class="btn-caret" aria-hidden="true">
              <ChevronDownOutline />
            </NIcon>
          </NButton>
        </NDropdown>

        <!-- 20261026-陈伟华：列显示 + 排序方式 + 升降序合并为一个下拉（第 9 项） -->
        <NDropdown trigger="click" :options="settingsOptions" @select="handleSettingsSelect">
          <NButton quaternary :title="`${$t('common.columnSetting')} · ${sortLabel}`">
            <template #icon>
              <NIcon>
                <SettingsOutline />
              </NIcon>
            </template>
          </NButton>
        </NDropdown>
      </template>
    </div>
  </div>
</template>

<style scoped lang="scss">
.file-commandbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  height: 48px;
  flex-shrink: 0;
  padding: 0 16px;
  border-bottom: 1px solid var(--fm-line-1);
}

.commandbar-left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  overflow: hidden;
}

.commandbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.commandbar-search {
  width: 180px;
}

// NButton 默认插槽内容居中排列，箭头需与文案留间距；
// Naive NButton 无 suffix 插槽，故作为内联图标并加左边距。
.btn-caret {
  margin-left: 6px;
}
</style>
