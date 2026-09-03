<script setup lang="ts">
/**
 * 文档头部组件
 * 包含工具栏、上传按钮、视图切换、搜索等功能
 */
import { ref, computed, onMounted, h } from 'vue';
import {
  NSpace,
  NButton,
  NIcon,
  NInput,
  NSelect,
  NDropdown,
  NTooltip,
  useMessage,
  NBadge
} from 'naive-ui';
import type { DropdownOption } from 'naive-ui';
import { Icon } from '@iconify/vue';;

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

const message = useMessage();

// 搜索关键词
const searchKeyword = ref('');

// 排序选项
const sortOptions = [
  { label: '按名称排序', value: 'name' },
  { label: '按大小排序', value: 'size' },
  { label: '按时间排序', value: 'date' }
];

// 更多操作菜单
const moreOptions: DropdownOption[] = [
  { label: '全选', key: 'selectAll' },
  { type: 'divider', key: 'd1' },
  { label: '下载选中', key: 'downloadSelected', disabled: true },
  { label: '删除选中', key: 'deleteSelected', disabled: true }
];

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
      message.info('全选功能开发中');
      break;
    default:
      message.info(`点击了 ${key}`);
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
        <NButton
          v-if="props.showUpload"
          type="primary"
          @click="handleUpload"
        >
          <template #icon>
            <Icon icon="ion:-cloud-upload" aria-hidden="true" />
          </template>
          上传
        </NButton>

        <!-- 新建文件夹 -->
        <NButton
          v-if="props.showNewFolder"
          @click="handleNewFolder"
        >
          <template #icon>
            <Icon icon="ion:-folder-add" aria-hidden="true" />
          </template>
          新建文件夹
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
          回收站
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
          {{ props.hasUnreadShare ? '有新的分享' : '我的分享' }}
        </NTooltip>
      </NSpace>
    </div>

    <!-- 右侧操作 -->
    <div class="header-right">
      <NSpace align="center" :size="12">
        <!-- 搜索 -->
        <NInput
          v-model:value="searchKeyword"
          placeholder="搜索文件..."
          clearable
          @keydown="handleSearchKeydown"
          style="width: 180px"
        >
          <template #prefix>
            <Icon icon="ion:-search" aria-hidden="true" />
          </template>
        </NInput>
        <NButton size="small" @click="handleSearch">搜索</NButton>

        <!-- 分隔线 -->
        <NDivider vertical />

        <!-- 排序选择 -->
        <NSelect
          :value="props.sortKey"
          :options="sortOptions"
          size="small"
          style="width: 120px"
          @update:value="(val) => emit('update:sortKey', val as SortType)"
        />

        <!-- 排序方向 -->
        <NTooltip>
          <template #trigger>
            <NButton
              size="small"
              @click="handleSortChange(props.sortKey)"
            >
              <template #icon>
                <NIcon :component="renderSortIcon()" aria-hidden="true" />
              </template>
            </NButton>
          </template>
          {{ props.sortOrder === 'ascend' ? '升序' : '降序' }}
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
          刷新
        </NTooltip>

        <!-- 更多操作 -->
        <NDropdown
          :options="moreOptions"
          @select="handleMoreSelect"
        >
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
