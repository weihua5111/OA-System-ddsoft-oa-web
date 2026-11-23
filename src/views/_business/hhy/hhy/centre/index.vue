<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NAvatar, NBadge, NButton, NCard, NEmpty, NGi, NGrid, NIcon, NInput, NSpin, useMessage } from 'naive-ui';
import {
  AppsOutline,
  ChevronForwardOutline,
  ConstructOutline,
  DocumentTextOutline,
  GitNetworkOutline,
  GridOutline,
  SearchOutline,
  SettingsOutline
} from '@vicons/ionicons5';

// 导入业务类型选择器组件
import BusinessTypeSelector from './components/BusinessTypeSelector.vue';

interface CentreItem {
  id: string | number;
  name: string;
  synopsis?: string;
  icon?: string;
  backgroundImage?: string;
  buttonText?: string;
  nameColor?: string;
  synopsisColor?: string;
  functionClassify: string;
  functionLink?: string;
  content?: string;
}

interface FunctionClass {
  id: string;
  name: string;
  value: string;
}

const router = useRouter();
const message = useMessage();

const loading = ref(false);
const searchKeyword = ref('');
const dataList = ref<CentreItem[]>([]);
const functionClass = ref<FunctionClass[]>([]);

/** 当前选中的业务类型 */
const currentBusinessType = ref<string | undefined>(undefined);

const classGroup = computed(() => {
  const groups: Record<string, any> = {};

  // 根据选中的业务类型过滤
  const filteredFunctionClass = currentBusinessType.value
    ? functionClass.value.filter(item => item.value === currentBusinessType.value)
    : functionClass.value;

  filteredFunctionClass.forEach(item => {
    groups[item.value] = {
      name: item.name,
      value: item.value,
      id: item.id,
      group: []
    };
  });

  dataList.value.forEach(item => {
    const key = item.functionClassify || 'default';
    if (groups[key]) {
      groups[key].group.push(item);
    }
  });

  return Object.values(groups);
});

const categoryIcons: Record<string, any> = {
  office: AppsOutline,
  document: DocumentTextOutline,
  settings: SettingsOutline,
  workflow: gitNetworkOutline,
  data: GridOutline,
  system: ConstructOutline
};

const categoryColors: Record<string, string> = {
  office: '#667eea',
  document: '#f59e0b',
  settings: '#10b981',
  workflow: '#8b5cf6',
  data: '#ec4899',
  system: '#3b82f6'
};

const getCategoryIcon = (value: string) => {
  return categoryIcons[value] || AppsOutline;
};

const getCategoryColor = (value: string) => {
  return categoryColors[value] || '#667eea';
};

const loadData = async () => {
  loading.value = true;
  try {
    // Mock data - 实际应该调用 API
    functionClass.value = [
      { id: '1', name: '办公应用', value: 'office' },
      { id: '2', name: '文档管理', value: 'document' },
      { id: '3', name: '系统设置', value: 'settings' },
      { id: '4', name: '流程管理', value: 'workflow' },
      { id: '5', name: '数据分析', value: 'data' },
      { id: '6', name: '系统工具', value: 'system' }
    ];

    dataList.value = [
      {
        id: '1',
        name: '会议管理',
        synopsis: '在线预约会议室，实时查看会议室使用情况，支持会议通知和签到',
        icon: 'https://placehold.co/48x48/667eea/ffffff?text=会',
        buttonText: '进入管理',
        nameColor: '#34365F',
        synopsisColor: '#85888F',
        functionClassify: 'office',
        functionLink: '1',
        content: '/meeting'
      },
      {
        id: '2',
        name: '考勤打卡',
        synopsis: '移动端考勤打卡，支持外勤打卡和补卡申请',
        icon: 'https://placehold.co/48x48/10b981/ffffff?text=考',
        buttonText: '进入管理',
        nameColor: '#34365F',
        synopsisColor: '#85888F',
        functionClassify: 'office',
        functionLink: '1',
        content: '/attendance'
      },
      {
        id: '3',
        name: '审批中心',
        synopsis: '统一的审批工作台，支持自定义审批流程',
        icon: 'https://placehold.co/48x48/f59e0b/ffffff?text=批',
        buttonText: '进入管理',
        nameColor: '#34365F',
        synopsisColor: '#85888F',
        functionClassify: 'workflow',
        functionLink: '1',
        content: '/approval'
      },
      {
        id: '4',
        name: '报表中心',
        synopsis: '可视化数据分析报表，支持自定义报表设计',
        icon: 'https://placehold.co/48x48/ec4899/ffffff?text=报',
        buttonText: '进入管理',
        nameColor: '#34365F',
        synopsisColor: '#85888F',
        functionClassify: 'data',
        functionLink: '1',
        content: '/hhy/reporting'
      },
      {
        id: '5',
        name: '表单设计',
        synopsis: '拖拽式表单设计器，支持多种表单组件',
        icon: 'https://placehold.co/48x48/8b5cf6/ffffff?text=表',
        buttonText: '进入管理',
        nameColor: '#34365F',
        synopsisColor: '#85888F',
        functionClassify: 'document',
        functionLink: '1',
        content: '/form'
      },
      {
        id: '6',
        name: '应用配置',
        synopsis: '管理中心应用配置，个性化设置',
        icon: 'https://placehold.co/48x48/3b82f6/ffffff?text=配',
        buttonText: '进入管理',
        nameColor: '#34365F',
        synopsisColor: '#85888F',
        functionClassify: 'settings',
        functionLink: '1',
        content: '/hhy/config'
      }
    ];
  } catch (e) {
    message.error('加载数据失败');
  } finally {
    loading.value = false;
  }
};

