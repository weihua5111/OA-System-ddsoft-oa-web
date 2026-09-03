<template>
  <div class="management-container">
    <n-card class="header-card" :bordered="false">
      <h2 class="page-title">应用管理</h2>
    </n-card>

    <!-- Tabs切换 -->
    <n-card class="tabs-card" :bordered="false">
      <n-tabs v-model:value="activeTab" type="line" animated>
        <n-tab-pane name="installed" tab="已安装">
          <n-grid :cols="4" :x-gap="16" :y-gap="16">
            <n-gi v-for="app in installedApps" :key="app.id">
              <n-card class="app-card" hoverable>
                <div class="app-icon">
                  <n-icon size="40" :color="app.iconColor" aria-hidden="true">
                    <component :is="app.icon" />
                  </n-icon>
                </div>
                <div class="app-name">{{ app.name }}</div>
                <div class="app-status">
                  <n-tag :type="app.status === 'running' ? 'success' : 'default'" size="small">
                    {{ app.status === 'running' ? '运行中' : '已停用' }}
                  </n-tag>
                </div>
                <div class="app-actions">
                  <n-button
                    size="small"
                    :type="app.status === 'running' ? 'warning' : 'primary'"
                    @click="toggleStatus(app)"
                  >
                    {{ app.status === 'running' ? '停用' : '启动' }}
                  </n-button>
                  <n-button size="small" type="error" @click="handleUninstall(app)">
                    卸载
                  </n-button>
                </div>
              </n-card>
            </n-gi>
          </n-grid>
          <n-empty v-if="installedApps.length === 0" description="暂无已安装应用" />
        </n-tab-pane>

        <n-tab-pane name="inuse" tab="使用中">
          <n-grid :cols="4" :x-gap="16" :y-gap="16">
            <n-gi v-for="app in inUseApps" :key="app.id">
              <n-card class="app-card" hoverable>
                <div class="app-icon">
                  <n-icon size="40" :color="app.iconColor" aria-hidden="true">
                    <component :is="app.icon" />
                  </n-icon>
                </div>
                <div class="app-name">{{ app.name }}</div>
                <div class="app-usage">
                  <span>使用次数: {{ app.usageCount }}</span>
                </div>
                <div class="app-actions">
                  <n-button size="small" type="primary" @click="openApp(app)">
                    打开
                  </n-button>
                </div>
              </n-card>
            </n-gi>
          </n-grid>
          <n-empty v-if="inUseApps.length === 0" description="暂无使用中的应用" />
        </n-tab-pane>

        <n-tab-pane name="favorite" tab="收藏">
          <n-grid :cols="4" :x-gap="16" :y-gap="16">
            <n-gi v-for="app in favoriteApps" :key="app.id">
              <n-card class="app-card" hoverable>
                <div class="app-icon">
                  <n-icon size="40" :color="app.iconColor" aria-hidden="true">
                    <component :is="app.icon" />
                  </n-icon>
                </div>
                <div class="app-name">{{ app.name }}</div>
                <div class="app-summary">{{ app.summary }}</div>
                <div class="app-actions">
                  <n-button size="small" type="primary" @click="goToDetail(app)">
                    查看详情
                  </n-button>
                  <n-button size="small" @click="removeFavorite(app)">
                    取消收藏
                  </n-button>
                </div>
              </n-card>
            </n-gi>
          </n-grid>
          <n-empty v-if="favoriteApps.length === 0" description="暂无收藏应用" />
        </n-tab-pane>

        <n-tab-pane name="history" tab="历史">
          <n-table :columns="columns" :data="historyApps" :bordered="false">
            <template #action="{ row }">
              <n-space>
                <n-button size="small" type="primary" @click="reinstall(row)">重新安装</n-button>
              </n-space>
            </template>
          </n-table>
        </n-tab-pane>
      </n-tabs>
    </n-card>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive } from 'vue';
import { useRouter } from 'vue-router';
import {
  NCard, NTabs, NTabPane, NGrid, NGi, NTag, NButton, NIcon,
  NEmpty, NTable, NSpace, useMessage, useDialog
} from 'naive-ui';
import {
  DashboardOutlined,
  CustomerServiceOutlined,
  FundOutlined,
  ToolOutlined,
  TeamOutlined
} from '@vicons/antd';

