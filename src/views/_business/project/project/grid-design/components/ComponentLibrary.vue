<script setup lang="ts">
/**
 * 组件库面板组件
 * GridDesign 模块
 *
 * 功能说明：
 * 1. 左侧组件选择面板
 * 2. 分组展示组件
 * 3. 搜索功能
 * 4. 拖拽支持
 */
import { computed, ref } from 'vue';
import {
  NButton,
  NCard,
  NCollapse,
  NCollapseItem,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NScrollbar,
  NTag,
  useMessage
} from 'naive-ui';
import { AddOutline, GridOutline, SearchOutline } from '@vicons/ionicons5';
import type { GridComponentOption } from '../types';

interface Props {
  /** 可用组件列表 */
  components?: GridComponentOption[];
}

const props = withDefaults(defineProps<Props>(), {
  components: () => []
});

const emit = defineEmits<{
  (e: 'select', component: GridComponentOption): void;
  (e: 'drag-start', event: DragEvent, component: GridComponentOption): void;
}>();

const message = useMessage();

// ========== 状态定义 ==========

/** 搜索关键词 */
const searchKeyword = ref('');

/** 展开的分组 */
const expandedGroups = ref<string[]>(['basic', '原有组件', '新增组件']);

/** 组件分类定义 */
const componentCategories = ref<Record<string, { label: string; components: GridComponentOption[] }>>({
  basic: {
    label: '基础组件',
    components: [
      { label: '首页面板', value: 'HomePanel', group: 'basic', description: '数据概览面板', defaultW: 6, defaultH: 4 },
      { label: '任务面板', value: 'TaskPanel', group: 'basic', description: '任务列表展示', defaultW: 4, defaultH: 5 },
      {
        label: '项目面板',
        value: 'ProjectPanel',
        group: 'basic',
        description: '项目卡片列表',
        defaultW: 4,
        defaultH: 5
      },
      {
        label: '日历面板',
        value: 'CalendarPanel',
        group: 'basic',
        description: '日历视图组件',
        defaultW: 6,
        defaultH: 4
      }
    ]
  },
  original: {
    label: '原有组件',
    components: [
      {
        label: '业务流程',
        value: 'BusinessPanel',
        group: 'original',
        description: '业务流程展示',
        defaultW: 4,
        defaultH: 3
      },
      {
        label: '评论面板',
        value: 'CommentPanel',
        group: 'original',
        description: '评论列表展示',
        defaultW: 4,
        defaultH: 4
      },
      {
        label: '新闻快讯',
        value: 'NewsPanel',
        group: 'original',
        description: '新闻资讯展示',
        defaultW: 4,
        defaultH: 3
      },
      {
        label: '会议面板',
        value: 'ConferencePanel',
        group: 'original',
        description: '会议列表展示',
        defaultW: 4,
        defaultH: 4
      },
      {
        label: '排行列表',
        value: 'RankingPanel',
        group: 'original',
        description: '数据排行榜',
        defaultW: 3,
        defaultH: 4
      },
      {
        label: '快捷应用',
        value: 'QuickApplication',
        group: 'original',
        description: '快捷应用入口',
        defaultW: 4,
        defaultH: 2
      },
      {
        label: '快捷应用2',
        value: 'QuickApplication2',
        group: 'original',
        description: '快捷应用变体2',
        defaultW: 4,
        defaultH: 2
      },
      {
        label: '待办清单',
        value: 'BacklogPanel',
        group: 'original',
        description: '待办事项列表',
        defaultW: 4,
        defaultH: 4
      },
      {
        label: '考勤打卡',
        value: 'CheckInPanel',
        group: 'original',
        description: '考勤打卡记录',
        defaultW: 3,
        defaultH: 3
      },
      {
        label: '天气面板',
        value: 'WeatherPanel',
        group: 'original',
        description: '天气信息展示',
        defaultW: 2,
        defaultH: 2
      },
      {
        label: '数据表格',
        value: 'TablePanel',
        group: 'original',
        description: '数据表格展示',
        defaultW: 6,
        defaultH: 4
      },
      {
        label: '轮播快讯',
        value: 'CarouselPanel',
        group: 'original',
        description: '轮播快讯展示',
        defaultW: 6,
        defaultH: 3
      },
      {
        label: '文件面板',
        value: 'FliePanel',
        group: 'original',
        description: '文件列表展示',
        defaultW: 4,
        defaultH: 4
      }
    ]
  },
  advanced: {
    label: '高级组件',
    components: [
      {
        label: '数据中心',
        value: 'DataCenterPanel',
        group: 'advanced',
        description: '数据中心入口',
        defaultW: 4,
        defaultH: 3
      },
      {
        label: '工作小组',
        value: 'WorkGroupPanel',
        group: 'advanced',
        description: '工作小组展示',
        defaultW: 4,
        defaultH: 3
      },
      {
        label: '学习面板',
        value: 'LearningPanel',
        group: 'advanced',
        description: '学习资源展示',
        defaultW: 4,
        defaultH: 3
      },
      {
        label: '任务数据',
        value: 'TaskDataPanel',
        group: 'advanced',
        description: '任务数据分析',
        defaultW: 6,
        defaultH: 4
      },
      {
        label: '关键任务',
        value: 'KeyTaskPanel',
        group: 'advanced',
        description: '关键任务展示',
        defaultW: 4,
        defaultH: 4
      }
    ]
  }
});