const handleSearch = () => {
  if (!searchKeyword.value.trim()) {
    loadData();
    return;
  }
  const keyword = searchKeyword.value.toLowerCase();
  dataList.value = dataList.value.filter(
    item =>
      item.name.toLowerCase().includes(keyword) || (item.synopsis && item.synopsis.toLowerCase().includes(keyword))
  );
  message.info(`搜索到 ${dataList.value.length} 个结果`);
};

const openLink = (url?: string, type?: string) => {
  if (!url) {
    message.warning('链接地址为空');
    return;
  }

  if (type === '1' || !type) {
    window.open(url, '_self');
  } else if (type === '2') {
    message.info('栏目跳转功能开发中');
  } else if (type === '3') {
    message.info('应用跳转功能开发中');
  } else {
    window.open(url, '_self');
  }
};

const handleImgError = (e: Event) => {
  const img = e.target as HTMLImageElement;
  img.src = 'https://placehold.co/48x48/e5e7eb/9ca3af?text=App';
};

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="centre-container">
    <!-- 搜索区域 -->
    <NCard :bordered="false" class="search-card">
      <div class="search-box">
        <NInput v-model:value="searchKeyword" placeholder="搜索你想要的应用" clearable @keyup.enter="handleSearch">
          <template #prefix>
            <NIcon :component="SearchOutline" aria-hidden="true" />
          </template>
        </NInput>
        <NButton type="primary" @click="handleSearch">搜索</NButton>
        <a class="look-more" @click="$router.push('/hhy/config')">
          查看更多
          <NIcon :component="ChevronForwardOutline" aria-hidden="true" />
        </a>
      </div>
    </NCard>

    <!-- 业务类型选择器 -->
    <BusinessTypeSelector v-model="currentBusinessType" />

    <!-- 功能分类列表 -->
    <NSpin :show="loading">
      <template v-for="classItem in classGroup" :key="classItem.value">
        <NCard v-if="classItem.group && classItem.group.length > 0" :bordered="false" class="module-card">
          <template #header>
            <div class="type-name">
              <NIcon
                :component="getCategoryIcon(classItem.value)"
                :color="getCategoryColor(classItem.value)"
                aria-hidden="true"
              />
              <span>{{ classItem.name }}</span>
            </div>
          </template>

          <NGrid :cols="4" :x-gap="16" :y-gap="16">
            <NGi v-for="(item, index) in classItem.group" :key="index">
              <div
                class="app-card"
                :style="{ backgroundImage: item.backgroundImage ? `url(${item.backgroundImage})` : undefined }"
                role="button"
                tabindex="0"
                @click="openLink(item.content, item.functionLink)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <div class="app-card-left">
                  <div class="app-icon">
                    <NAvatar :size="48" :src="item.icon" @error="handleImgError" />
                  </div>
                  <NButton type="primary" size="small" class="enter-btn">
                    {{ item.buttonText || '进入管理' }}
                  </NButton>
                </div>
                <div class="app-card-right">
                  <div class="app-title" :style="{ color: item.nameColor || '#34365F' }">
                    {{ item.name }}
                  </div>
                  <div class="app-desc" :style="{ color: item.synopsisColor || '#85888F' }">
                    {{ item.synopsis }}
                  </div>
                </div>
              </div>
            </NGi>
          </NGrid>
        </NCard>
      </template>

      <NEmpty v-if="dataList.length === 0 && !loading" description="暂无应用" size="large">
        <template #extra>
          <NButton type="primary" size="small" @click="$router.push('/hhy/config')">去配置</NButton>
        </template>
      </NEmpty>
    </NSpin>
  </div>
</template>

<style scoped>
.centre-container {
  padding: 16px;
  max-width: 1400px;
  margin: 0 auto;
  min-height: calc(100vh - 120px);
}

.search-card {
  margin-bottom: 16px;
  border-radius: 12px;
}

.search-box {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.search-box :deep(.n-input) {
  max-width: 400px;
  flex: 1;
}

.look-more {
  display: flex;
  align-items: center;
  gap: 4px;
  color: rgb(var(--primary-color));
  cursor: pointer;
  font-size: 14px;
  transition: color 0.3s;
  text-decoration: none;
}

.look-more:hover {
  color: rgb(var(--primary-color));
}

.module-card {
  margin-bottom: 16px;
  border-radius: 12px;
}

.type-name {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1);
}

.app-card {
  display: flex;
  gap: 16px;
  padding: 16px;
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--line-color);
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  min-height: 120px;
}

.app-card:hover {
  box-shadow: 0 4px 12px rgba(24, 144, 255, 0.13);
  transform: translateY(-2px);
}

.app-card-left {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.app-icon {
  width: 48px;
  height: 48px;
  border-radius: 8px;
  overflow: hidden;
}

.enter-btn {
  font-size: 12px;
}

.app-card-right {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.app-title {
  font-size: 16px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.app-desc {
  font-size: 13px;
  line-height: 1.5;
  color: var(--text-3);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
