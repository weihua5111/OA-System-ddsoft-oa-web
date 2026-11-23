<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  Calendar,
  ChatDotRound,
  Document,
  Folder,
  Mail,
  Printer,
  Setting,
  ShoppingCart,
  Ticket,
  User,
  VideoCamera,
  Wallet
} from '@element-plus/icons-vue';

// 20260429-支持动态标题配置
withDefaults(
  defineProps<{
    showBuiltinTitle?: boolean;
    builtinTitle?: string;
    builtinMore?: {
      enabled?: boolean;
      text?: string;
      url?: string;
      openMode?: 'modal' | 'newWindow';
      modalSize?: {
        sizeMode?: 'default' | 'custom';
        width?: number;
        height?: number;
      };
    };
  }>(),
  {
    showBuiltinTitle: true,
    builtinMore: () => ({ enabled: true })
  }
);

interface AppItem {
  id: number;
  name: string;
  icon: string;
  bgColor: string;
  desc: string;
  categoryId: number;
}

interface CategoryItem {
  id: number;
  name: string;
  icon: string;
  count: number;
}

const searchText = ref('');
const activeTab = ref(0);

const categoryList = ref<CategoryItem[]>([
  { id: 0, name: '全部', icon: 'Grid', count: 12 },
  { id: 1, name: '流程审批', icon: 'Document', count: 4 },
  { id: 2, name: '办公协作', icon: 'ChatDotRound', count: 3 },
  { id: 3, name: '人事行政', icon: 'User', count: 3 },
  { id: 4, name: '财务报销', icon: 'Wallet', count: 2 }
]);

const appList = ref<AppItem[]>([
  { id: 1, name: '公文审批', icon: 'Document', bgColor: '#1890ff', desc: '电子公文流转', categoryId: 1 },
  { id: 2, name: '请假申请', icon: 'Calendar', bgColor: '#52c41a', desc: '员工请假流程', categoryId: 1 },
  { id: 3, name: '采购申请', icon: 'ShoppingCart', bgColor: '#fa8c16', desc: '物资采购审批', categoryId: 1 },
  { id: 4, name: '报销申请', icon: 'Wallet', bgColor: '#f5222d', desc: '费用报销流程', categoryId: 4 },
  { id: 5, name: '文件管理', icon: 'Folder', bgColor: '#722ed1', desc: '文档共享中心', categoryId: 2 },
  { id: 6, name: '邮件收发', icon: 'Mail', bgColor: '#eb2f96', desc: '企业邮件系统', categoryId: 2 },
  { id: 7, name: '在线沟通', icon: 'ChatDotRound', bgColor: '#13c2c2', desc: '即时通讯工具', categoryId: 2 },
  { id: 8, name: '考勤打卡', icon: 'Ticket', bgColor: '#2f54d9', desc: '移动考勤记录', categoryId: 3 },
  { id: 9, name: '人员管理', icon: 'User', bgColor: '#a0d911', desc: '员工信息维护', categoryId: 3 },
  { id: 10, name: '系统设置', icon: 'Setting', bgColor: '#8c8c8c', desc: '系统参数配置', categoryId: 0 },
  { id: 11, name: '视频会议', icon: 'VideoCamera', bgColor: '#faad14', desc: '远程视频会议', categoryId: 2 },
  { id: 12, name: '打印管理', icon: 'Printer', bgColor: '#d9f7be', desc: '打印机管理', categoryId: 3 }
]);

const filteredApps = computed(() => {
  let result = appList.value;
  if (activeTab.value !== 0) {
    result = result.filter(app => app.categoryId === activeTab.value);
  }
  if (searchText.value) {
    result = result.filter(app => app.name.includes(searchText.value) || app.desc.includes(searchText.value));
  }
  return result;
});

const appBatches = computed(() => {
  return Math.ceil(filteredApps.value.length / 8);
});

const getAppsByBatch = (batch: number) => {
  const start = (batch - 1) * 8;
  const end = start + 8;
  return filteredApps.value.slice(start, end);
};

const handleTabChange = (tabId: number | string) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

const handleClick = (app: AppItem) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

// 20260429-更多按钮点击处理
const handleBuiltinMore = () => {
  if (builtinMore?.url) {
    if (builtinMore?.openMode === 'newWindow') {
      window.open(builtinMore.url, '_blank');
    }
  }
};
</script>

<template>
  <div class="quick-app2-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '应用中心' }}</span>
      <div class="header-right">
        <ElInput v-model="searchText" placeholder="搜索应用" size="small" prefix-icon="Search" style="width: 160px" />
        <ElButton v-if="builtinMore?.enabled !== false" type="primary" link size="small" @click="handleBuiltinMore">
          {{ builtinMore?.text || '更多' }}
          <i class="el-icon-arrow-right"></i>
        </ElButton>
      </div>
    </div>
    <div class="panel-content">
      <ElTabs v-model="activeTab" @tab-change="handleTabChange">
        <ElTabPane v-for="tab in categoryList" :key="tab.id" :label="tab.name" :name="tab.id">
          <template #label>
            <span class="tab-label">
              <ElIcon><component :is="tab.icon" /></ElIcon>
              {{ tab.name }}
              <ElBadge :value="tab.count" :hidden="tab.count === 0" />
            </span>
          </template>
        </ElTabPane>
      </ElTabs>
      <ElCarousel :interval="4000" indicator-position="outside" height="180px" arrow="always">
        <ElCarouselItem v-for="batch in appBatches" :key="batch">
          <div class="app-carousel-content">
            <div
              v-for="app in getAppsByBatch(batch)"
              :key="app.id"
              class="app-card"
              role="button"
              tabindex="0"
              @click="handleClick(app)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="app-icon" :style="{ background: app.bgColor }">
                <ElIcon :size="24"><component :is="app.icon" /></ElIcon>
              </div>
              <div class="app-name">{{ app.name }}</div>
              <div class="app-desc">{{ app.desc }}</div>
            </div>
          </div>
        </ElCarouselItem>
      </ElCarousel>
    </div>
  </div>
</template>

<style scoped>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}
.quick-app2-viewer {
  width: 100%;
  min-height: 100%;
  background: rgb(var(--container-bg-color, 255 255 255));
  overflow: hidden;
}
.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.title {
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  font-size: 16px;
}
.tab-label {
  display: flex;
  align-items: center;
  gap: 4px;
}
.panel-content {
  padding: 12px 16px;
}
.app-carousel-content {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  padding: 8px;
}
.app-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 12px 8px;
  background: #f9fafb;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.3s;
}
.app-card:hover {
  background: #e6f7ff;
  transform: translateY(-2px);
}
.app-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 10px;
  margin-bottom: 6px;
  color: #fff;
}
.app-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 2px;
}
.app-desc {
  font-size: 11px;
  color: #999;
}
</style>
