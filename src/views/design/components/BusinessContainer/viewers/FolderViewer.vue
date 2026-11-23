<script lang="ts" setup>
import { computed, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import type { FolderConfig, FolderItem } from '@/views/design/types/businessContainer';
import { resolveImStaticUrl } from '@/views/_business/im/im/utils/media-url';

// ... (之前的接口定义保持不变)
// 合并后的文件夹接口
interface MergedFolder {
  name: string;
  items: FolderItem[]; // 直接在一级文件夹下的文件
  secondaryFolders: {
    name: string;
    items: FolderItem[]; // 二级文件夹内的文件
  }[];
}

// 显示项接口
interface DisplayItem extends FolderItem {
  isSecondaryFolder?: boolean;
  items?: FolderItem[];
}

const props = defineProps<{
  config: FolderConfig;
  width?: number;
  height?: number;
}>();

const emit = defineEmits<{
  (e: 'itemClick', item: FolderItem): void;
}>();

// 状态
const activeTabIndex = ref(0);
const currentSecondaryFolder = ref<string>('');
const currentPage = ref(1);

// ... (getMergedFolderItemCount 等函数保持不变)
// 获取合并后文件夹的项数量
const getMergedFolderItemCount = (folder: MergedFolder) => {
  let count = folder.items.length;
  folder.secondaryFolders.forEach(sec => {
    count += sec.items.length;
  });
  return count;
};

// 切换 Tab
const switchTab = (index: number) => {
  activeTabIndex.value = index;
  currentSecondaryFolder.value = '';
  currentPage.value = 1;
};

// 进入二级文件夹
const enterSecondaryFolder = (folderName: string) => {
  currentSecondaryFolder.value = folderName;
  currentPage.value = 1;
};

// 返回上一级
const goBack = () => {
  currentSecondaryFolder.value = '';
  currentPage.value = 1;
};

// 20260914-chenweihua-文件点击打开已上传附件；无 URL 的旧数据无法打开
const handleItemClickInternal = (item: DisplayItem) => {
  if (item.isSecondaryFolder) {
    enterSecondaryFolder(item.name);
    return;
  }
  if (item.type === 'file') {
    const href = resolveImStaticUrl(item.url) || item.url || '';
    if (!href) {
      ElMessage.warning('该文件未上传到后台，请重新上传');
      return;
    }
    window.open(href, '_blank');
  }
  emit('itemClick', item);
};

// 分页处理
const changePage = (page: number) => {
  if (page >= 1 && page <= totalPages.value) {
    currentPage.value = page;
  }
};

// 获取文件图标路径
const getFileIconSrc = (fileName: string) => {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';

  const iconMap: Record<string, string> = {
    // Word
    doc: 'DOC.svg',
    docx: 'DOC.svg',
    // Excel
    xls: 'Excel.svg',
    xlsx: 'Excel.svg',
    csv: 'Excel.svg',
    // PPT
    ppt: 'PPT.svg',
    pptx: 'PPT.svg',
    // PDF
    pdf: 'PDF.svg',
    // Image
    jpg: '图片.svg',
    jpeg: '图片.svg',
    png: 'PNG.svg',
    gif: 'GIF.svg',
    svg: 'SVG.svg',
    bmp: '图片.svg',
    webp: '图片.svg',
    // Video
    mp4: '视频.svg',
    mov: 'MOV.svg',
    avi: '视频.svg',
    wmv: '视频.svg',
    // Audio
    mp3: '音乐.svg',
    wav: '音频.svg',
    // Archive
    zip: 'ZIP.svg',
    rar: 'RAR.svg',
    '7z': 'ZIP.svg',
    // Default
    txt: '未知.svg'
  };

  const iconName = iconMap[ext] || '未知.svg';
  return `/icons/${iconName}`;
};

// 容器样式
const containerStyle = computed(() => ({
  width: props.width ? `${props.width}px` : '100%',
  height: props.height ? `${props.height}px` : '100%'
}));

// ... (displayFolders, activeFolder, currentViewItems, pageSize, totalPages, paginatedItems, gridStyle 保持不变)
// 合并同名一级文件夹
const displayFolders = computed<MergedFolder[]>(() => {
  if (props.config.source !== 'local' || !props.config.localFolders) return [];

  const merged = new Map<
    string,
    {
      name: string;
      items: FolderItem[];
      secondaryFolders: Map<string, FolderItem[]>;
    }
  >();

  props.config.localFolders.forEach(folder => {
    if (!folder.name) return; // 跳过无名文件夹

    if (!merged.has(folder.name)) {
      merged.set(folder.name, {
        name: folder.name,
        items: [],
        secondaryFolders: new Map()
      });
    }
    const target = merged.get(folder.name)!;

    if (folder.secondaryFolderName) {
      if (!target.secondaryFolders.has(folder.secondaryFolderName)) {
        target.secondaryFolders.set(folder.secondaryFolderName, []);
      }
      target.secondaryFolders.get(folder.secondaryFolderName)!.push(...folder.items);
    } else {
      target.items.push(...folder.items);
    }
  });

  return Array.from(merged.values()).map(m => ({
    name: m.name,
    items: m.items,
    secondaryFolders: Array.from(m.secondaryFolders.entries()).map(([name, items]) => ({
      name,
      items
    }))
  }));
});

// 当前激活的一级文件夹
const activeFolder = computed(() => {
  return displayFolders.value[activeTabIndex.value] || null;
});

// 当前视图显示的所有项（未分页）
const currentViewItems = computed<DisplayItem[]>(() => {
  if (!activeFolder.value) return [];

  if (currentSecondaryFolder.value) {
    const secFolder = activeFolder.value.secondaryFolders.find(s => s.name === currentSecondaryFolder.value);
    return secFolder ? secFolder.items : [];
  }
  const items: DisplayItem[] = [];

  activeFolder.value.secondaryFolders.forEach(sec => {
    items.push({
      id: `folder_${sec.name}`,
      name: sec.name,
      type: 'folder',
      isSecondaryFolder: true,
      items: sec.items
    });
  });

  items.push(...activeFolder.value.items);

  return items;
});

// 分页计算
const pageSize = computed(() => {
  const layout = props.config.layout || {};
  const columns = Number(layout.columns) || 3;
  const rows = Number(layout.rows) || 4;
  return columns * rows;
});

const totalPages = computed(() => {
  return Math.ceil(currentViewItems.value.length / pageSize.value);
});

const paginatedItems = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value;
  const end = start + pageSize.value;
  return currentViewItems.value.slice(start, end);
});

