/**
 * 精品应用页面
 * 展示精品应用和推荐应用
 */
<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import {
  NAvatar,
  NButton,
  NCard,
  NEmpty,
  NGrid,
  NGridItem,
  NImage,
  NSpin,
  NTag,
  useMessage
} from 'naive-ui';
import { fetchGetBazaarList, fetchInstallApp } from '@/service/api/bazaar';

defineOptions({ name: 'FineWorks' });

const message = useMessage();

// 状态
const loading = ref(false);

// 数据
const boutiqueList = ref<AppItem[]>([]);
const recommendList = ref<AppItem[]>([]);

// 图片基础URL
const imgUrl = '/api';

// 接口类型
interface AppItem {
  id: number;
  appName: string;
  appGroupName: string;
  appNoun: string;
  webIcon: string;
  price: number | null;
  twoLevelApp: boolean;
  createTime: string;
}

// 方法
async function loadBoutiqueApps() {
  loading.value = true;
  try {
    const res = await fetchGetBazaarList({
      pageNo: 1,
      pageSize: 8,
      boutique: '1'
    });
    if (res.code === 200) {
      boutiqueList.value = res.data || [];
    }
  } catch {
    message.error('加载精品应用失败');
  } finally {
    loading.value = false;
  }
}

async function loadRecommendApps() {
  try {
    const res = await fetchGetBazaarList({
      pageNo: 1,
      pageSize: 8,
      recommend: '1'
    });
    if (res.code === 200) {
      recommendList.value = res.data || [];
    }
  } catch {
    message.error('加载推荐应用失败');
  }
}

function showAppDetails(id: number) {
  window.open(`/design-entry/bazaar-detail?id=${id}`, '_blank');
}

async function handleInstall(app: AppItem) {
  try {
    const res = await fetchInstallApp({ appId: app.id });
    if (res.code === 200) {
      message.success('安装成功');
    } else {
      message.error(res.msg || '安装失败');
    }
  } catch {
    message.error('安装失败');
  }
}

function formatDate(dateStr: string): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

// 生命周期
onMounted(() => {
  loadBoutiqueApps();
  loadRecommendApps();
});
</script>

<template>
  <div class="fine-works-container">
    <!-- 精品应用 -->
    <NCard :bordered="false" class="mb-4">
      <template #header>
        <div class="section-header">
          <n-icon aria-hidden="true"><i class="i-material-symbols:star" /></n-icon>
          <span class="section-title">精品应用</span>
        </div>
      </template>
      <NSpin :show="loading">
        <NGrid v-if="boutiqueList.length > 0" :cols="4" :x-gap="20" :y-gap="20" item-responsive>
          <NGridItem v-for="app in boutiqueList" :key="app.id">
            <NCard class="app-card" hoverable @click="showAppDetails(app.id)">
              <div class="app-content">
                <NAvatar :src="imgUrl + app.webIcon" :size="64" round class="app-icon" />
                <div class="app-badge">
                  <NTag type="warning" size="small">精品</NTag>
                </div>
              </div>
              <div class="app-info">
                <div class="app-name" :title="app.appName">{{ app.appName }}</div>
                <div class="app-meta">
                  <NTag size="small" type="default">{{ app.appGroupName }}</NTag>
                  <span class="app-date">{{ formatDate(app.createTime) }}</span>
                </div>
                <div class="app-desc">{{ app.appNoun }}</div>
              </div>
              <div class="app-actions" @click.stop>
                <NButton
                  v-if="app.twoLevelApp"
                  type="success"
                  size="small"
                  disabled
                >
                  已安装
                </NButton>
                <NButton v-else type="primary" size="small" @click="handleInstall(app)">
                  安装
                </NButton>
              </div>
            </NCard>
          </NGridItem>
        </NGrid>
        <NEmpty v-else description="暂无精品应用" />
      </NSpin>
    </NCard>

    <!-- 小编推荐 -->
    <NCard :bordered="false">
      <template #header>
        <div class="section-header">
          <n-icon aria-hidden="true"><i class="i-material-symbols:recommend" /></n-icon>
          <span class="section-title">小编推荐</span>
        </div>
      </template>
      <NSpin :show="loading">
        <NGrid v-if="recommendList.length > 0" :cols="4" :x-gap="20" :y-gap="20" item-responsive>
          <NGridItem v-for="app in recommendList" :key="app.id">
            <NCard class="app-card" hoverable @click="showAppDetails(app.id)">
              <div class="app-content">
                <NAvatar :src="imgUrl + app.webIcon" :size="64" round class="app-icon" />
                <div class="app-badge">
                  <NTag type="info" size="small">推荐</NTag>
                </div>
              </div>
              <div class="app-info">
                <div class="app-name" :title="app.appName">{{ app.appName }}</div>
                <div class="app-meta">
                  <NTag size="small" type="default">{{ app.appGroupName }}</NTag>
                  <span class="app-date">{{ formatDate(app.createTime) }}</span>
                </div>
                <div class="app-desc">{{ app.appNoun }}</div>
              </div>
              <div class="app-actions" @click.stop>
                <NButton
                  v-if="app.twoLevelApp"
                  type="success"
                  size="small"
                  disabled
                >
                  已安装
                </NButton>
                <NButton v-else type="primary" size="small" @click="handleInstall(app)">
                  安装
                </NButton>
              </div>
            </NCard>
          </NGridItem>
        </NGrid>
        <NEmpty v-else description="暂无推荐应用" />
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped lang="scss">
.fine-works-container {
  padding: 16px;
  max-width: 1440px;
  margin: 0 auto;
}

.mb-4 {
  margin-bottom: 16px;
}

.section-header {
  display: flex;
  align-items: center;
  gap: 8px;

  .section-title {
    font-size: 18px;
    font-weight: 600;
    color: #333;
  }
}

.app-card {
  cursor: pointer;
  border-radius: 12px;
  transition: all 0.3s;

  &:hover {
    transform: translateY(-4px);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.1);
  }

  :deep(.n-card__content) {
    padding: 16px;
  }
}

.app-content {
  position: relative;
  display: flex;
  justify-content: center;
  margin-bottom: 16px;

  .app-icon {
    border: 2px solid #f0f0f0;
  }

  .app-badge {
    position: absolute;
    top: 0;
    right: 0;
  }
}

.app-info {
  .app-name {
    font-size: 16px;
    font-weight: 600;
    color: #34365f;
    text-align: center;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    margin-bottom: 8px;
  }

  .app-meta {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    margin-bottom: 12px;

    .app-date {
      font-size: 12px;
      color: #85888f;
    }
  }

  .app-desc {
    font-size: 14px;
    color: #666;
    text-align: center;
    overflow: hidden;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-height: 1.5;
    min-height: 42px;
  }
}

.app-actions {
  display: flex;
  justify-content: center;
  margin-top: 12px;
}
</style>
