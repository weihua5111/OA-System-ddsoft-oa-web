<script setup lang="ts">
/**
 * 服务详情页面 - ServiceDetail.vue
 * 支持服务专题详情展示，包括服务基本信息、评价、工单、咨询等功能
 * @author chenweihua
 */
import { ref, computed, onMounted, h } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NForm,
  NFormItem,
  NGrid,
  NGi,
  NIcon,
  NInput,
  NMessageProvider,
  NSpace,
  NSplit,
  NTabs,
  NTabPane,
  NText,
  useMessage,
  useDialog
} from 'naive-ui';
import {
  fetchServiceDetail,
  fetchServiceSpecialById,
  fetchServiceBaseInfo,
  toggleFavorite,
  checkFavoriteStatus,
  applyForService,
  getServiceShareUrl
} from '@/service/api/modules/service';
import type {
  ServiceSpecialDTO,
  ServiceBaseInfo,
  ServiceDetailTabType
} from './types';
import TopHeader from './components/TopHeader.vue';
import LeftNav from './components/LeftNav.vue';
import CarouselBanner from './components/CarouselBanner.vue';
import ServiceIntroduction from './components/ServiceIntroduction.vue';
import ServiceReviews from './components/ServiceReviews.vue';
import ServiceWorkOrders from './components/ServiceWorkOrders.vue';
import ServiceConsult from './components/ServiceConsult.vue';

defineOptions({
  name: 'ServiceDetail'
});

interface Props {
  id?: string | number;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  close: [];
  success: [];
}>();

const route = useRoute();
const router = useRouter();
const message = useMessage();
const dialog = useDialog();

const loading = ref(false);
const detailData = ref<ServiceSpecialDTO | null>(null);
const serviceInfo = ref<ServiceBaseInfo | null>(null);
const activeTab = ref<ServiceDetailTabType>('intro');
const isFavorite = ref(false);
const applyDrawerVisible = ref(false);
const submitting = ref(false);

// 收藏/分享操作区域
const actionLoading = ref(false);

// 申请表单
const applyForm = ref({
  name: '',
  phone: '',
  description: '',
  expectDate: ''
});

// 获取服务ID
const serviceId = computed(() => {
  return props.id || route.query.id;
});

// 头部设置
const headSetting = computed(() => {
  if (!detailData.value?.headType) return [];
  try {
    return JSON.parse(detailData.value.headType);
  } catch {
    return [];
  }
});

// Tab设置
const tabSetting = computed(() => {
  if (!detailData.value?.tabType) return [];
  try {
    return JSON.parse(detailData.value.tabType);
  } catch {
    return [];
  }
});

// 右区设置
const rightSetting = computed(() => {
  if (!detailData.value?.rightType) return [];
  try {
    return JSON.parse(detailData.value.rightType);
  } catch {
    return [];
  }
});

// 背景样式
const backgroundStyle = computed(() => {
  if (!detailData.value) return '';
  if (detailData.value.backgroundType === '0') {
    if (detailData.value.gradient) {
      try {
        const gradient = JSON.parse(detailData.value.gradient);
        return gradient.style || '';
      } catch {
        return '';
      }
    }
    return '';
  } else {
    return detailData.value.comprehensiveImage
      ? `url(${detailData.value.comprehensiveImage})`
      : '';
  }
});

// 头部背景样式
const headBackgroundStyle = computed(() => {
  if (!detailData.value) return '';
  if (detailData.value.headBackgroundType === '0') {
    if (detailData.value.headGradient) {
      try {
        const gradient = JSON.parse(detailData.value.headGradient);
        return gradient.style || '';
      } catch {
        return '';
      }
    }
    return '';
  } else {
    return detailData.value.headImage
      ? `url(${detailData.value.headImage})`
      : '';
  }
});

// 右侧按钮列表
interface ServiceBtn {
  id?: string;
  name?: string;
  url?: string;
  icon?: string;
  [key: string]: unknown;
}

const rightBtnList = computed(() => {
  const btns: ServiceBtn[] = [];
  rightSetting.value.forEach((item) => {
    if (item && typeof item === 'object') {
      const btnList = item.btnList as ServiceBtn[] | undefined;
      btnList?.forEach((btn: ServiceBtn) => {
        btns.push(btn);
      });
    }
  });
  return btns;
});

