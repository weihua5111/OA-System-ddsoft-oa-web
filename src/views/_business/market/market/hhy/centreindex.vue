<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NAvatar, NButton, NCard, NEmpty, NGi, NGrid, NIcon, NInput, NInputGroup, NSpin, useMessage } from 'naive-ui';
import { fetchMarketAppList, fetchMarketAppMy } from '@/service/api/market';

const router = useRouter();
const message = useMessage();

// 搜索
const searchKeyword = ref('');
const loading = ref(false);

// 用户信息
const userInfo = reactive({
  nickname: '张三',
  company: '示例科技有限公司',
  balance: 1000.0,
  avatar: 'https://cube.elemecdn.com/3/7c/3ea6beec64369c2642b92c6726f1epng.png'
});

// 统计数据
const stats = reactive({
  installed: 12,
  using: 8,
  totalOrders: 45
});

// 最近使用应用
const recentApps = ref([
  { id: 1, name: '审批流程', category: '流程管理', icon: 'https://via.placeholder.com/48', lastUsedTime: '2024-01-15' },
  { id: 2, name: '客户管理', category: 'CRM', icon: 'https://via.placeholder.com/48', lastUsedTime: '2024-01-14' },
  { id: 3, name: '数据报表', category: '数据分析', icon: 'https://via.placeholder.com/48', lastUsedTime: '2024-01-13' },
  { id: 4, name: '任务管理', category: '项目管理', icon: 'https://via.placeholder.com/48', lastUsedTime: '2024-01-12' }
]);

// 应用分类列表
const appGroups = ref([
  {
    id: 1,
    name: '企业管理',
    apps: [
      {
        id: 1,
        name: '客户管理',
        synopsis: '管理客户信息，跟踪销售机会',
        icon: 'https://via.placeholder.com/50',
        nameColor: '#34365f',
        synopsisColor: '#85888f',
        buttonText: '进入管理'
      },
      {
        id: 2,
        name: '项目管理',
        synopsis: '项目进度跟踪，任务分配',
        icon: 'https://via.placeholder.com/50',
        nameColor: '#34365f',
        synopsisColor: '#85888f',
        buttonText: '进入管理'
      }
    ]
  },
  {
    id: 2,
    name: '办公协作',
    apps: [
      {
        id: 3,
        name: '审批流程',
        synopsis: '在线审批，提高效率',
        icon: 'https://via.placeholder.com/50',
        nameColor: '#34365f',
        synopsisColor: '#85888f',
        buttonText: '进入管理'
      },
      {
        id: 4,
        name: '考勤打卡',
        synopsis: '移动打卡，智能统计',
        icon: 'https://via.placeholder.com/50',
        nameColor: '#34365f',
        synopsisColor: '#85888f',
        buttonText: '进入管理'
      }
    ]
  }
]);

// 应用列表（API数据）
const appList = ref<any[]>([]);

onMounted(() => {
  loadData();
});

const loadData = async () => {
  loading.value = true;
  try {
    const [allRes, myRes] = await Promise.all([
      fetchMarketAppList({ pageNo: 1, pageSize: 6 }).catch(() => ({ data: { records: [] } })),
      fetchMarketAppMy().catch(() => ({ data: [] }))
    ]);
    const allList = (allRes.data as any)?.records || allRes.data || [];
    const myList = (myRes.data as any) || [];
    // 合并展示
    if (allList.length > 0) {
      appList.value = allList.slice(0, 6);
    }
    if (myList.length > 0) {
      stats.usingCount = myList.length;
    }
  } catch {
    // API未实现，使用空数据
  } finally {
    loading.value = false;
  }
};

const handleSearch = () => {
  message.info(`搜索: ${searchKeyword.value}`);
  router.push({ path: '/market/hhy/app', query: { keyword: searchKeyword.value } });
};

const goToMarket = () => {
  router.push('/market/hhy/app');
};

const goToInstalled = () => {
  router.push('/market/hhy/myapps?type=installed');
};

const goToUsing = () => {
  router.push('/market/hhy/myapps?type=using');
};

const goToOrders = () => {
  router.push('/market/hhy/orders');
};

const goToAllApps = () => {
  router.push('/market/hhy/myapps');
};

const goRecharge = () => {
  message.info('跳转到充值页面');
};