// 网格样式
const gridStyle = computed(() => {
  const layout = props.config.layout || {};
  const columns = Number(layout.columns) || 3;
  const gap = Number(layout.gap) || 12;
  return {
    gridTemplateColumns: `repeat(${columns}, 1fr)`,
    gap: `${gap}px`
  };
});

// 监听配置变化
watch(
  () => props.config.localFolders,
  () => {
    if (activeTabIndex.value >= displayFolders.value.length) {
      activeTabIndex.value = 0;
    }
    currentSecondaryFolder.value = '';
    currentPage.value = 1;
  },
  { deep: true, immediate: true }
);
</script>

<template>
  <div class="folder-viewer" :style="containerStyle">
    <!-- 顶部栏：Tab 导航 + 面包屑 + 分页器 -->
    <div class="folder-header">
      <div v-if="displayFolders.length > 0" class="folder-tabs">
        <div
          v-for="(folder, index) in displayFolders"
          :key="folder.name"
          class="folder-tab"
          :class="{ active: activeTabIndex === index }"
          role="button"
          tabindex="0"
          @click="switchTab(index)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          {{ folder.name }}({{ getMergedFolderItemCount(folder) }})
        </div>
      </div>

      <!-- 右侧控制区：面包屑 + 分页器 -->
      <div class="header-controls">
        <!-- 面包屑（仅在二级文件夹显示） -->
        <div v-if="currentSecondaryFolder" class="folder-breadcrumb-mini">
          <span
            class="breadcrumb-item link"
            role="button"
            tabindex="0"
            @click="goBack"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            返回上一级
          </span>
          <!--
 <span class="breadcrumb-separator">/</span>
          <span class="breadcrumb-item active">{{ currentSecondaryFolder }}</span> 