/** 所有组件列表（合并） */
const allComponents = computed(() => {
  const list: GridComponentOption[] = [];
  Object.values(componentCategories.value).forEach(cat => {
    list.push(...cat.components);
  });
  return list;
});

/** 过滤后的分类 */
const filteredCategories = computed(() => {
  if (!searchKeyword.value) {
    return componentCategories.value;
  }

  const keyword = searchKeyword.value.toLowerCase();
  const result: Record<string, { label: string; components: GridComponentOption[] }> = {};

  Object.entries(componentCategories.value).forEach(([key, cat]) => {
    const filtered = cat.components.filter(
      c =>
        c.label.toLowerCase().includes(keyword) ||
        c.value.toLowerCase().includes(keyword) ||
        c.description?.toLowerCase().includes(keyword)
    );
    if (filtered.length > 0) {
      result[key] = {
        label: cat.label,
        components: filtered
      };
    }
  });

  return result;
});

/** 分类键列表 */
const categoryKeys = computed(() => Object.keys(filteredCategories.value));

// ========== 函数定义 ==========

/** 拖拽开始 */
function handleDragStart(event: DragEvent, component: GridComponentOption) {
  if (event.dataTransfer) {
    event.dataTransfer.setData('application/json', JSON.stringify(component));
    event.dataTransfer.effectAllowed = 'copy';
  }
  emit('drag-start', event, component);
}

/** 选择组件 */
function handleSelect(component: GridComponentOption) {
  emit('select', component);
  message.success(`已选择: ${component.label}`);
}

/** 添加组件 */
function addComponent(component: GridComponentOption) {
  emit('select', component);
}

/** 获取组件图标 */
function getComponentIcon(component: GridComponentOption): string {
  return component.label.charAt(0).toUpperCase();
}

/** 获取分类颜色 */
function getCategoryColor(category: string): string {
  const colors: Record<string, string> = {
    basic: '#0088fe',
    original: '#67c23a',
    advanced: '#f0a020'
  };
  return colors[category] || '#909399';
}
</script>

