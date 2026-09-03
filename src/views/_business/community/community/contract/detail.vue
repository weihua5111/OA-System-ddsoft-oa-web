<script setup lang="ts">
import { getLocale } from '@/utils/format';
/**
 * 合同详情页面
 * @author chenweihua
 */
import { ref, reactive, onMounted, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';

function formatNumber(value: number | undefined | null): string {
  if (value === undefined || value === null) return '-';
  return value.toLocaleString(getLocale());
}
import {
  NCard,
  NGrid,
  NGi,
  NDescriptions,
  NDescriptionsItem,
  NTag,
  NButton,
  NSpace,
  NIcon,
  NSpin,
  NTabs,
  NTabPane,
  NTimeline,
  NTimelineItem,
  NAlert,
  NEmpty,
  NDivider,
  NImage,
  NImageGroup,
  useMessage,
  useDialog
} from 'naive-ui';
import {
  TrashOutline,
  CreateOutline,
  DownloadOutline,
  CalendarOutline,
  BusinessOutline,
  ArrowBackOutline
} from '@vicons/ionicons5';;;
import {
  fetchContractDetail,
  fetchContractDelete,
  fetchContractSubmit,
  type CommunityContract
} from '@/service/api/community';

defineOptions({ name: 'CommunityContractDetail' });

const route = useRoute();
const router = useRouter();
const message = useMessage();
const dialog = useDialog();

const loading = ref(false);
const contractData = ref<CommunityContract | null>(null);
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
    contractData.value = await fetchContractDetail(id);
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
        await fetchContractDelete(route.params.id as string);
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
      <div class="flex justify-between items-center">
        <NSpace>
          <NButton @click="goBack">
            <template #icon><NIcon aria-hidden="true"><ArrowBackOutline /></NIcon></template>
            返回
          </NButton>
          <NDivider vertical />
          <span class="text-14px text-gray-500">合同详情</span>
        </NSpace>
        <NSpace>
          <NButton @click="handleExport">
            <template #icon><NIcon aria-hidden="true"><DownloadOutline /></NIcon></template>
            导出
          </NButton>
          <NButton v-if="contractData?.status === 'draft'" type="primary" :loading="submitting" @click="handleSubmit">
            提交审批
          </NButton>
          <NButton type="warning" @click="goEdit">
            <template #icon><NIcon aria-hidden="true"><CreateOutline /></NIcon></template>
            编辑
          </NButton>
          <NButton type="error" @click="handleDelete">
            <template #icon><NIcon aria-hidden="true"><TrashOutline /></NIcon></template>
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
              <NDescriptions-item label="合同名称">
                <span class="font-bold text-16px">{{ contractData.name }}</span>
              </NDescriptions-item>
            </NGi>
            <NGi>
              <NDescriptions-item label="合同编号">
                {{ contractData.contractNo || '-' }}
              </NDescriptions-item>
            </NGi>
            <NGi>
              <NDescriptions-item label="合同状态">
                <NTag :type="statusType as any">{{ statusLabel }}</NTag>
              </NDescriptions-item>
            </NGi>
            <NGi>
              <NDescriptions-item label="合同金额">
                <span class="font-bold text-18px text-primary">
                  ¥{{ formatNumber(contractData.amount || 0) }}
                </span>
              </NDescriptions-item>
            </NGi>
            <NGi>
              <NDescriptions-item label="付款类型">
                <NTag :type="contractData.paymentType === '1' ? 'success' : 'warning'" size="small">
                  {{ paymentTypeLabel }}
                </NTag>
              </NDescriptions-item>
            </NGi>
            <NGi>
              <NDescriptions-item label="合同类型">
                {{ contractTypeLabel }}
              </NDescriptions-item>
            </NGi>
          </NGrid>
        </NCard>

        <!-- 甲乙方信息 -->
        <NCard title="甲乙方信息" class="mb-16px">
          <NGrid :cols="2" :x-gap="24">
            <NGi>
              <div class="p-16px bg-gray-50 rounded-8px">
                <div class="flex items-center mb-8px">
                  <NIcon aria-hidden="true"><BusinessOutline /></NIcon>
                  <span class="text-14px text-gray-500">甲方</span>
                </div>
                <div class="text-16px font-medium">{{ contractData.partyA || '-' }}</div>
              </div>
            </NGi>
            <NGi>
              <div class="p-16px bg-gray-50 rounded-8px">
                <div class="flex items-center mb-8px">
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
              <NDescriptions-item label="签订日期">
                <div class="flex items-center">
                  <NIcon aria-hidden="true"><CalendarOutline /></NIcon>
                  {{ contractData.signDate?.substring(0, 10) || '-' }}
                </div>
              </NDescriptions-item>
            </NGi>
            <NGi>
              <NDescriptions-item label="开始日期">
                <div class="flex items-center">
                  <NIcon aria-hidden="true"><CalendarOutline /></NIcon>
                  {{ contractData.startDate?.substring(0, 10) || '-' }}
                </div>
              </NDescriptions-item>
            </NGi>
            <NGi>
              <NDescriptions-item label="到期日期">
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
              </NDescriptions-item>
            </NGi>
          </NGrid>
        </NCard>

        <!-- 人员信息 -->
        <NCard title="人员信息" class="mb-16px">
          <NGrid :cols="3" :x-gap="24">
            <NGi>
              <NDescriptions-item label="负责人">
                <NSpace>
                  <NTag
                    v-for="person in (contractData.responsiblePersons || [])"
                    :key="person"
                    size="small"
                  >
                    {{ person }}
                  </NTag>
                  <span v-if="!contractData.responsiblePersons?.length" class="text-gray-400">-</span>
                </NSpace>
              </NDescriptions-item>
            </NGi>
            <NGi>
              <NDescriptions-item label="参与人">
                <NSpace>
                  <NTag
                    v-for="person in (contractData.members || [])"
                    :key="person"
                    size="small"
                    type="info"
                  >
                    {{ person }}
                  </NTag>
                  <span v-if="!contractData.members?.length" class="text-gray-400">-</span>
                </NSpace>
              </NDescriptions-item>
            </NGi>
            <NGi>
              <NDescriptions-item label="抄送人">
                <NSpace>
                  <NTag
                    v-for="person in (contractData.copyPersons || [])"
                    :key="person"
                    size="small"
                    type="default"
                  >
                    {{ person }}
                  </NTag>
                  <span v-if="!contractData.copyPersons?.length" class="text-gray-400">-</span>
                </NSpace>
              </NDescriptions-item>
            </NGi>
          </NGrid>
        </NCard>

        <!-- 备注信息 -->
        <NCard title="备注信息" class="mb-16px">
          <div class="text-14px whitespace-pre-wrap">{{ contractData.remark || '暂无备注' }}</div>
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
