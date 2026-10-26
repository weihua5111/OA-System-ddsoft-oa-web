<script setup lang="ts">
/**
 * 文档头部组件
 * 包含工具栏、上传按钮、视图切换、搜索等功能
 */
import { computed, h, onMounted, ref } from 'vue';
import { NBadge, NButton, NDropdown, NIcon, NInput, NSelect, NSpace, NTooltip, useMessage } from 'naive-ui';
import type { DropdownOption } from 'naive-ui';
import { Icon } from '@iconify/vue';
import { $t } from '@/locales';

const props = withDefaults(defineProps<Props>(), {
  viewType: 'box',
  sortKey: 'date',
  sortOrder: 'descend',
  showUpload: true,
  showNewFolder: true,
  showRecycleBin: true,
  showShare: false,
  hasUnreadShare: false
});

const emit = defineEmits<{
  (e: 'update:viewType', value: ViewType): void;
  (e: 'update:sortKey', value: SortType): void;
  (e: 'update:sortOrder', value: 'ascend' | 'descend'): void;
  (e: 'upload'): void;
  (e: 'newFolder'): void;
  (e: 'refresh'): void;
  (e: 'openRecycleBin'): void;
  (e: 'openShare'): void;
  (e: 'search', keyword: string): void;
  (e: 'sort', key: SortType, order: 'ascend' | 'descend'): void;
}>();

defineOptions({
  name: 'DocumentHeader'
});

type ViewType = 'box' | 'list';
type SortType = 'name' | 'size' | 'date';

interface Props {
  /** 当前视图类型 */
  viewType?: ViewType;
  /** 排序字段 */
  sortKey?: SortType;
  /** 排序方向 */
  sortOrder?: 'ascend' | 'descend';
  /** 当前目录ID */
  currentFolderId?: string | number;
  /** 是否显示上传按钮 */
  showUpload?: boolean;
  /** 是否显示新建文件夹按钮 */
  showNewFolder?: boolean;
  /** 是否显示回收站入口 */
  showRecycleBin?: boolean;
  /** 是否显示分享入口 */
  showShare?: boolean;
  /** 是否有未读分享 */
  hasUnreadShare?: boolean;
}

const message = useMessage();

// 搜索关键词
const searchKeyword = ref('');

// 排序选项
const sortOptions = computed(() => [
  { label: $t('fileLibrary.header.sortByName'), value: 'name' },
  { label: $t('fileLibrary.header.sortBySize'), value: 'size' },
  { label: $t('fileLibrary.header.sortByDate'), value: 'date' }
]);

// 更多操作菜单
const moreOptions = computed<DropdownOption[]>(() => [
  { label: $t('fileLibrary.header.selectAll'), key: 'selectAll' },
  { type: 'divider', key: 'd1' },
  { label: $t('fileLibrary.header.downloadSelected'), key: 'downloadSelected', disabled: true },
  { label: $t('fileLibrary.header.deleteSelected'), key: 'deleteSelected', disabled: true }
]);

// 切换视图
function handleViewChange(view: ViewType) {
  emit('update:viewType', view);
}

// 切换排序
function handleSortChange(key: SortType) {
  if (props.sortKey === key) {
    emit('update:sortOrder', props.sortOrder === 'ascend' ? 'descend' : 'ascend');
  } else {
    emit('update:sortKey', key);
    emit('update:sortOrder', 'ascend');
  }
  emit('sort', props.sortKey, props.sortOrder);
}

// 上传
function handleUpload() {
  emit('upload');
}

// 新建文件夹
function handleNewFolder() {
  emit('newFolder');
}

// 刷新
function handleRefresh() {
  emit('refresh');
}

// 打开回收站
function handleOpenRecycleBin() {
  emit('openRecycleBin');
}

// 打开分享
function handleOpenShare() {
  emit('openShare');
}

// 搜索
function handleSearch() {
  emit('search', searchKeyword.value);
}

// 回车搜索
function handleSearchKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter') {
    handleSearch();
  }
}

// 更多操作
function handleMoreSelect(key: string) {
  switch (key) {
    case 'selectAll':
      message.info($t('fileLibrary.header.selectAllInDevelopment'));
      break;
    default:
      message.info($t('fileLibrary.header.clicked', { key }));
  }
}

// 渲染排序图标
function renderSortIcon() {
  return props.sortOrder === 'ascend' ? SortAscending : SortDescending;
}
</script>

