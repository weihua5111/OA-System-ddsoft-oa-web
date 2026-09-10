<script setup lang="ts">
/**
 * 命令栏：面包屑地址栏 + 搜索 + 视图切换 + 主操作，固定 48px 单行。
 *
 * 这是本次重构的关键收敛点——原实现把工具栏、面包屑、上传面板拆成三行，
 * 首屏只剩 6~8 行列表。现在所有常驻控件压进一行，纵向空间全部还给内容区。
 */
import {
  type DropdownOption,
  NBreadcrumb,
  NBreadcrumbItem,
  NButton,
  NButtonGroup,
  NDropdown,
  NIcon,
  NInput
} from 'naive-ui';
import {
  AddOutline,
  ArrowDownOutline,
  ArrowUpOutline,
  ChevronDownOutline,
  CloudUploadOutline,
  GridOutline,
  ImageOutline,
  ListOutline,
  RefreshOutline,
  ScanOutline,
  SearchOutline,
  SettingsOutline,
  SwapVerticalOutline,
  TrashOutline
} from '@vicons/ionicons5';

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
  viewMode: 'list' | 'grid' | 'gallery';
  showClearRecycle?: boolean;
  /** 有选中项时右侧控件整体替换为批量操作条，避免一屏出现两组操作入口 */
  selectionMode?: boolean;
  /** 是否为管理员，控制扫描按钮显示 */
  isAdmin?: boolean;
}

withDefaults(defineProps<Props>(), {
  showClearRecycle: false,
  selectionMode: false
});

const emit = defineEmits<{
  (e: 'navigate', index: number): void;
  (e: 'update:searchKeyword', value: string): void;
  (e: 'search'): void;
  (e: 'select-sort', key: string): void;
  (e: 'toggle-sort-order'): void;
  (e: 'refresh'): void;
  (e: 'update:viewMode', mode: 'list' | 'grid' | 'gallery'): void;
  (e: 'toggle-column', key: string): void;
  (e: 'create', key: string): void;
  (e: 'upload', key: string): void;
  (e: 'clear-recycle'): void;
  (e: 'scan-files'): void;
}>();

defineOptions({
  name: 'FileCommandBar'
});
</script>

<template>
  <div class="file-commandbar">
    <div class="commandbar-left">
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
        清空回收站
      </NButton>
    </div>

    <div class="commandbar-right">
      <slot v-if="selectionMode" name="selection" />
      <template v-else>
        <NInput
          :value="searchKeyword"
          placeholder="搜索文件"
          clearable
          class="commandbar-search"
          @update:value="emit('update:searchKeyword', $event)"
          @keyup.enter="emit('search')"
        >
          <template #prefix>
            <NIcon>
              <SearchOutline />
            </NIcon>
          </template>
        </NInput>

        <NDropdown trigger="click" :options="sortOptions" @select="emit('select-sort', $event)">
          <NButton quaternary :title="sortLabel">
            <template #icon>
              <NIcon>
                <SwapVerticalOutline />
              </NIcon>
            </template>
          </NButton>
        </NDropdown>
        <NButton quaternary :title="sortOrder === 'asc' ? '当前升序' : '当前降序'" @click="emit('toggle-sort-order')">
          <template #icon>
            <NIcon>
              <ArrowUpOutline v-if="sortOrder === 'asc'" />
              <ArrowDownOutline v-else />
            </NIcon>
          </template>
        </NButton>
        <NButton quaternary title="刷新" @click="emit('refresh')">
          <template #icon>
            <NIcon>
              <RefreshOutline />
            </NIcon>
          </template>
        </NButton>

        <NButtonGroup size="small">
          <NButton
            :type="viewMode === 'list' ? 'primary' : 'default'"
            title="列表视图"
            @click="emit('update:viewMode', 'list')"
          >
            <template #icon>
              <NIcon>
                <ListOutline />
              </NIcon>
            </template>
          </NButton>
          <NButton
            :type="viewMode === 'grid' ? 'primary' : 'default'"
            title="网格视图"
            @click="emit('update:viewMode', 'grid')"
          >
            <template #icon>
              <NIcon>
                <GridOutline />
              </NIcon>
            </template>
          </NButton>
          <NButton
            :type="viewMode === 'gallery' ? 'primary' : 'default'"
            title="画廊视图"
            @click="emit('update:viewMode', 'gallery')"
          >
            <template #icon>
              <NIcon>
                <ImageOutline />
              </NIcon>
            </template>
          </NButton>
        </NButtonGroup>

        <NDropdown
          trigger="click"
          :options="[
            { label: '文件名', key: 'fileName' },
            { label: '大小', key: 'fileSize' },
            { label: '类型', key: 'fileType' },
            { label: '修改时间', key: 'updateTime' }
          ]"
          @select="emit('toggle-column', $event)"
        >
          <NButton quaternary title="列设置">
            <template #icon>
              <NIcon>
                <SettingsOutline />
              </NIcon>
            </template>
          </NButton>
        </NDropdown>

        <NDropdown
          trigger="click"
          :options="[
            { label: '新建文件夹', key: 'folder' },
            { label: 'Word 文档', key: 'docx' },
            { label: 'Excel 表格', key: 'xlsx' },
            { label: 'PPT 演示', key: 'pptx' }
          ]"
          @select="emit('create', $event)"
        >
          <NButton>
            <template #icon>
              <NIcon>
                <AddOutline />
              </NIcon>
            </template>
            新建
            <NIcon class="btn-caret" aria-hidden="true">
              <ChevronDownOutline />
            </NIcon>
          </NButton>
        </NDropdown>

        <NDropdown
          trigger="click"
          :options="[
            { label: '上传文件', key: 'file' },
            { label: '上传文件夹', key: 'folder' }
          ]"
          @select="emit('upload', $event)"
        >
          <NButton type="primary">
            <template #icon>
              <NIcon>
                <CloudUploadOutline />
              </NIcon>
            </template>
            上传
            <NIcon class="btn-caret" aria-hidden="true">
              <ChevronDownOutline />
            </NIcon>
          </NButton>
        </NDropdown>

        <NButton v-if="isAdmin" type="warning" @click="emit('scan-files')">
          <template #icon>
            <NIcon>
              <ScanOutline />
            </NIcon>
          </template>
          扫描物理文件
        </NButton>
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
  border-bottom: 1px solid var(--n-border-color, rgb(239 239 245));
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
