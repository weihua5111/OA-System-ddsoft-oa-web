<script setup lang="ts">
import { ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NEmpty, NIcon } from 'naive-ui';
import {
  type LibraryClassItem,
  type LibraryColumn,
  type LibraryFileItem,
  fetchLibraryClasses,
  fetchLibraryColumns,
  fetchLibraryFileList,
  fetchLibraryRanking
} from '@/service/api/market';
import FileTypeIcon from './FileTypeIcon.vue';

const props = defineProps<{
  columnId?: string;
}>();

const router = useRouter();

const sectionTitle = ref('精选文档');
const tabList = ref<LibraryClassItem[]>([]);
const activeTabId = ref('');
const docList = ref<LibraryFileItem[]>([]);
const rankList = ref<LibraryFileItem[]>([]);

const API_BASE = '/api';

const buildImgUrl = (path: string) => {
  if (!path) return '';
  return path.startsWith('http') ? path : `${API_BASE}${path}`;
};

const loadTabs = async (columnId: string) => {
  try {
    const columns = await fetchLibraryColumns(7, 2);
    if (columns.length > 0) {
      const col = columnId ? columns.find(c => c.id === columnId) : columns[0];
      if (col) {
        sectionTitle.value = col.name;
        const classes = await fetchLibraryClasses(7, col.id);
        tabList.value = classes;
        if (classes.length > 0) {
          activeTabId.value = classes[0].id;
          await loadDocs(classes[0].id);
        }
      }
    }
  } catch (e) {
    console.error('loadTabs error', e);
  }
};

const loadDocs = async (classId: string) => {
  try {
    const res = await fetchLibraryFileList({ mold: classId, pageSize: 3 });
    docList.value = res.fileDatas || [];
    const rankRes = await fetchLibraryRanking('hot');
    rankList.value = rankRes.slice(0, 5);
  } catch (e) {
    console.error('loadDocs error', e);
  }
};

const handleTabClick = async (tab: LibraryClassItem) => {
  activeTabId.value = tab.id;
  await loadDocs(tab.id);
};

const goToDetail = (id: string | number) => {
  router.push(`/market/library/detail/${id}`);
};

watch(
  () => props.columnId,
  val => {
    if (val) loadTabs(val);
  },
  { immediate: true }
);
</script>

<template>
  <div class="switch-title">
    <!-- 精选文档 + Tab切换 + 阅读量排行 -->
    <div class="section-card">
      <!-- 标题区 -->
      <div class="section-header">
        <div class="section-title">
          <span class="icon">📖</span>
          <span>{{ sectionTitle || '精选文档' }}</span>
        </div>
        <div class="tab-nav">
          <span
            v-for="tab in tabList"
            :key="tab.id"
            class="tab-btn"
            :class="[{ active: activeTabId === tab.id }]"
            role="button"
            tabindex="0"
            @click="handleTabClick(tab)"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            {{ tab.name }}
          </span>
        </div>
      </div>

      <!-- 内容区：左侧文档列表 + 右侧排行 -->
      <div class="section-body">
        <!-- 左侧文档展示 -->
        <div class="content-left">
          <div v-if="docList.length" class="doc-list">
            <div
              v-for="(item, i) in docList"
              :key="item.id"
              class="doc-item"
              role="button"
              tabindex="0"
              @click="goToDetail(item.id)"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <div class="doc-cover">
                <img
                  v-if="item.cover || item.thumbnailPath"
                  :src="buildImgUrl(item.cover || item.thumbnailPath)"
                  :alt="item.title || item.fileName"
                />
                <div v-else class="doc-placeholder">
                  <NIcon size="24" aria-hidden="true"><DocumentIcon /></NIcon>
                </div>
              </div>
              <div class="doc-meg">
                <span class="doc-title">{{ item.title || item.fileName }}</span>
              </div>
            </div>
          </div>
          <div v-else class="empty-state">
            <NEmpty description="暂无文档内容" />
          </div>
        </div>

        <!-- 右侧阅读量排行 -->
        <div class="content-right">
          <div class="rank-title">热门文档阅读排行</div>
          <div
            v-for="(item, i) in rankList"
            :key="item.id"
            class="rank-item"
            role="button"
            tabindex="0"
            @click="goToDetail(item.id)"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            <div class="rank-num" :class="`rank-${i + 1}`">{{ i + 1 }}</div>
            <div class="rank-icon">
              <FileTypeIcon :type="item.fileShowNames || item.fileType" />
            </div>
            <div class="rank-name">{{ item.title || item.fileName }}</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.switch-title {
  margin-bottom: 20px;
}

.section-card {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 24px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.06);
}

.section-header {
  display: flex;
  align-items: center;
  gap: 24px;
  margin-bottom: 20px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 18px;
  font-weight: 600;
  color: #333;
  flex-shrink: 0;
}

.section-title .icon {
  font-size: 22px;
}

.tab-nav {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}

.tab-btn {
  padding: 6px 16px;
  background: var(--hover-bg-color);
  border-radius: 20px;
  font-size: 14px;
  color: #222;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.tab-btn.active {
  background: #667eea;
  color: #fff;
}

.tab-btn:hover:not(.active) {
  background: #e8e8ff;
  color: #667eea;
}

.section-body {
  display: flex;
  gap: 32px;
}

.content-left {
  flex: 1;
  min-width: 0;
}

.doc-list {
  display: flex;
  gap: 24px;
}

.doc-item {
  cursor: pointer;
  flex: 1;
  max-width: 200px;
}

.doc-cover {
  width: 100%;
  height: 120px;
  border-radius: 8px;
  overflow: hidden;
  background: #e6e6e6;
  display: flex;
  align-items: center;
  justify-content: center;
}

.doc-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.doc-placeholder {
  color: #999;
}

.doc-meg {
  margin-top: 10px;
}

.doc-title {
  font-size: 14px;
  color: #666;
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.content-right {
  width: 260px;
  flex-shrink: 0;
  border-left: 1px solid #f0f0f0;
  padding-left: 24px;
}

.rank-title {
  font-size: 16px;
  font-weight: 500;
  color: #333;
  margin-bottom: 16px;
}

.rank-item {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
  cursor: pointer;
}

.rank-item:hover .rank-name {
  color: #667eea;
}

.rank-num {
  width: 20px;
  height: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 600;
  border-radius: 4px;
  flex-shrink: 0;
}

.rank-num.rank-1 {
  background: #ffd700;
  color: #fff;
}
.rank-num.rank-2 {
  background: #c0c0c0;
  color: #fff;
}
.rank-num.rank-3 {
  background: #cd7f32;
  color: #fff;
}
.rank-num.rank-4,
.rank-num.rank-5 {
  background: #eee;
  color: #666;
}

.rank-icon {
  flex-shrink: 0;
  width: 16px;
  height: 18px;
}

.rank-name {
  font-size: 13px;
  color: #444;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
  transition: color 0.2s;
}

.empty-state {
  padding: 40px 0;
}
</style>
