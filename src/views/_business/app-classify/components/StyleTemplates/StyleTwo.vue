<script setup lang="ts">
import { ref, computed, onMounted, h } from 'vue';
import {
  NCard,
  NGrid,
  NGi,
  NAvatar,
  NBadge,
  NEmpty,
  NSpin,
  NTabs,
  NTabPane,
  useMessage
} from 'naive-ui';
import { SubMenuComponent } from '../index';
import { AppCarousel } from '@/views/_business/app-admin/components';
import { NewsPanel } from '../index';

defineOptions({
  name: 'StyleTwo'
});

interface AppItem {
  id: string;
  appName: string;
  appNoun?: string;
  webIcon?: string;
  num?: number;
}

interface Props {
  data?: any;
}

const props = withDefaults(defineProps<Props>(), {
  data: null
});

const message = useMessage();

const selectedKeys = ref<string[]>([]);
const openKeys = ref<string[]>([]);
const activeTab = ref<string>('');
const appList = ref<AppItem[]>([]);
const loading = ref(false);

// Tab数据（从children构建）
const tabData = computed(() => {
  if (!props.data?.children) return [];
  return props.data.children.map((child: any) => ({
    key: child.key,
    title: child.title || child.className,
    children: child.children,
    columnTypeList: child.columnTypeList,
    displayDiagram: child.displayDiagram
  }));
});

// 加载应用列表
async function fetchAppList(groupId: string) {
  loading.value = true;
  try {
    const res = await fetch(`/api/application/applicationFindList?appGroup=${groupId}`);
    const data = await res.json();
    if (data.code === 0) {
      appList.value = data.data || [];
    }
  } catch (error) {
    console.error('加载应用列表失败:', error);
    appList.value = [];
  } finally {
    loading.value = false;
  }
}

// Tab切换
function handleTabChange(key: string) {
  activeTab.value = key;
  fetchAppList(key);
}

// 打开应用
function openApp(app: AppItem) {
  message.info(`打开应用: ${app.appName}`);
}

// 初始化
onMounted(() => {
  if (tabData.value.length > 0) {
    const firstTab = tabData.value[0];
    activeTab.value = firstTab.key;
    fetchAppList(firstTab.key);
  }
});
</script>

<template>
  <div class="style-two">
    <NCard :bordered="false" class="main-card">
      <!-- Tab切换 -->
      <NTabs
        v-if="tabData.length > 0"
        type="line"
        :value="activeTab"
        @update:value="handleTabChange"
      >
        <NTabPane
          v-for="tab in tabData"
          :key="tab.key"
          :name="tab.key"
          :tab="tab.title"
        >
          <NSpin :show="loading">
            <div v-if="appList.length === 0" class="py-48px">
              <NEmpty description="该分类下暂无应用" />
            </div>
            <div v-else>
              <!-- 使用轮播组件展示 -->
              <AppCarousel
                :list="appList"
                :arrows="true"
                @app-click="openApp"
              />
            </div>
          </NSpin>
        </NTabPane>
      </NTabs>
      <NEmpty v-else description="暂无分类数据" />
    </NCard>
  </div>
</template>

<style scoped>
.style-two {
  min-height: calc(100vh - 100px);
  padding: 16px;
}

.main-card {
  border-radius: 12px;
  min-height: 400px;
}
</style>