const goRenew = () => {
  message.info('跳转到续费页面');
};

const goService = () => {
  message.info('联系客服');
};

const openApp = (app: any) => {
  message.success(`打开应用: ${app.name}`);
  if (app.url) {
    window.open(app.url);
  }
};
</script>

<template>
  <div class="centre-index-container">
    <!-- 搜索栏 -->
    <div class="search-box">
      <NInputGroup>
        <NInput v-model:value="searchKeyword" placeholder="搜索你想要的应用" clearable @keyup.enter="handleSearch" />
        <NButton type="primary" @click="handleSearch">
          <template #icon>
            <NIcon aria-hidden="true"><SearchIcon /></NIcon>
          </template>
          搜索
        </NButton>
      </NInputGroup>
      <NButton text type="primary" class="look-more" @click="goToMarket">
        查看更多
        <template #icon>
          <NIcon aria-hidden="true"><ArrowRightIcon /></NIcon>
        </template>
      </NButton>
    </div>

    <!-- 用户信息卡片 -->
    <div class="user-info-card">
      <NCard class="user-card" :bordered="false">
        <div class="user-card-content">
          <NAvatar :size="72" :src="userInfo.avatar" round />
          <div class="user-details">
            <h2 class="user-name">{{ userInfo.nickname }}</h2>
            <p class="user-company">{{ userInfo.company }}</p>
            <div class="user-balance">
              <span class="balance-label">账户余额</span>
              <span class="balance-value">¥{{ userInfo.balance }}</span>
              <NButton size="small" type="primary" @click="goRecharge">充值</NButton>
            </div>
          </div>
        </div>
      </NCard>

      <!-- 统计数据 -->
      <div class="stat-cards">
        <div
          class="stat-item"
          role="button"
          tabindex="0"
          @click="goToInstalled"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <div class="stat-icon" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%)">
            <NIcon size="24" color="#fff" aria-hidden="true"><AppsIcon /></NIcon>
          </div>
          <div class="stat-info">
            <div class="stat-value">{{ stats.installed }}</div>
            <div class="stat-label">已安装</div>
          </div>
        </div>
        <div
          class="stat-item"
          role="button"
          tabindex="0"
          @click="goToUsing"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <div class="stat-icon" style="background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%)">
            <NIcon size="24" color="#fff" aria-hidden="true"><PlayCircleIcon /></NIcon>
          </div>
          <div class="stat-info">
            <div class="stat-value">{{ stats.using }}</div>
            <div class="stat-label">使用中</div>
          </div>
        </div>
        <div
          class="stat-item"
          role="button"
          tabindex="0"
          @click="goToOrders"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <div class="stat-icon" style="background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)">
            <NIcon size="24" color="#fff" aria-hidden="true"><DocumentTextIcon /></NIcon>
          </div>
          <div class="stat-info">
            <div class="stat-value">{{ stats.totalOrders }}</div>
            <div class="stat-label">总订单</div>
          </div>
        </div>
      </div>
    </div>

    <!-- 快捷操作 -->
    <div class="quick-actions">
      <NButton size="large" @click="goRecharge">
        <template #icon>
          <NIcon aria-hidden="true"><WalletIcon /></NIcon>
        </template>
        充值
      </NButton>
      <NButton size="large" @click="goRenew">
        <template #icon>
          <NIcon aria-hidden="true"><RefreshIcon /></NIcon>
        </template>
        续费
      </NButton>
      <NButton size="large" @click="goService">
        <template #icon>
          <NIcon aria-hidden="true"><HeadsetIcon /></NIcon>
        </template>
        联系客服
      </NButton>
    </div>

    <!-- 最近使用应用 -->
    <div class="recent-apps-section">
      <div class="section-header">
        <h3>最近使用</h3>
        <NButton text type="primary" @click="goToAllApps">全部应用</NButton>
      </div>
      <NSpin :show="loading">
        <div v-if="recentApps.length > 0" class="app-grid">
          <NCard v-for="app in recentApps" :key="app.id" class="app-card" hoverable @click="openApp(app)">
            <div class="app-card-content">
              <NAvatar :size="48" :src="app.icon" />
              <div class="app-info">
                <div class="app-name">{{ app.name }}</div>
                <div class="app-type">{{ app.category }}</div>
              </div>
            </div>
            <template #footer>
              <div class="app-card-footer">
                <span class="last-used">最近使用: {{ app.lastUsedTime }}</span>
              </div>
            </template>
          </NCard>
        </div>
        <NEmpty v-else description="暂无最近使用的应用" />
      </NSpin>
    </div>

    <!-- 应用分类列表 -->
    <div v-for="group in appGroups" :key="group.id" class="app-list-section">
      <div class="section-header">
        <h3>{{ group.name }}</h3>
      </div>
      <NSpin :show="loading">
        <div class="app-list">
          <div
            v-for="app in group.apps"
            :key="app.id"
            class="app-item"
            role="button"
            tabindex="0"
            @click="openApp(app)"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            <div class="app-item-left">
              <NAvatar :size="50" :src="app.icon" />
              <div class="app-item-info">
                <div class="app-item-name" :style="{ color: app.nameColor }">
                  {{ app.name }}
                </div>
                <div class="app-item-desc" :style="{ color: app.synopsisColor }">
                  {{ app.synopsis }}
                </div>
              </div>
            </div>
            <NButton type="primary" secondary size="small">
              {{ app.buttonText || '进入管理' }}
            </NButton>
          </div>
        </div>
      </NSpin>
    </div>
  </div>