// Tab选项卡配置
const detailTabs = [
  { name: 'intro', label: '服务介绍', icon: 'icon-material-symbols-info-outline' },
  { name: 'reviews', label: '服务评价', icon: 'icon-material-symbols-star-outline' },
  { name: 'workorders', label: '服务工单', icon: 'icon-material-symbols-task-alt' },
  { name: 'consult', label: '服务咨询', icon: 'icon-material-symbols-chat-bubble-outline' }
];

async function loadData() {
  if (!serviceId.value) return;
  loading.value = true;
  try {
    // 加载专题配置数据
    const res = await fetchServiceDetail(serviceId.value);
    if (res.data && res.data.length > 0) {
      detailData.value = res.data[0];
    } else {
      const detailRes = await fetchServiceSpecialById(serviceId.value);
      if (detailRes.data) {
        detailData.value = detailRes.data;
      }
    }

    // 加载服务基本信息
    try {
      const infoRes = await fetchServiceBaseInfo(serviceId.value);
      if (infoRes.data) {
        serviceInfo.value = infoRes.data;
      }
    } catch {
      // 服务基本信息接口可能不存在，使用专题数据
      serviceInfo.value = {
        id: serviceId.value as number,
        name: detailData.value?.comprehensiveName,
        categoryName: detailData.value?.comprehensiveColumnName
      };
    }

    // 检查收藏状态
    checkFavorite();
  } catch (error) {
    console.error('Failed to load service detail', error);
    message.error('加载服务详情失败');
  } finally {
    loading.value = false;
  }
}

async function checkFavorite() {
  if (!serviceId.value) return;
  try {
    const res = await checkFavoriteStatus(serviceId.value);
    isFavorite.value = res.data || false;
  } catch {
    isFavorite.value = false;
  }
}

async function handleToggleFavorite() {
  if (!serviceId.value) return;
  actionLoading.value = true;
  try {
    await toggleFavorite({
      serviceId: serviceId.value,
      type: isFavorite.value ? 'remove' : 'add'
    });
    isFavorite.value = !isFavorite.value;
    message.success(isFavorite.value ? '收藏成功' : '取消收藏成功');
  } catch (error) {
    console.error('Failed to toggle favorite', error);
    message.error('操作失败');
  } finally {
    actionLoading.value = false;
  }
}

async function handleShare() {
  if (!serviceId.value) return;
  try {
    const res = await getServiceShareUrl(serviceId.value);
    const shareUrl = res.data || `${window.location.origin}/service/${serviceId.value}`;
    navigator.clipboard.writeText(shareUrl).then(() => {
      message.success('分享链接已复制到剪贴板');
    }).catch(() => {
      message.error('复制失败');
    });
  } catch (error) {
    console.error('Failed to get share url', error);
    message.error('获取分享链接失败');
  }
}

function handleApply() {
  applyForm.value = { name: '', phone: '', description: '', expectDate: '' };
  applyDrawerVisible.value = true;
}

async function handleSubmitApply() {
  if (!serviceId.value) return;
  if (!applyForm.value.name.trim() || !applyForm.value.description.trim()) {
    message.warning('请填写必填信息');
    return;
  }
  submitting.value = true;
  try {
    await applyForService({
      serviceId: serviceId.value,
      name: applyForm.value.name,
      phone: applyForm.value.phone,
      description: applyForm.value.description,
      expectDate: applyForm.value.expectDate
    });
    message.success('申请提交成功');
    applyDrawerVisible.value = false;
    emit('success');
  } catch (error) {
    console.error('Failed to submit apply', error);
    message.error('申请提交失败');
  } finally {
    submitting.value = false;
  }
}

function handleAppClick(appId: string) {
  console.log('App clicked:', appId);
}

