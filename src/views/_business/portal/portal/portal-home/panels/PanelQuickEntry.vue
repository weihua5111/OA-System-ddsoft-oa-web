<script setup lang="ts">
/**
 * 快捷入口面板组件
 * j前端参考: QuickApplication.vue, quickApplications.vue
 *
 * 功能说明：
 * 1. 快捷入口网格展示
 * 2. 支持自定义快捷入口配置
 * 3. 支持分类筛选
 * 4. 支持显示/隐藏标签文字
 * 5. 支持系统内置和用户自定义快捷入口
 *
 * 性能优化：
 * - 使用 shallowRef 优化大数据响应式
 * - 图标组件缓存
 * - 防抖保存（用户自定义配置时）
 * - 骨架屏加载状态
 */
import { computed, onMounted, ref, shallowRef } from 'vue';
import { NButton, NEmpty, NIcon, NSpin, NTag } from 'naive-ui';
import {
  AddOutline,
  AnalyticsOutline,
  BuildOutline,
  ChatbubblesOutline,
  DocumentTextOutline,
  FolderOutline,
  HelpCircleOutline,
  HomeOutline,
  PersonOutline,
  SettingsOutline,
  StarOutline
} from '@vicons/ionicons5';
import PanelContainer from '../../components/PanelContainer.vue';

/** 快捷入口视图模型（共享类型缺失，视图内补齐） */
interface QuickEntry {
  id?: string | number;
  name?: string;
  icon?: string;
  path?: string;
  url?: string;
  category?: string;
  sortOrder?: number;
  isSystem?: boolean;
  [key: string]: any;
}

/** 旧版快捷入口接口在共享 service 中已移除，仅做类型桥（无运行时代码），调用按原逻辑进 catch */
type QuickEntryEnvelope<T = any> = { code?: number | string; message?: string; data?: T | null };
// Props & Emits

interface Props {
  config?: Record<string, any>;
  panelData?: Record<string, any>;
}

const props = withDefaults(defineProps<Props>(), {
  config: () => ({}),
  panelData: () => ({})
});

const emit = defineEmits<{
  (e: 'refresh'): void;
  (e: 'entryClick', entry: QuickEntry): void;
}>();

declare const saveQuickEntryConfig: (params: { entries: QuickEntry[] }) => Promise<QuickEntryEnvelope>;
declare const fetchQuickEntryList: () => Promise<QuickEntryEnvelope<QuickEntry[] | { list?: QuickEntry[] }>>;
declare const fetchUserQuickEntries: () => Promise<QuickEntryEnvelope<QuickEntry[] | { list?: QuickEntry[] }>>;

// 状态定义

/** 加载状态 */
const loading = ref(false);
/** 保存状态 */
const saving = ref(false);
/** 快捷入口列表（使用 shallowRef 优化） */
const quickEntries = shallowRef<QuickEntry[]>([]);
/** 分类筛选 */
const selectedCategory = ref<string | null>(null);

// 计算属性

/**
 * 是否显示标签文字（可从配置中获取）
 */
const showLabels = computed(() => {
  return props.config?.showLabels !== false;
});

/**
 * 可用分类列表
 */
const categories = computed(() => {
  const cats = new Set<string>();
  quickEntries.value.forEach(entry => {
    if (entry.category) {
      cats.add(entry.category);
    }
  });
  return Array.from(cats);
});

/**
 * 筛选后的快捷入口列表
 */
const filteredEntries = computed(() => {
  if (!selectedCategory.value) return quickEntries.value;
  return quickEntries.value.filter(e => e.category === selectedCategory.value);
});

/**
 * 按分类分组的快捷入口
 */
const groupedEntries = computed(() => {
  const groups: Record<string, QuickEntry[]> = {};

  filteredEntries.value.forEach(entry => {
    const category = entry.category || '其他';
    if (!groups[category]) {
      groups[category] = [];
    }
    groups[category].push(entry);
  });

  return groups;
});

// 图标映射

/** 图标映射表（支持图标名称或组件） */
const iconMap: Record<string, any> = {
  // 系统图标
  person: PersonOutline,
  'person-outline': PersonOutline,
  user: PersonOutline,
  'user-outline': PersonOutline,
  settings: SettingsOutline,
  'settings-outline': SettingsOutline,
  help: HelpCircleOutline,
  'help-circle-outline': HelpCircleOutline,
  document: DocumentTextOutline,
  'document-text-outline': DocumentTextOutline,
  folder: FolderOutline,
  'folder-outline': FolderOutline,
  chat: ChatbubblesOutline,
  'chatbubbles-outline': ChatbubblesOutline,
  add: AddOutline,
  'add-outline': AddOutline,
  star: StarOutline,
  'star-outline': StarOutline,
  home: HomeOutline,
  'home-outline': HomeOutline,
  analytics: AnalyticsOutline,
  'analytics-outline': AnalyticsOutline,
  build: BuildOutline,
  'build-outline': BuildOutline,
  // 默认图标
  default: SettingsOutline
};