</template>

<style scoped>
.centre-index-container {
  max-width: 1400px;
  margin: 0 auto;
  padding: 20px;
  min-height: calc(100vh - 60px);
}

.search-box {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  margin-bottom: 20px;
}

.search-box :deep(.n-input) {
  max-width: 400px;
}

.look-more {
  display: flex;
  align-items: center;
  gap: 4px;
}

.user-info-card {
  display: flex;
  gap: 20px;
  margin-bottom: 20px;
}

.user-card {
  flex: 1;
  border-radius: 12px;
}

.user-card-content {
  display: flex;
  align-items: center;
  gap: 20px;
}

.user-details {
  flex: 1;
}

.user-name {
  font-size: 24px;
  font-weight: 600;
  color: #34365f;
  margin: 0 0 8px 0;
}

.user-company {
  font-size: 14px;
  color: var(--text-3);
  margin: 0 0 12px 0;
}

.user-balance {
  display: flex;
  align-items: center;
  gap: 12px;
}

.balance-label {
  font-size: 14px;
  color: var(--text-3);
}

.balance-value {
  font-size: 20px;
  font-weight: 600;
  color: #667eea;
}

.stat-cards {
  display: flex;
  gap: 16px;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 20px 24px;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.stat-item:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(102, 126, 234, 0.15);
}

.stat-icon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.stat-info {
  text-align: left;
}

.stat-value {
  font-size: 24px;
  font-weight: 600;
  color: #34365f;
}

.stat-label {
  font-size: 14px;
  color: var(--text-3);
}

.quick-actions {
  display: flex;
  gap: 16px;
  margin-bottom: 24px;
  padding: 20px;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
}

.quick-actions :deep(.n-button) {
  flex: 1;
}

.recent-apps-section,
.app-list-section {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 20px;
  margin-bottom: 20px;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.section-header h3 {
  font-size: 18px;
  font-weight: 600;
  color: rgb(var(--primary-color));
  margin: 0;
}

.app-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
}

.app-card {
  border-radius: 12px;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.app-card:hover {
  box-shadow: 0 8px 24px rgba(24, 144, 255, 0.13);
}

.app-card-content {
  display: flex;
  align-items: center;
  gap: 12px;
}

.app-info {
  flex: 1;
}

.app-name {
  font-size: 16px;
  font-weight: 600;
  color: #34365f;
}

.app-type {
  font-size: 12px;
  color: var(--text-3);
  margin-top: 4px;
}

.app-card-footer {
  font-size: 12px;
  color: var(--text-3);
}

.app-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.app-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px;
  border: 1px solid #f6f5fa;
  border-radius: 6px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.app-item:hover {
  box-shadow: 0 4px 12px rgba(24, 144, 255, 0.1);
}

.app-item-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.app-item-info {
  text-align: left;
}

.app-item-name {
  font-size: 14px;
  font-weight: 600;
}

.app-item-desc {
  font-size: 12px;
  margin-top: 4px;
  max-width: 400px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.last-used {
  color: var(--text-3);
  font-size: 12px;
}
</style>
