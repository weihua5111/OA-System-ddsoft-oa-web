<script setup lang="ts">
/**
 * 合同详情页面
 * @author chenweihua
 */
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NAlert,
  NButton,
  NCard,
  NDescriptions,
  NDescriptionsItem,
  NDivider,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NImage,
  NImageGroup,
  NSpace,
  NSpin,
  NTabPane,
  NTabs,
  NTag,
  NTimeline,
  NTimelineItem,
  useDialog,
  useMessage
} from 'naive-ui';
import {
  ArrowBackOutline,
  BusinessOutline,
  CalendarOutline,
  CreateOutline,
  DownloadOutline,
  TrashOutline
} from '@vicons/ionicons5';
import { fetchContractDelete, fetchContractDetail } from '@/service/api/community';
import { request } from '@/service/request';
import type { ContractDetail } from '@/service/api/contract-types';
import { getLocale } from '@/utils/format';

// 20261226 p04：service 层未导出 CommunityContract 类型与 fetchContractSubmit。
// 视图侧在 contract-types.ContractDetail 上补齐社区页面使用的扩展字段；
// 提交审批按 /oa/contract/submit 约定补类型化适配，契约待 service/后端确认。
interface CommunityContractDetail extends ContractDetail {
  startDate?: string;
  responsiblePersons?: string[];
  members?: string[];
  copyPersons?: string[];
  attachmentUrls?: string[];
}

async function fetchContractSubmit(id: string | number) {
  const { error } = await request<void>({ url: `/oa/contract/submit/${id}`, method: 'post' });
  if (error) throw error;
}

function formatNumber(value: number | undefined | null): string {
  if (value === undefined || value === null) return '-';
  return value.toLocaleString(getLocale());
}

defineOptions({ name: 'CommunityContractDetail' });

const route = useRoute();
const router = useRouter();
const message = useMessage();
const dialog = useDialog();

const loading = ref(false);
const contractData = ref<CommunityContractDetail | null>(null);
const submitting = ref(false);

// 计算合同状态样式
const statusType = computed(() => {
  const map: Record<string, string> = {
    draft: 'default',
    active: 'success',
    completed: 'info',
    terminated: 'warning'
  };
  return map[contractData.value?.status || ''] || 'default';
});

const statusLabel = computed(() => {
  const map: Record<string, string> = {
    draft: '草稿',
    active: '履约中',
    completed: '已完成',
    terminated: '已终止'
  };
  return map[contractData.value?.status || ''] || contractData.value?.status || '未知';
});

// 计算付款类型
const paymentTypeLabel = computed(() => {
  const map: Record<string, string> = {
    '1': '收款',
    '2': '付款'
  };
  return map[contractData.value?.paymentType || ''] || contractData.value?.paymentType || '-';
});

// 计算合同类型
const contractTypeLabel = computed(() => {
  const map: Record<string, string> = {
    '1': '正式合同',
    '2': '临时合同',
    '3': '编外合同'
  };
  return map[contractData.value?.type || ''] || contractData.value?.type || '-';
});

// 计算剩余天数
const daysLeft = computed(() => {
  if (!contractData.value?.endDate) return null;
  const end = new Date(contractData.value.endDate);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);
  return Math.ceil((end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
});

// 加载详情
async function loadDetail() {
  const id = route.params.id as string;
  if (!id) {
    message.error('缺少合同ID');
    router.back();
    return;
  }
  loading.value = true;
  try {
    const { data, error } = await fetchContractDetail(id);
    if (error || !data) throw error ?? new Error('合同详情加载失败');
    contractData.value = data as unknown as CommunityContractDetail;
  } catch (e) {
    message.error('加载合同详情失败');
  } finally {
    loading.value = false;
  }
}

// 返回列表
function goBack() {
  router.back();
}

// 跳转到编辑
function goEdit() {
  router.push({ path: `/community/contract/edit/${route.params.id}` });
}

// 提交审批
function handleSubmit() {
  dialog.warning({
    title: '确认提交',
    content: '确定要提交该合同进行审批吗？',
    positiveText: '确认提交',
    negativeText: '取消',
    onPositiveClick: async () => {
      submitting.value = true;
      try {
        await fetchContractSubmit(route.params.id as string);
        message.success('提交成功');
        loadDetail();
      } catch (e: any) {
        message.error(e.message || '提交失败');
      } finally {
        submitting.value = false;
      }
    }
  });
}

// 删除合同
function handleDelete() {
  dialog.warning({
    title: '确认删除',
    content: '确定要删除该合同吗？删除后不可恢复。',
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        const { error } = await fetchContractDelete(route.params.id as string);
        if (error) throw error;
        message.success('删除成功');
        router.push({ path: '/community/contract/list' });
      } catch (e: any) {
        message.error(e.message || '删除失败');
      }
    }
  });
}

