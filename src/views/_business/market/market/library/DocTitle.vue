<template>
  <div class="doc-title">
    <!-- 文档分类导航（浮动卡片，对应旧 docTitle.vue） -->
    <div class="doc-category-card">
      <div class="category-list">
        <div
          class="category-group"
          v-for="(col, idx) in columns"
          :key="col.id"
        >
          <div class="category-header" @click="goToColumn(col.id)" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
            <span class="category-icon">📄</span>
            <span class="category-name">{{ col.name }}</span>
          </div>
          <div class="category-tags">
            <span
              class="tag-item"
              v-for="(cls, ci) in col.children.slice(0, visibleCount)"
              :key="cls.id"
              @click.stop="goToClass(col.id, cls.id)"
             role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
              {{ cls.name }}
            </span>
            <span
              v-if="col.children.length > visibleCount"
              class="tag-item tag-more"
              @click.stop="visibleCount = 999"
            >
              +{{ col.children.length - visibleCount }}
            </span>
          </div>
          <div class="category-divider" v-if="idx < columns.length - 1"></div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import {
  fetchLibraryColumns,
  fetchLibraryClasses,
  type LibraryColumn,
  type LibraryClassItem
} from '@/service/api/market';

interface ColumnWithChildren extends LibraryColumn {
  children: LibraryClassItem[];
}

const router = useRouter();
const columns = ref<ColumnWithChildren[]>([]);
const visibleCount = ref(5);

const loadColumns = async () => {
  try {
    const cols = await fetchLibraryColumns(7);
    const result: ColumnWithChildren[] = [];
    for (const col of cols) {
      const classes = await fetchLibraryClasses(7, col.id);
      result.push({ ...col, children: classes });
    }
    columns.value = result;
  } catch (e) {
    console.error('loadColumns error', e);
  }
};

const goToColumn = (columnId: string) => {
  router.push(`/market/library/list?columnId=${columnId}`);
};

const goToClass = (columnId: string, classId: string) => {
  router.push(`/market/library/list?columnId=${columnId}&classId=${classId}`);
};

onMounted(() => {
  loadColumns();
});
</script>

<style scoped>
.doc-title {
  position: relative;
  margin-bottom: 20px;
}

.doc-category-card {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 24px 24px 16px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.06);
}

.category-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0;
}

.category-group {
  width: 20%;
  min-width: 180px;
  padding: 0 12px;
  box-sizing: border-box;
}

.category-header {
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
  margin-bottom: 14px;
}

.category-header:hover .category-name {
  color: #667eea;
}

.category-icon {
  font-size: 18px;
}

.category-name {
  font-size: 16px;
  font-weight: 500;
  color: #222;
  transition: color 0.2s;
}

.category-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 16px;
}

.tag-item {
  font-size: 13px;
  color: #666;
  cursor: pointer;
  padding: 3px 10px;
  border-radius: 12px;
  background: var(--hover-bg-color);
  transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;
}

.tag-item:hover {
  background: #e8e8ff;
  color: #667eea;
}

.tag-more {
  background: transparent;
  color: #667eea;
  font-size: 12px;
}

.category-divider {
  display: none;
}
</style>