<template>
  <div class="document-header">
    <!-- 左侧操作 -->
    <div class="header-left">
      <NSpace align="center" :size="12">
        <!-- 上传按钮 -->
        <NButton v-if="props.showUpload" type="primary" @click="handleUpload">
          <template #icon>
            <Icon icon="ion:-cloud-upload" aria-hidden="true" />
          </template>
          {{ $t('common.upload') }}
        </NButton>

        <!-- 新建文件夹 -->
        <NButton v-if="props.showNewFolder" @click="handleNewFolder">
          <template #icon>
            <Icon icon="ion:-folder-add" aria-hidden="true" />
          </template>
          {{ $t('fileLibrary.contextMenu.newFolder') }}
        </NButton>

        <!-- 分隔线 -->
        <NDivider vertical />

        <!-- 回收站 -->
        <NTooltip v-if="props.showRecycleBin">
          <template #trigger>
            <NButton @click="handleOpenRecycleBin">
              <template #icon>
                <Icon icon="ion:-trash" aria-hidden="true" />
              </template>
            </NButton>
          </template>
          {{ $t('fileLibrary.nav.recycleBin') }}
        </NTooltip>

        <!-- 分享入口 -->
        <NTooltip v-if="props.showShare">
          <template #trigger>
            <NBadge v-model:value="props.hasUnreadShare" :dot="true" :offset="[-2, 2]">
              <NButton @click="handleOpenShare">
                <template #icon>
                  <Icon icon="ion:-share-alt" aria-hidden="true" />
                </template>
              </NButton>
            </NBadge>
          </template>
          {{ props.hasUnreadShare ? $t('fileLibrary.header.newShare') : $t('fileLibrary.nav.myShares') }}
        </NTooltip>
      </NSpace>
    </div>

    <!-- 右侧操作 -->
    <div class="header-right">
      <NSpace align="center" :size="12">
        <!-- 搜索 -->
        <NInput
          v-model:value="searchKeyword"
           :placeholder="$t('fileLibrary.header.searchPlaceholder')""
          clearable
          style="width: 180px"
          @keydown="handleSearchKeydown"
        >
          <template #prefix>
            <Icon icon="ion:-search" aria-hidden="true" />
          </template>
        </NInput>
        <NButton size="small" @click="handleSearch">{{ $t('common.search') }}</NButton>

        <!-- 分隔线 -->
        <NDivider vertical />

        <!-- 排序选择 -->
        <NSelect
          :value="props.sortKey"
          :options="sortOptions"
          size="small"
          style="width: 120px"
          @update:value="val => emit('update:sortKey', val as SortType)"
        />

        <!-- 排序方向 -->
        <NTooltip>
          <template #trigger>
            <NButton size="small" @click="handleSortChange(props.sortKey)">
              <template #icon>
                <NIcon :component="renderSortIcon()" aria-hidden="true" />
              </template>
            </NButton>
          </template>
          {{ props.sortOrder === 'ascend' ? $t('fileLibrary.header.ascend') : $t('fileLibrary.header.descend') }}
        </NTooltip>

        <!-- 分隔线 -->
        <NDivider vertical />

        <!-- 视图切换 -->
        <NSpace align="center" :size="4">
          <NButton
            size="small"
            :type="props.viewType === 'box' ? 'primary' : 'default'"
            @click="handleViewChange('box')"
          >
            <template #icon>
              <Icon icon="ion:-grid" aria-hidden="true" />
            </template>
          </NButton>
          <NButton
            size="small"
            :type="props.viewType === 'list' ? 'primary' : 'default'"
            @click="handleViewChange('list')"
          >
            <template #icon>
              <Icon icon="ion:-list" aria-hidden="true" />
            </template>
          </NButton>
        </NSpace>

        <!-- 刷新 -->
        <NTooltip>
          <template #trigger>
            <NButton size="small" @click="handleRefresh">
              <template #icon>
                <Icon icon="ion:-refresh" aria-hidden="true" />
              </template>
            </NButton>
          </template>
          {{ $t('common.refresh') }}
        </NTooltip>

        <!-- 更多操作 -->
        <NDropdown :options="moreOptions" @select="handleMoreSelect">
          <NButton size="small">
            <template #icon>
              <Icon icon="ion:-more-vertical" aria-hidden="true" />
            </template>
          </NButton>
        </NDropdown>
      </NSpace>
    </div>
  </div>
</template>

<style scoped lang="scss">
.document-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  margin-bottom: 16px;

  .header-left,
  .header-right {
    display: flex;
    align-items: center;
  }
}
</style>