<template>
  <div class="component-library">
    <!-- 标题 -->
    <div class="library-header">
      <NIcon :component="GridOutline" :size="18" aria-hidden="true" />
      <span>组件库</span>
    </div>

    <!-- 搜索框 -->
    <div class="library-search">
      <NInput v-model:value="searchKeyword" placeholder="搜索组件..." clearable size="small">
        <template #prefix>
          <NIcon :component="SearchOutline" aria-hidden="true" />
        </template>
      </NInput>
    </div>

    <!-- 组件列表 -->
    <NScrollbar class="library-scroll">
      <div v-if="categoryKeys.length === 0" class="empty-state">
        <NEmpty description="未找到匹配的组件" size="small" />
      </div>

      <div v-else class="category-list">
        <div v-for="category in categoryKeys" :key="category" class="category-section">
          <!-- 分类标题 -->
          <div class="category-header" :style="{ borderLeftColor: getCategoryColor(category) }">
            <span class="category-name">{{ filteredCategories[category].label }}</span>
            <NTag size="tiny" round>
              {{ filteredCategories[category].components.length }}
            </NTag>
          </div>

          <!-- 组件网格 -->
          <div class="component-grid">
            <div
              v-for="comp in filteredCategories[category].components"
              :key="comp.value"
              class="component-card"
              draggable="true"
              role="button"
              tabindex="0"
              @dragstart="handleDragStart($event, comp)"
              @click="handleSelect(comp)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              >
              <div class="component-icon" :style="{ background: getCategoryColor(category) }">
                {{ getComponentIcon(comp) }}
              </div>
              <div class="component-info">
                <div class="component-name">{{ comp.label }}</div>
                <div v-if="comp.description" class="component-desc">
                  {{ comp.description }}
                </div>
              </div>
              <div
                class="component-add"
                role="button"
                tabindex="0"
                @click.stop="addComponent(comp)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <NIcon :component="AddOutline" :size="14" aria-hidden="true" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </NScrollbar>

    <!-- 提示信息 -->
    <div class="library-tip">
      <span>拖拽组件到画布添加</span>
    </div>
  </div>
</template>

<style scoped>
.component-library {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: rgb(var(--container-bg-color));
  border-right: 1px solid var(--line-color);
}

.library-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  border-bottom: 1px solid var(--line-color);
}

.library-search {
  padding: 12px;
  border-bottom: 1px solid var(--line-color);
}

.library-scroll {
  flex: 1;
  overflow: hidden;
}

.empty-state {
  padding: 24px;
  text-align: center;
}

.category-list {
  padding: 12px;
}

.category-section {
  margin-bottom: 20px;
}

.category-section:last-child {
  margin-bottom: 0;
}

.category-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  background: var(--hover-bg-color);
  border-left: 3px solid;
  border-radius: 4px;
  margin-bottom: 12px;
}

.category-name {
  font-weight: 600;
  font-size: 13px;
  color: var(--text-1);
}

.component-grid {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.component-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: var(--hover-bg-color);
  border: 1px solid transparent;
  border-radius: 8px;
  cursor: grab;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  position: relative;
}

.component-card:hover {
  background: var(--fill-3);
  border-color: rgb(var(--primary-color));
  transform: translateX(4px);
}

.component-card:active {
  cursor: grabbing;
}

.component-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 8px;
  color: #fff;
  font-size: 16px;
  font-weight: 600;
  flex-shrink: 0;
}

.component-info {
  flex: 1;
  min-width: 0;
}

.component-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.component-desc {
  font-size: 11px;
  color: var(--text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-top: 2px;
}

.component-add {
  position: absolute;
  right: 8px;
  top: 50%;
  transform: translateY(-50%);
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgb(var(--primary-color));
  color: #fff;
  border-radius: 4px;
  opacity: 0;
  transition: opacity 0.2s;
}

.component-card:hover .component-add {
  opacity: 1;
}

.component-add:hover {
  background: #006ed1;
}

.library-tip {
  padding: 10px 12px;
  font-size: 11px;
  color: var(--text-3);
  text-align: center;
  border-top: 1px solid var(--line-color);
  background: var(--hover-bg-color);
}

:deep(.n-collapse-item__header) {
  padding: 8px 12px !important;
}

:deep(.n-collapse-item__content-wrapper) {
  padding: 0 !important;
}

:deep(.n-collapse-item__content-inner) {
  padding: 0 !important;
}
</style>