const router = useRouter();
const message = useMessage();
const dialog = useDialog();

const activeTab = ref('installed');

const installedApps = reactive([
  { id: 'a1', name: '企业CRM系统', icon: DashboardOutlined, iconColor: '#5566d4', status: 'running', summary: '客户关系管理' },
  { id: 'a2', name: '智能客服机器人', icon: CustomerServiceOutlined, iconColor: '#42a050', status: 'stopped', summary: 'AI客服' },
  { id: 'a3', name: '数据报表平台', icon: FundOutlined, iconColor: '#e8740c', status: 'running', summary: '数据分析' },
]);

const inUseApps = reactive([
  { id: 'a1', name: '企业CRM系统', icon: DashboardOutlined, iconColor: '#5566d4', usageCount: 156 },
  { id: 'a3', name: '数据报表平台', icon: FundOutlined, iconColor: '#e8740c', usageCount: 89 },
]);

const favoriteApps = reactive([
  { id: 'a4', name: '低代码开发平台', icon: ToolOutlined, iconColor: '#5b6b7b', summary: '拖拽式快速应用构建' },
  { id: 'a5', name: '人力资源管理系统', icon: TeamOutlined, iconColor: '#2b7de9', summary: '一站式HR管理' },
]);

const historyApps = ref([
  { id: 'h1', name: '库存管理系统', uninstallTime: '2026-02-15', version: '1.2.0' },
  { id: 'h2', name: '采购管理系统', uninstallTime: '2026-01-20', version: '2.0.0' },
]);

const columns = [
  { title: '应用名称', key: 'name' },
  { title: '版本', key: 'version' },
  { title: '卸载时间', key: 'uninstallTime' },
  { title: '操作', key: 'action', slot: 'action' }
];

const toggleStatus = (app: any) => {
  app.status = app.status === 'running' ? 'stopped' : 'running';
  message.success(`应用已${app.status === 'running' ? '启动' : '停用'}`);
};

const handleUninstall = (app: any) => {
  dialog.warning({
    title: '确认卸载',
    content: `确定要卸载应用「${app.name}」吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: () => {
      const idx = installedApps.findIndex(a => a.id === app.id);
      if (idx > -1) {
        installedApps.splice(idx, 1);
        message.success('卸载成功');
      }
    }
  });
};

const openApp = (app: any) => {
  message.info(`正在打开 ${app.name}...`);
  window.open(`/app/${app.id}`, '_blank');
};

const removeFavorite = (app: any) => {
  const idx = favoriteApps.findIndex(a => a.id === app.id);
  if (idx > -1) {
    favoriteApps.splice(idx, 1);
    message.success('已取消收藏');
  }
};

const reinstall = (app: any) => {
  message.success(`正在重新安装 ${app.name}...`);
};

const goToDetail = (app: any) => {
  router.push(`/market/hhy/bazaar/detail?id=${app.id}`);
};
</script>

<style scoped>
.management-container {
  padding: 20px;
  min-height: calc(100vh - 60px);
}

.header-card {
  border-radius: 12px;
  margin-bottom: 20px;
}

.page-title {
  margin: 0;
  font-size: 20px;
  color: #333;
}

.tabs-card {
  border-radius: 12px;
}

.app-card {
  border-radius: 12px;
  text-align: center;
}

.app-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  margin: 0 auto 12px;
  border-radius: 16px;
  background: linear-gradient(135deg, #f0f4ff 0%, #e8edf7 100%);
}

.app-name {
  font-size: 16px;
  font-weight: 600;
  color: #333;
  margin-bottom: 8px;
}

.app-summary {
  font-size: 12px;
  color: #666;
  margin-bottom: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.app-status {
  margin-bottom: 12px;
}

.app-usage {
  font-size: 12px;
  color: #666;
  margin-bottom: 12px;
}

.app-actions {
  display: flex;
  justify-content: center;
  gap: 8px;
}
</style>
