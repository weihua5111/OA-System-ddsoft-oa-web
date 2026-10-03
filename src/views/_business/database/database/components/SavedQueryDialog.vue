<script setup lang="ts">
/**
 * 已保存的查询（Navicat 风格"保存的查询"）
 * 收藏/管理常用 SQL
 */
import { computed, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NEmpty,
  NInput,
  NModal,
  NPopconfirm,
  NSpace,
  NSpin,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  fetchDeleteSavedQuery,
  fetchSaveSavedQuery,
  fetchSavedQueryList,
  fetchUpdateSavedQuery
} from '@/service/api/database';
import type { SavedQuery } from '@/service/api/database';

interface Props {
  visible: boolean;
}

const props = defineProps<Props>();
const emit = defineEmits<{
  (e: 'update:visible', v: boolean): void;
  (e: 'use', payload: { sql: string; name: string }): void;
}>();

const message = useMessage();
const queryList = ref<SavedQuery[]>([]);
const loading = ref(false);
const searchKeyword = ref('');
const selectedFolder = ref<string | null>(null);

const folders = computed(() => {
  const set = new Set<string>();
  queryList.value.forEach(q => q.folder && set.add(q.folder));
  return Array.from(set);
});

const filteredList = computed(() => {
  let list = queryList.value;
  if (selectedFolder.value) {
    list = list.filter(q => q.folder === selectedFolder.value);
  }
  if (searchKeyword.value) {
    const kw = searchKeyword.value.toLowerCase();
    list = list.filter(q => (q.name || '').toLowerCase().includes(kw) || (q.sql || '').toLowerCase().includes(kw));
  }
  return list;
});

const queryColumns: DataTableColumns<SavedQuery> = [
  { title: '名称', key: 'name', width: 200, ellipsis: { tooltip: true } },
  { title: '分组', key: 'folder', width: 100 },
  {
    title: '标签',
    key: 'tags',
    width: 150,
    render: r =>
      h(
        NSpace,
        { size: 4 },
        {
          default: () =>
            (r.tags || []).map((t: string) => h(NTag, { size: 'small', type: 'info', bordered: false }, () => t))
        }
      )
  },
  { title: '创建时间', key: 'createTime', width: 160 }
];

async function loadList() {
  loading.value = true;
  try {
    const list = await fetchSavedQueryList();
    queryList.value = list || [];
  } catch {
    queryList.value = [];
  } finally {
    loading.value = false;
  }
}

function useQuery(q: SavedQuery) {
  emit('use', { sql: q.sql || '', name: q.name || '' });
  emit('update:visible', false);
}

async function handleDelete(q: SavedQuery) {
  if (!q.id) return;
  try {
    await fetchDeleteSavedQuery(q.id);
    message.success('已删除');
    loadList();
  } catch {
    message.error('删除失败');
  }
}

function handleEdit(q: SavedQuery) {
  const newName = window.prompt('修改名称', q.name);
  if (newName && newName !== q.name) {
    fetchUpdateSavedQuery(q.id!, { name: newName }).then(() => {
      message.success('已修改');
      loadList();
    });
  }
}

onMounted(() => {
  if (props.visible) loadList();
});
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="已保存的查询"
    style="width: 1000px; max-width: 95vw"
    @update:show="(v: boolean) => emit('update:visible', v)"
  >
    <div class="saved-query-layout">
      <!-- 左侧文件夹 -->
      <div class="folder-panel">
        <div class="folder-title">
          <NIcon aria-hidden="true"><i class="i-material-symbols-folder" /></NIcon>
          <span>分组</span>
        </div>
        <div
          class="folder-item"
          :class="{ active: !selectedFolder }"
          role="button"
          tabindex="0"
          @click="selectedFolder = null"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <NIcon aria-hidden="true"><i class="i-material-symbols-list" /></NIcon>
          <span>全部</span>
          <NTag :bordered="false" size="small">{{ queryList.length }}</NTag>
        </div>
        <div
          v-for="f in folders"
          :key="f"
          class="folder-item"
          :class="{ active: selectedFolder === f }"
          role="button"
          tabindex="0"
          @click="selectedFolder = f"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <NIcon aria-hidden="true"><i class="i-material-symbols-folder" /></NIcon>
          <span>{{ f }}</span>
        </div>
        <div v-if="!folders.length" class="empty-hint">暂无分组</div>
      </div>

      <!-- 右侧查询列表 -->
      <div class="query-panel">
        <NSpace align="center" style="margin-bottom: 8px">
          <NInput v-model:value="searchKeyword" placeholder="搜索查询..." clearable style="width: 240px" />
          <NButton @click="loadList">
            <template #icon>
              <NIcon aria-hidden="true"><i class="i-material-symbols-refresh" /></NIcon>
            </template>
            刷新
          </NButton>
          <span class="text-12px text-gray-500">提示：双击使用、点击编辑/删除</span>
        </NSpace>

        <NSpin :show="loading">
          <NDataTable
            :columns="queryColumns"
            :data="filteredList"
            :bordered="true"
            size="small"
            :max-height="500"
            :row-props="
              (row: any) => ({
                onDblclick: () => useQuery(row),
                style: 'cursor: pointer;'
              })
            "
          />
          <NEmpty v-if="!loading && !filteredList.length" description="暂无保存的查询" />
        </NSpin>

        <NDivider />

        <div class="actions">
          <NPopconfirm :disabled="!filteredList.length" @positive-click="(q: any) => handleDelete(q)">
            <template #trigger>
              <NButton type="error" size="small" :disabled="!filteredList.length">
                <template #icon>
                  <NIcon aria-hidden="true"><i class="i-material-symbols-delete" /></NIcon>
                </template>
                删除所选
              </NButton>
            </template>
            <span>确定删除？</span>
          </NPopconfirm>
          <span class="text-12px text-gray-500">提示：在 SQL 编辑器中点击"收藏"按钮可将当前 SQL 保存到此处</span>
        </div>
      </div>
    </div>
  </NModal>
</template>

<style scoped>
.saved-query-layout {
  display: flex;
  gap: 12px;
  min-height: 400px;
}

.folder-panel {
  width: 180px;
  flex-shrink: 0;
  border-right: 1px solid var(--border-color);
  padding-right: 8px;
}

.folder-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 500;
  margin-bottom: 8px;
  color: var(--text-color-2);
}

.folder-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 13px;
  margin-bottom: 2px;
}

.folder-item:hover {
  background: var(--hover-color);
}

.folder-item.active {
  background: var(--primary-color-hover);
  color: var(--primary-color);
}

.folder-item .n-tag {
  margin-left: auto;
}

.query-panel {
  flex: 1;
  min-width: 0;
}

.empty-hint {
  color: var(--text-color-3);
  font-size: 12px;
  text-align: center;
  padding: 12px 0;
}

.actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.text-12px {
  font-size: 12px;
}
.text-gray-500 {
  color: #6b7280;
}
</style>