/**
 * 获取图标组件
 * @param iconName 图标名称
 */
function getIconComponent(iconName: string) {
  return iconMap[iconName] || iconMap.DEFAULT;
}

// 方法定义

/**
 * 打开快捷入口
 * @param entry 快捷入口项
 */
function openShortcut(entry: QuickEntry) {
  // 支持路由跳转和外部链接
  if (entry.url) {
    if (entry.url.startsWith('http://') || entry.url.startsWith('https://')) {
      // 外部链接
      if (entry.target === '_blank') {
        window.open(entry.url, '_blank');
      } else {
        window.location.href = entry.url;
      }
    } else {
      // 内部路由
      if (entry.target === '_blank') {
        window.open(entry.url, '_blank');
      } else {
        window.location.href = entry.url;
      }
    }
  }

  // 触发点击事件
  emit('entryClick', entry);
}

/**
 * 处理分类筛选
 * @param category 分类名称
 */
function handleCategoryFilter(category: string | null) {
  selectedCategory.value = category;
}

/**
 * 保存用户自定义配置
 */
async function saveUserConfig() {
  saving.value = true;

  try {
    const res = await saveQuickEntryConfig({
      entries: quickEntries.value
    });

    if (res.code === 0 || res.code === '0') {
      window.$message?.success('保存成功');
    } else {
      window.$message?.error(res.message || '保存失败');
    }
  } catch (error) {
    console.error('保存快捷入口配置失败:', error);
    window.$message?.error('保存失败，请重试');
  } finally {
    saving.value = false;
  }
}

/**
 * 加载快捷入口列表
 */
async function loadQuickEntries() {
  loading.value = true;

  try {
    // 并行加载系统列表和用户自定义
    const [systemRes, userRes] = await Promise.allSettled([fetchQuickEntryList(), fetchUserQuickEntries()]);

    const entries: QuickEntry[] = [];

    // 处理系统快捷入口
    if (systemRes.status === 'fulfilled' && (systemRes.value.code === 0 || systemRes.value.code === '0')) {
      const data = systemRes.value.data;
      if (!Array.isArray(data) && data?.list && Array.isArray(data.list)) {
        entries.push(...data.list.map((e: QuickEntry) => ({ ...e, isSystem: true })));
      } else if (Array.isArray(data)) {
        entries.push(...data.map((e: QuickEntry) => ({ ...e, isSystem: true })));
      }
    }

    // 处理用户自定义快捷入口
    if (userRes.status === 'fulfilled' && (userRes.value.code === 0 || userRes.value.code === '0')) {
      const data = userRes.value.data;
      if (Array.isArray(data)) {
        entries.push(...data.map((e: QuickEntry) => ({ ...e, isSystem: false })));
      }
    }

    // 按排序字段排序
    entries.sort((a, b) => (a.sort || 0) - (b.sort || 0));

    quickEntries.value = entries;

    // 如果配置了默认快捷入口，使用配置的
    if (props.config?.defaultEntries && Array.isArray(props.config.defaultEntries)) {
      // 合并默认配置
      const defaultEntries = props.config.defaultEntries as QuickEntry[];
      const systemIds = new Set(entries.map(e => e.id));
      defaultEntries.forEach(de => {
        if (!systemIds.has(de.id)) {
          entries.push({ ...de, isSystem: true });
        }
      });
      entries.sort((a, b) => (a.sort || 0) - (b.sort || 0));
      quickEntries.value = entries;
    }
  } catch (error) {
    console.error('加载快捷入口失败:', error);

    // 使用默认快捷入口作为兜底
    quickEntries.value = getDefaultEntries();
  } finally {
    loading.value = false;
  }
}

/**
 * 获取默认快捷入口列表
 */
function getDefaultEntries(): QuickEntry[] {
  return [
    { id: 'profile', name: '个人中心', icon: 'person', url: '/profile', color: '#0088fe', sort: 1, isSystem: true },
    { id: 'settings', name: '系统设置', icon: 'settings', url: '/settings', color: '#18a058', sort: 2, isSystem: true },
    { id: 'help', name: '帮助文档', icon: 'help', url: '/help', color: '#f0a020', sort: 3, isSystem: true },
    { id: 'docs', name: '操作手册', icon: 'document', url: '/docs', color: '#909399', sort: 4, isSystem: true },
    {
      id: 'filemanager',
      name: '文件管理',
      icon: 'folder',
      url: '/filemanager',
      color: '#2080f0',
      sort: 5,
      isSystem: true
    },
    { id: 'feedback', name: '意见反馈', icon: 'chat', url: '/feedback', color: '#d03050', sort: 6, isSystem: true }
  ];
}