-->
        </div>

        <!-- 分页器 -->
        <div v-if="totalPages > 1" class="folder-pagination-mini">
          <span
            class="page-btn"
            :class="{ disabled: currentPage === 1 }"
            title="上一页"
            role="button"
            tabindex="0"
            @click="changePage(currentPage - 1)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
              <path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z" />
            </svg>
          </span>
          <span class="page-info">{{ currentPage }} / {{ totalPages }}</span>
          <span
            class="page-btn"
            :class="{ disabled: currentPage === totalPages }"
            title="下一页"
            role="button"
            tabindex="0"
            @click="changePage(currentPage + 1)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
              <path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z" />
            </svg>
          </span>
        </div>
      </div>
    </div>

    <!-- Tab 内容 -->
    <div v-if="activeFolder" class="folder-content">
      <!-- 网格内容 -->
      <div class="folder-grid" :style="gridStyle">
        <div
          v-for="item in paginatedItems"
          :key="item.id || item.name"
          class="folder-item"
          role="button"
          tabindex="0"
          @click="handleItemClickInternal(item)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <!-- 图标 -->
          <div class="item-icon">
            <template v-if="item.type === 'folder'">
              <!-- 文件夹图标保持原样，或者也换成 SVG -->
              <svg viewBox="0 0 24 24" fill="#f5a623" class="icon-svg">
                <path d="M10 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z" />
              </svg>
            </template>
            <template v-else>
              <!-- 动态文件图标 -->
              <img :src="getFileIconSrc(item.name)" class="icon-img" alt="icon" />
            </template>
          </div>
          <!-- 名称 -->
          <div class="item-name" :title="item.name">
            {{ item.name }}
            <span v-if="item.isSecondaryFolder && item.items && item.items.length > 0" class="item-count">
              ({{ item.items.length }})
            </span>
          </div>
        </div>
      </div>
    </div>

    <!-- 空状态 -->
    <div v-else class="folder-empty">暂无文件夹数据</div>
  </div>
</template>

<style lang="scss" scoped>
.folder-viewer {
  display: flex;
  flex-direction: column;
  background: rgb(var(--container-bg-color, 255 255 255));
  overflow: hidden;
}

.folder-header {
  display: flex;
  align-items: stretch;
  justify-content: space-between;
  background: rgb(var(--container-bg-color, 255 255 255));
  padding: 0 12px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  flex-shrink: 0;
  min-height: 44px;
}

.folder-tabs {
  display: flex;
  flex-wrap: wrap;
}

.folder-tab {
  padding: 0 16px;
  font-size: 14px;
  color: var(--text-2, rgb(102, 102, 102));
  cursor: pointer;
  position: relative;
  transition: all 0.2s;
  white-space: nowrap;
  display: flex;
  align-items: center;

  &:hover {
    color: #409eff;
  }

  &.active {
    color: #409eff;
    font-weight: 500;

    &::after {
      content: '';
      position: absolute;
      bottom: -1px;
      left: 16px;
      right: 16px;
      height: 2px;
      background-color: #409eff;
      z-index: 1;
    }
  }
}

.header-controls {
  display: flex;
  align-items: center;
  margin-left: auto;
  gap: 12px;
  align-self: center;
}

.folder-breadcrumb-mini {
  display: flex;
  align-items: center;
  font-size: 13px;
  color: var(--text-2, rgb(102, 102, 102));

  .breadcrumb-item {
    &.link {
      color: #409eff;
      cursor: pointer;
      &:hover {
        text-decoration: underline;
      }
    }
  }
}

.folder-pagination-mini {
  display: flex;
  align-items: center;
  gap: 8px;

  .page-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 24px;
    height: 24px;
    border-radius: 4px;
    cursor: pointer;
    color: var(--text-2, rgb(102, 102, 102));
    transition: all 0.2s;
    background: var(--fill-2, rgb(247, 248, 250));

    &:hover:not(.disabled) {
      background: #ecf5ff;
      color: #409eff;
    }

    &.disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }
  }

  .page-info {
    font-size: 12px;
    color: var(--text-3, rgb(136, 136, 136));
    min-width: 32px;
    text-align: center;
  }
}

.folder-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 12px;
}

.folder-grid {
  display: grid;
  align-content: start;
  flex: 1;
  overflow: auto;
}

.folder-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 12px 8px;
  cursor: pointer;
  transition: background 0.2s;
  height: max-content;
  position: relative;

  &:hover {
    background: var(--fill-2, rgb(247, 248, 250));
  }
}

.item-icon {
  width: 48px;
  height: 48px;
  margin-bottom: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.icon-svg {
  width: 100%;
  height: 100%;
}

.icon-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.item-name {
  font-size: 14px;
  color: var(--text-1, rgb(26, 26, 26));
  text-align: center;
  word-break: break-all;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  max-width: 100%;
  line-height: 1.4;
}

.item-count {
  color: var(--text-3, rgb(136, 136, 136));
}

.folder-empty {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-3, rgb(136, 136, 136));
  font-size: 14px;
}
</style>
