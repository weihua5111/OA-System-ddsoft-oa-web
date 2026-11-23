<script setup lang="ts">
/**
 * 轮播图列表组件 - 左侧列表布局
 * 左侧显示轮播图列表，右侧显示预览和配置
 */
import { computed, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NImage, NScrollbar, NSpace, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { $t } from '@/locales';
import type { HomeCarousel } from '@/types/api/carousel';

const props = defineProps<{
  loading: boolean;
  data: HomeCarousel[];
  selectedId: number | null;
}>();

const emit = defineEmits<{
  (e: 'select', row: HomeCarousel): void;
  (e: 'edit', row: HomeCarousel): void;
  (e: 'delete', row: HomeCarousel): void;
  (e: 'toggle-status', row: HomeCarousel): void;
  (e: 'add'): void;
}>();

const columns = computed<DataTableColumns<HomeCarousel>>(() => [
  {
    title: $t('common.index'),
    key: 'index',
    width: 50,
    render: (_, index) => index + 1
  },
  {
    title: $t('portal.carousel.titleLabel'),
    key: 'title',
    ellipsis: { tooltip: true },
    render: row => row.title || $t('portal.carousel.noTitle')
  },
  {
    title: $t('portal.carousel.statusLabel'),
    key: 'status',
    width: 70,
    render: row => {
      return h(
        NTag,
        {
          type: row.status === 1 ? 'success' : 'default',
          size: 'small'
        },
        { default: () => (row.status === 1 ? $t('dict.sys_show_hide.show') : $t('dict.sys_show_hide.hide')) }
      );
    }
  },
  {
    title: $t('common.operate'),
    key: 'actions',
    width: 120,
    render: row => {
      return h(
        NSpace,
        { size: 'small' },
        {
          default: () => [
            h(
              NButton,
              {
                size: 'tiny',
                type: 'primary',
                onClick: () => emit('edit', row)
              },
              { default: () => $t('common.edit') }
            ),
            h(
              NButton,
              {
                size: 'tiny',
                type: 'error',
                onClick: () => emit('delete', row)
              },
              { default: () => $t('common.delete') }
            )
          ]
        }
      );
    }
  }
]);

function handleRowClick(row: HomeCarousel) {
  emit('select', row);
}

function getImageUrl(url: string) {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  if (url.startsWith('/api/')) return url;
  return `/api${url.startsWith('/') ? url : `/${url}`}`;
}

const selectedRow = computed(() => {
  return props.data.find(item => item.id === props.selectedId);
});
</script>

<template>
  <div class="carousel-list-layout">
    <!-- 左侧列表 -->
    <div class="list-sidebar">
      <div class="sidebar-header">
        <span class="sidebar-title">{{ $t('portal.carousel.listTitle', { count: data.length }) }}</span>
        <NButton type="primary" size="small" @click="emit('add')">{{ $t('portal.common.createNew') }}</NButton>
      </div>

      <NScrollbar class="sidebar-scroll">
        <div v-if="data.length > 0" class="carousel-items">
          <div
            v-for="item in data"
            :key="item.id"
            class="carousel-item"
            :class="{ active: item.id === selectedId }"
            role="button"
            tabindex="0"
            @click="handleRowClick(item)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="item-image">
              <NImage
                v-if="item.imageUrl"
                :src="getImageUrl(item.imageUrl)"
                width="60"
                height="40"
                object-fit="cover"
                style="border-radius: 4px"
              />
              <div v-else class="empty-thumb">
                <span>{{ $t('portal.carousel.none') }}</span>
              </div>
            </div>
            <div class="item-info">
              <div class="item-title">{{ item.title || $t('portal.carousel.noTitle') }}</div>
              <div class="item-meta">
                <NTag :type="item.status === 1 ? 'success' : 'default'" size="tiny">
                  {{ item.status === 1 ? $t('dict.sys_show_hide.show') : $t('dict.sys_show_hide.hide') }}
                </NTag>
              </div>
            </div>
          </div>
        </div>
        <div v-else class="empty-list">
          <NEmpty :description="$t('portal.carousel.emptyList')" size="small">
            <template #extra>
              <NButton size="small" type="primary" @click="emit('add')">{{ $t('portal.common.createNew') }}</NButton>
            </template>
          </NEmpty>
        </div>
      </NScrollbar>
    </div>

    <!-- 右侧内容 -->
    <div class="list-content">
      <div v-if="selectedRow" class="content-wrapper">
        <!-- 预览区域 -->
        <div class="preview-section">
          <div class="section-header">
            <span>{{ $t('portal.carousel.previewEffect') }}</span>
            <NSpace>
              <NButton size="small" type="primary" @click="emit('edit', selectedRow)">
                {{ $t('portal.carousel.editConfig') }}
              </NButton>
              <NButton
                size="small"
                :type="selectedRow.status === 1 ? 'warning' : 'success'"
                @click="emit('toggle-status', selectedRow)"
              >
                {{ selectedRow.status === 1 ? $t('portal.carousel.disable') : $t('portal.carousel.enable') }}
              </NButton>
            </NSpace>
          </div>
          <div class="preview-area">
            <slot name="preview" :row="selectedRow" />
          </div>
        </div>

        <!-- 信息区域 -->
        <div class="info-section">
          <div class="info-item">
            <label>{{ $t('portal.carousel.nameLabel') }}</label>
            <span>{{ selectedRow.title || $t('portal.carousel.noTitle') }}</span>
          </div>
          <div class="info-item">
            <label>{{ $t('portal.carousel.linkLabelWithColon') }}</label>
            <span>{{ selectedRow.linkUrl || '-' }}</span>
          </div>
          <div class="info-item">
            <label>{{ $t('portal.carousel.linkModeLabelWithColon') }}</label>
            <span>
              {{
                selectedRow.target === '_blank'
                  ? $t('portal.carousel.openModeNew')
                  : $t('portal.carousel.openModeCurrent')
              }}
            </span>
          </div>
          <div class="info-item">
            <label>{{ $t('portal.carousel.sortLabelWithColon') }}</label>
            <span>{{ selectedRow.sortOrder ?? 0 }}</span>
          </div>
          <div class="info-item">
            <label>{{ $t('portal.carousel.statusLabelWithColon') }}</label>
            <NTag :type="selectedRow.status === 1 ? 'success' : 'default'" size="small">
              {{ selectedRow.status === 1 ? $t('dict.sys_show_hide.show') : $t('dict.sys_show_hide.hide') }}
            </NTag>
          </div>
          <div class="info-item">
            <label>{{ $t('portal.carousel.createTimeLabel') }}</label>
            <span>{{ selectedRow.createTime || '-' }}</span>
          </div>
        </div>
      </div>

      <div v-else class="empty-content">
        <NEmpty :description="$t('portal.carousel.emptySelectHint')" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.carousel-list-layout {
  display: flex;
  height: 100%;
  gap: 16px;
}

.list-sidebar {
  width: 280px;
  flex-shrink: 0;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.sidebar-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid var(--line-color);
}

.sidebar-title {
  font-weight: 600;
  font-size: 14px;
  color: var(--text-1);
}

.sidebar-scroll {
  flex: 1;
  padding: 8px;
}

.carousel-items {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.carousel-item {
  display: flex;
  gap: 12px;
  padding: 10px;
  border-radius: 6px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  border: 1px solid transparent;
}

.carousel-item:hover {
  background: var(--surface-bg-color);
}

.carousel-item.active {
  background: #ecf5ff;
  border-color: #409eff;
}

.item-image {
  flex-shrink: 0;
}

.empty-thumb {
  width: 60px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--surface-bg-color);
  border-radius: 4px;
  color: var(--text-4);
  font-size: 12px;
}

.item-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 4px;
}

.item-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.item-meta {
  font-size: 12px;
  color: var(--text-3);
}

.empty-list {
  padding: 40px 20px;
}

.list-content {
  flex: 1;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.content-wrapper {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.preview-section {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid var(--line-color);
  font-weight: 600;
  font-size: 14px;
  color: var(--text-1);
}

.preview-area {
  flex: 1;
  padding: 16px;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--hover-bg-color);
}

.info-section {
  padding: 16px;
  border-top: 1px solid var(--line-color);
  background: var(--hover-bg-color);
}

.info-item {
  display: flex;
  margin-bottom: 8px;
  font-size: 14px;
}

.info-item:last-child {
  margin-bottom: 0;
}

.info-item label {
  width: 100px;
  color: var(--text-3);
  flex-shrink: 0;
}

.info-item span {
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.empty-content {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