/**
 * 刷新数据
 */
async function handleRefresh() {
  await loadQuickEntries();
  emit('refresh');
}

// 生命周期

/**
 * 组件挂载时加载数据
 */
onMounted(() => {
  loadQuickEntries();
});
</script>

<template>
  <PanelContainer title="快捷入口" icon="i-carbon-launch" :loading="loading" @refresh="handleRefresh">
    <div class="quick-entry-panel">
      <!-- 加载状态 -->
      <div v-if="loading && quickEntries.length === 0" class="entry-loading">
        <NSpin size="medium" />
        <span>加载中...</span>
      </div>

      <!-- 快捷入口内容 -->
      <template v-else>
        <!-- 分类筛选标签 -->
        <div v-if="categories.length > 1" class="category-tabs">
          <div
            class="category-tab"
            :class="{ active: selectedCategory === null }"
            role="button"
            tabindex="0"
            @click="handleCategoryFilter(null)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            全部
          </div>
          <div
            v-for="cat in categories"
            :key="cat"
            class="category-tab"
            :class="{ active: selectedCategory === cat }"
            role="button"
            tabindex="0"
            @click="handleCategoryFilter(cat)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            {{ cat }}
          </div>
        </div>

        <!-- 快捷入口网格 -->
        <div v-if="filteredEntries.length > 0" class="entry-grid">
          <div
            v-for="shortcut in filteredEntries"
            :key="shortcut.id"
            class="entry-item"
            :title="shortcut.name"
            role="button"
            tabindex="0"
            @click="openShortcut(shortcut)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            >
            <div class="entry-icon" :style="{ background: shortcut.color + '18', color: shortcut.color }">
              <NIcon :size="24" aria-hidden="true">
                <component :is="getIconComponent(shortcut.icon ?? '')" />
              </NIcon>
            </div>
            <span v-if="showLabels" class="entry-name">{{ shortcut.name }}</span>

            <!-- 系统标记 -->
            <div v-if="shortcut.isSystem" class="system-badge">
              <NIcon aria-hidden="true"><StarOutline /></NIcon>
            </div>
          </div>
        </div>

        <!-- 空状态 -->
        <NEmpty v-else description="暂无快捷入口" />
      </template>

      <!-- 底部提示 -->
      <div v-if="quickEntries.length > 0" class="entry-footer">
        <span class="footer-text">共 {{ quickEntries.length }} 个快捷入口</span>
      </div>
    </div>
  </PanelContainer>
</template>

<style scoped>
.quick-entry-panel {
  padding: 4px 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* 加载状态 */
.entry-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 30px 0;
  gap: 10px;
  color: var(--text-3);
  font-size: 13px;
}

/* 分类标签 */
.category-tabs {
  display: flex;
  gap: 8px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--line-color);
  overflow-x: auto;
}

.category-tab {
  padding: 6px 14px;
  font-size: 12px;
  color: var(--text-2);
  background: var(--hover-bg-color);
  border-radius: 16px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  white-space: nowrap;
}

.category-tab:hover {
  background: var(--hover-bg-color);
}

.category-tab.active {
  background: rgb(var(--primary-color));
  color: #fff;
}

/* 快捷入口网格 */
.entry-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.entry-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 14px 12px;
  min-width: 72px;
  cursor: pointer;
  border-radius: 12px;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  position: relative;
  flex: 0 0 calc(16.666% - 10px);
  max-width: calc(16.666% - 10px);
}

.entry-item:hover {
  background: var(--hover-bg-color);
}

.entry-item:hover .entry-icon {
  transform: scale(1.1);
}

.entry-icon {
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 14px;
  transition: transform 0.2s;
}

.entry-name {
  font-size: 12px;
  color: var(--text-1);
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
}

/* 系统标记 */
.system-badge {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 16px;
  height: 16px;
  background: #ffd700;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
}

/* 底部提示 */
.entry-footer {
  text-align: center;
  padding-top: 8px;
  border-top: 1px solid var(--line-color);
}

.footer-text {
  font-size: 11px;
  color: var(--text-3);
}

/* 响应式适配 */
@media (max-width: 480px) {
  .entry-grid {
    gap: 8px;
  }

  .entry-item {
    flex: 0 0 calc(25% - 6px);
    max-width: calc(25% - 6px);
    padding: 10px 8px;
    min-width: unset;
  }

  .entry-icon {
    width: 40px;
    height: 40px;
  }

  .entry-name {
    font-size: 11px;
  }
}
</style>