// 导出合同
function handleExport() {
  message.info('导出功能开发中');
}

onMounted(() => {
  loadDetail();
});

const formatAbs = (value: number) => {
  return Math.abs(value);
};
</script>

<template>
  <div class="community-contract-detail p-16px">
    <!-- 操作栏 -->
    <NCard class="mb-16px">
      <div class="flex items-center justify-between">
        <NSpace>
          <NButton @click="goBack">
            <template #icon>
              <NIcon aria-hidden="true"><ArrowBackOutline /></NIcon>
            </template>
            返回
          </NButton>
          <NDivider vertical />
          <span class="text-14px text-gray-500">合同详情</span>
        </NSpace>
        <NSpace>
          <NButton @click="handleExport">
            <template #icon>
              <NIcon aria-hidden="true"><DownloadOutline /></NIcon>
            </template>
            导出
          </NButton>
          <NButton v-if="contractData?.status === 'draft'" type="primary" :loading="submitting" @click="handleSubmit">
            提交审批
          </NButton>
          <NButton type="warning" @click="goEdit">
            <template #icon>
              <NIcon aria-hidden="true"><CreateOutline /></NIcon>
            </template>
            编辑
          </NButton>
          <NButton type="error" @click="handleDelete">
            <template #icon>
              <NIcon aria-hidden="true"><TrashOutline /></NIcon>
            </template>
            删除
          </NButton>
        </NSpace>
      </div>
    </NCard>

    <NSpin :show="loading">
      <template v-if="contractData">
        <!-- 基本信息 -->
        <NCard title="基本信息" class="mb-16px">
          <NGrid :cols="2" :x-gap="24">
            <NGi>
              <NDescriptionsItem label="合同名称">
                <span class="text-16px font-bold">{{ contractData.name }}</span>
              </NDescriptionsItem>
            </NGi>
            <NGi>
              <NDescriptionsItem label="合同编号">
                {{ contractData.contractNo || '-' }}
              </NDescriptionsItem>
            </NGi>
            <NGi>
              <NDescriptionsItem label="合同状态">
                <NTag :type="statusType as any">{{ statusLabel }}</NTag>
              </NDescriptionsItem>
            </NGi>
            <NGi>
              <NDescriptionsItem label="合同金额">
                <span class="text-18px text-primary font-bold">¥{{ formatNumber(contractData.amount || 0) }}</span>
              </NDescriptionsItem>
            </NGi>
            <NGi>
              <NDescriptionsItem label="付款类型">
                <NTag :type="contractData.paymentType === '1' ? 'success' : 'warning'" size="small">
                  {{ paymentTypeLabel }}
                </NTag>
              </NDescriptionsItem>
            </NGi>
            <NGi>
              <NDescriptionsItem label="合同类型">
                {{ contractTypeLabel }}
              </NDescriptionsItem>
            </NGi>
          </NGrid>
        </NCard>

        <!-- 甲乙方信息 -->
        <NCard title="甲乙方信息" class="mb-16px">
          <NGrid :cols="2" :x-gap="24">
            <NGi>
              <div class="rounded-8px bg-gray-50 p-16px">
                <div class="mb-8px flex items-center">
                  <NIcon aria-hidden="true"><BusinessOutline /></NIcon>
                  <span class="text-14px text-gray-500">甲方</span>
                </div>
                <div class="text-16px font-medium">{{ contractData.partyA || '-' }}</div>
              </div>
            </NGi>
            <NGi>
              <div class="rounded-8px bg-gray-50 p-16px">
                <div class="mb-8px flex items-center">
                  <NIcon aria-hidden="true"><BusinessOutline /></NIcon>
                  <span class="text-14px text-gray-500">乙方</span>
                </div>
                <div class="text-16px font-medium">{{ contractData.partyB || '-' }}</div>
              </div>
            </NGi>
          </NGrid>
        </NCard>

        <!-- 日期信息 -->
        <NCard title="日期信息" class="mb-16px">
          <NGrid :cols="3" :x-gap="24">
            <NGi>
              <NDescriptionsItem label="签订日期">
                <div class="flex items-center">
                  <NIcon aria-hidden="true"><CalendarOutline /></NIcon>
                  {{ contractData.signDate?.substring(0, 10) || '-' }}
                </div>
              </NDescriptionsItem>
            </NGi>
            <NGi>
              <NDescriptionsItem label="开始日期">
                <div class="flex items-center">
                  <NIcon aria-hidden="true"><CalendarOutline /></NIcon>
                  {{ contractData.startDate?.substring(0, 10) || '-' }}
                </div>
              </NDescriptionsItem>
            </NGi>
            <NGi>
              <NDescriptionsItem label="到期日期">
                <div class="flex items-center">
                  <NIcon aria-hidden="true"><CalendarOutline /></NIcon>
                  {{ contractData.endDate?.substring(0, 10) || '-' }}
                  <NTag
                    v-if="daysLeft !== null"
                    :type="daysLeft < 0 ? 'error' : daysLeft <= 30 ? 'warning' : 'success'"
                    size="small"
                    class="ml-8px"
                  >
                    {{ daysLeft < 0 ? `已逾期${formatAbs(daysLeft)}天` : `剩余${daysLeft}天` }}
                  </NTag>
                </div>
              </NDescriptionsItem>
            </NGi>
          </NGrid>
        </NCard>

        <!-- 人员信息 -->
        <NCard title="人员信息" class="mb-16px">
          <NGrid :cols="3" :x-gap="24">
            <NGi>
              <NDescriptionsItem label="负责人">
                <NSpace>
                  <NTag v-for="person in contractData.responsiblePersons || []" :key="person" size="small">
                    {{ person }}
                  </NTag>
                  <span v-if="!contractData.responsiblePersons?.length" class="text-gray-400">-</span>
                </NSpace>
              </NDescriptionsItem>
            </NGi>
            <NGi>
              <NDescriptionsItem label="参与人">
                <NSpace>
                  <NTag v-for="person in contractData.members || []" :key="person" size="small" type="info">
                    {{ person }}
                  </NTag>
                  <span v-if="!contractData.members?.length" class="text-gray-400">-</span>
                </NSpace>
              </NDescriptionsItem>
            </NGi>
            <NGi>
              <NDescriptionsItem label="抄送人">
                <NSpace>
                  <NTag v-for="person in contractData.copyPersons || []" :key="person" size="small" type="default">
                    {{ person }}
                  </NTag>
                  <span v-if="!contractData.copyPersons?.length" class="text-gray-400">-</span>
                </NSpace>
              </NDescriptionsItem>
            </NGi>
          </NGrid>
        </NCard>

        <!-- 备注信息 -->
        <NCard title="备注信息" class="mb-16px">
          <div class="whitespace-pre-wrap text-14px">{{ contractData.remark || '暂无备注' }}</div>
        </NCard>

        <!-- 附件信息 -->
        <NCard v-if="contractData.attachmentUrls?.length" title="附件信息">
          <NImageGroup>
            <NSpace>
              <NImage
                v-for="(url, index) in contractData.attachmentUrls"
                :key="index"
                :src="url"
                width="100"
                height="100"
                object-fit="cover"
                class="rounded-8px"
              />
            </NSpace>
          </NImageGroup>
        </NCard>
      </template>

      <NEmpty v-else description="未找到合同信息" />
    </NSpin>
  </div>
</template>

<style scoped lang="scss">
.community-contract-detail {
  background: var(--n-color);
  min-height: calc(100vh - 120px);
}
</style>