function handleBack() {
  if (window.history.length > 1) {
    router.back();
  } else {
    router.push('/service/list');
  }
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <div
    class="service-detail"
    :style="{
      background: backgroundStyle,
      backgroundSize: 'cover',
      minHeight: 'calc(100vh - 200px)'
    }"
  >
    <!-- 顶部导航 -->
    <TopHeader
      v-if="headSetting.length > 0"
      :head-setting="headSetting"
      :head-title="detailData?.headTitle"
      :head-color="detailData?.headColor"
      :head-content="detailData?.headContent"
      :head-background-style="headBackgroundStyle"
      @app-click="handleAppClick"
    />

    <!-- 主内容区域 -->
    <div class="detail-content">
      <NGrid :cols="detailData?.showRight === '1' ? 3 : 2" :x-gap="16">
        <!-- 左侧详情区域 -->
        <NGi :span="detailData?.showRight === '1' ? 16 : 24">
          <NCard :bordered="false" class="detail-card">
            <!-- 操作栏 -->
            <div class="detail-toolbar">
              <NSpace>
                <NButton quaternary @click="handleBack">
                  <template #icon>
                    <NIcon aria-hidden="true"><icon-material-symbols-arrow-back /></NIcon>
                  </template>
                  返回
                </NButton>
              </NSpace>
              <NSpace>
                <NButton
                  :type="isFavorite ? 'warning' : 'default'"
                  :loading="actionLoading"
                  @click="handleToggleFavorite"
                >
                  <template #icon>
                    <NIcon aria-hidden="true">
                      <icon-material-symbols-favorite v-if="isFavorite" />
                      <icon-material-symbols-favorite-outline v-else />
                    </NIcon>
                  </template>
                  {{ isFavorite ? '已收藏' : '收藏' }}
                </NButton>
                <NButton @click="handleShare">
                  <template #icon>
                    <NIcon aria-hidden="true"><icon-material-symbols-share /></NIcon>
                  </template>
                  分享
                </NButton>
              </NSpace>
            </div>

            <!-- 服务详情Tab -->
            <NTabs v-model:value="activeTab" type="line" animated>
              <NTabPane
                v-for="tab in detailTabs"
                :key="tab.name"
                :name="tab.name"
                :tab="tab.label"
              >
                <!-- 服务介绍 -->
                <ServiceIntroduction
                  v-if="tab.name === 'intro'"
                  :service-info="serviceInfo"
                  @apply="handleApply"
                />

                <!-- 服务评价 -->
                <ServiceReviews
                  v-else-if="tab.name === 'reviews'"
                  :service-id="serviceId"
                />

                <!-- 服务工单 -->
                <ServiceWorkOrders
                  v-else-if="tab.name === 'workorders'"
                  :service-id="serviceId"
                />

                <!-- 服务咨询 -->
                <ServiceConsult
                  v-else-if="tab.name === 'consult'"
                  :service-id="serviceId"
                />
              </NTabPane>
            </NTabs>
          </NCard>
        </NGi>

        <!-- 右侧区域 -->
        <NGi v-if="detailData?.showRight === '1'" :span="8">
          <NCard
            v-for="(item, index) in rightSetting"
            :key="index"
            :title="item.title"
            :bordered="false"
            class="right-card"
          >
            <div v-html="item.content"></div>
            <CarouselBanner
              v-if="item.btnList && item.btnList.length > 0"
              :list="item.btnList"
              @app-click="handleAppClick"
            />
          </NCard>
        </NGi>
      </NGrid>
    </div>

    <!-- 申请服务抽屉 -->
    <NDrawer v-model:show="applyDrawerVisible" :width="500" placement="right">
      <NDrawerContent title="申请服务" closable>
        <NForm :model="applyForm" label-placement="top">
          <NFormItem label="姓名" required>
            <NInput
              v-model:value="applyForm.name"
              placeholder="请输入您的姓名"
              :maxlength="50"
            />
          </NFormItem>
          <NFormItem label="联系电话">
            <NInput
              v-model:value="applyForm.phone"
              placeholder="请输入您的联系电话"
              :maxlength="20"
            />
          </NFormItem>
          <NFormItem label="期望服务时间">
            <NInput
              v-model:value="applyForm.expectDate"
              placeholder="请输入期望的服务时间"
              :maxlength="100"
            />
          </NFormItem>
          <NFormItem label="申请说明" required>
            <NInput
              v-model:value="applyForm.description"
              type="textarea"
              placeholder="请详细描述您的服务需求..."
              :rows="5"
              :maxlength="500"
              show-count
            />
          </NFormItem>
        </NForm>
        <template #footer>
          <NSpace justify="end">
            <NButton @click="applyDrawerVisible = false">取消</NButton>
            <NButton
              type="primary"
              :loading="submitting"
              :disabled="!applyForm.name.trim() || !applyForm.description.trim()"
              @click="handleSubmitApply"
            >
              提交申请
            </NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped lang="scss">
.service-detail {
  border-radius: 12px;
  padding: 16px;
  overflow: hidden;
}

.detail-content {
  margin-top: 16px;
}

.detail-card {
  border-radius: 12px;
}

.detail-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid #f0f0f0;
}

.right-card {
  margin-bottom: 16px;
  border-radius: 12px;
}
</style>
