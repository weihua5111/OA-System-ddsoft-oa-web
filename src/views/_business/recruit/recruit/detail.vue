<script setup lang="ts">
/**
 * 招聘管理 - 招聘详情页
 * @author chenweihua
 */
import { ref, reactive, onMounted, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type { RecruitPost, Resume } from '@/service/api/recruit';
import { fetchPublicRecruitDetail, fetchSubmitResume } from '@/service/api/recruit';
import { useLoading } from '@/hooks';
import { NCard, NSpace, NButton, NTag, NDescriptions, NDescriptionsItem, NDivider, NEmpty, NSpin, NModal, useMessage, useDialog } from 'naive-ui';

import { SvgIcon } from '@/components/common';
import { useI18n } from 'vue-i18n';
import { getLocale } from '@/utils/format';
import ResumeForm from './components/ResumeForm.vue';

defineOptions({ name: 'RecruitDetail' });

const route = useRoute();
const router = useRouter();
const { t } = useI18n();
const message = useMessage();
const dialog = useDialog();

/** 招聘详情数据 */
const recruitDetail = ref<RecruitPost | null>(null);

/** 加载状态 */
const { loading, startLoading, endLoading } = useLoading();

/** 简历投递弹窗 */
const showResumeModal = ref(false);

/** 表单提交加载状态 */
const submitLoading = ref(false);

/** 简历表单引用 */
const resumeFormRef = ref<InstanceType<typeof ResumeForm> | null>(null);

/** 获取岗位类型文本 */
function getPostTypeText(type?: string): string {
  switch (type) {
    case '1':
      return '全职';
    case '2':
      return '兼职';
    case '3':
      return '实习';
    default:
      return type || '';
  }
}

/** 获取岗位类型标签颜色 */
function getPostTypeTagType(type?: string): 'success' | 'warning' | 'info' {
  switch (type) {
    case '1':
      return 'success';
    case '2':
      return 'warning';
    case '3':
      return 'info';
    default:
      return 'info';
  }
}

/** 获取薪资显示文本 */
function getSalaryText(post: RecruitPost): string {
  const unit = post.salaryUnit === 'year' ? '/年' : '/月';
  if (post.salaryMin && post.salaryMax) {
    return `${post.salaryMin / 1000}K-${post.salaryMax / 1000}K${unit}`;
  } else if (post.salaryMin) {
    return `${post.salaryMin / 1000}K以上${unit}`;
  } else if (post.salaryMax) {
    return `${post.salaryMax / 1000}K以下${unit}`;
  }
  return '面议';
}

/** 获取招聘状态文本 */
function getStatusText(status?: number | string): string {
  switch (String(status)) {
    case '0':
      return '已下架';
    case '1':
      return '招聘中';
    case '2':
      return '已招满';
    default:
      return '未知';
  }
}

/** 获取招聘状态类型 */
function getStatusType(status?: number | string): 'success' | 'warning' | 'error' | 'info' {
  switch (String(status)) {
    case '1':
      return 'success';
    case '2':
      return 'warning';
    case '0':
      return 'error';
    default:
      return 'info';
  }
}

/** 加载详情数据 */
async function loadDetail() {
  const id = route.params.id as string;
  if (!id) {
    message.error('缺少岗位ID参数');
    router.back();
    return;
  }

  startLoading();
  try {
    const res = await fetchPublicRecruitDetail(id);
    if (res.code === 200 && res.data) {
      recruitDetail.value = res.data;
    } else {
      message.error(res.msg || '加载详情失败');
    }
  } catch (error) {
    console.error('加载招聘信息详情失败:', error);
    message.error('加载详情失败，请重试');
  } finally {
    endLoading();
  }
}

/** 投递简历 */
function handleApply() {
  showResumeModal.value = true;
}

/** 提交简历 */
async function handleSubmitResume(formData: Partial<Resume>) {
  if (!recruitDetail.value) return;

  submitLoading.value = true;
  try {
    const data: Partial<Resume> = {
      ...formData,
      targetPostId: recruitDetail.value.id,
      targetPostName: recruitDetail.value.postName
    };

    const res = await fetchSubmitResume(data);
    if (res.code === 200) {
      message.success('简历投递成功！');
      showResumeModal.value = false;
    } else {
      message.error(res.msg || '简历投递失败');
    }
  } catch (error) {
    console.error('提交简历失败:', error);
    message.error('提交失败，请重试');
  } finally {
    submitLoading.value = false;
  }
}

/** 返回列表 */
function handleBack() {
  router.push('/recruit');
}

/** 格式化日期 */
function formatDate(dateStr?: string): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  return date.toLocaleDateString(getLocale());
}

onMounted(() => {
  loadDetail();
});
</script>

<template>
  <div class="recruit-detail-container p-6">
    <!-- 返回按钮 -->
    <div class="mb-4">
      <NButton text @click="handleBack">
        <template #icon>
          <SvgIcon icon="carbon:arrow-left" />
        </template>
        {{ t('common.backToHome') }}
      </NButton>
    </div>

    <NSpin :show="loading">
      <div v-if="!loading && !recruitDetail" class="py-12">
        <NEmpty :description="t('recruit.notFound')" />
      </div>

      <NCard v-if="recruitDetail" :bordered="false">
        <!-- 岗位基本信息 -->
        <div class="mb-6">
          <div class="flex justify-between items-start mb-4">
            <div>
              <h1 class="text-2xl font-bold text-gray-800 mb-2">
                {{ recruitDetail.postName }}
              </h1>
              <NSpace>
                <NTag :type="getPostTypeTagType(recruitDetail.postType)" size="small">
                  {{ getPostTypeText(recruitDetail.postType) }}
                </NTag>
                <NTag :type="getStatusType(recruitDetail.status)" size="small">
                  {{ getStatusText(recruitDetail.status) }}
                </NTag>
              </NSpace>
            </div>
            <div class="text-right">
              <div class="salary text-2xl font-bold text-red-500 mb-2">
                {{ getSalaryText(recruitDetail) }}
              </div>
              <div class="text-sm text-gray-500">
                {{ t('recruit.recruitNum') }}: {{ recruitDetail.recruitNum || 0 }}人
              </div>
            </div>
          </div>

          <!-- 快速信息 -->
          <NGrid :cols="4" :x-gap="24" :y-gap="12" class="quick-info mb-4">
            <NGi v-if="recruitDetail.workAddress">
              <div class="flex items-center text-gray-600">
                <SvgIcon icon="carbon:location" class="mr-2 text-gray-400" />
                <span>{{ recruitDetail.workAddress }}</span>
              </div>
            </NGi>
            <NGi v-if="recruitDetail.education">
              <div class="flex items-center text-gray-600">
                <SvgIcon icon="carbon:education" class="mr-2 text-gray-400" />
                <span>{{ recruitDetail.education }}</span>
              </div>
            </NGi>
            <NGi v-if="recruitDetail.workExperience">
              <div class="flex items-center text-gray-600">
                <SvgIcon icon="carbon:time" class="mr-2 text-gray-400" />
                <span>{{ recruitDetail.workExperience }}</span>
              </div>
            </NGi>
            <NGi v-if="recruitDetail.ageRequirement">
              <div class="flex items-center text-gray-600">
                <SvgIcon icon="carbon:user" class="mr-2 text-gray-400" />
                <span>{{ recruitDetail.ageRequirement }}</span>
              </div>
            </NGi>
          </NGrid>

          <!-- 投递按钮 -->
          <NSpace>
            <NButton
              type="primary"
              size="large"
              :disabled="String(recruitDetail.status) !== '1'"
              @click="handleApply"
            >
              <template #icon>
                <SvgIcon icon="carbon:send" />
              </template>
              {{ t('recruit.applyNow') }}
            </NButton>
          </NSpace>
        </div>

        <NDivider />

        <!-- 岗位描述 -->
        <div class="mb-6" v-if="recruitDetail.postDescription">
          <h2 class="text-lg font-bold mb-3 flex items-center">
            <SvgIcon icon="carbon:task" class="mr-2 text-primary" />
            {{ t('recruit.postDescription') }}
          </h2>
          <div class="text-gray-600 leading-relaxed whitespace-pre-wrap">
            {{ recruitDetail.postDescription }}
          </div>
        </div>

        <!-- 任职要求 -->
        <div class="mb-6" v-if="recruitDetail.requirements">
          <h2 class="text-lg font-bold mb-3 flex items-center">
            <SvgIcon icon="carbon:checklist" class="mr-2 text-primary" />
            {{ t('recruit.requirements') }}
          </h2>
          <div class="text-gray-600 leading-relaxed whitespace-pre-wrap">
            {{ recruitDetail.requirements }}
          </div>
        </div>

        <!-- 福利待遇 -->
        <div class="mb-6" v-if="recruitDetail.benefits">
          <h2 class="text-lg font-bold mb-3 flex items-center">
            <SvgIcon icon="carbon:award" class="mr-2 text-primary" />
            {{ t('recruit.benefits') }}
          </h2>
          <div class="text-gray-600 leading-relaxed whitespace-pre-wrap">
            {{ recruitDetail.benefits }}
          </div>
        </div>

        <NDivider />

        <!-- 联系方式 -->
        <div class="contact-info">
          <h2 class="text-lg font-bold mb-3 flex items-center">
            <SvgIcon icon="carbon:phone" class="mr-2 text-primary" />
            {{ t('recruit.contactInfo') }}
          </h2>
          <NGrid :cols="3" :x-gap="24" :y-gap="12">
            <NGi v-if="recruitDetail.contact">
              <div class="text-gray-600">
                <span class="text-gray-400 mr-2">{{ t('recruit.contact') }}:</span>
                {{ recruitDetail.contact }}
              </div>
            </NGi>
            <NGi v-if="recruitDetail.contactPhone">
              <div class="text-gray-600">
                <span class="text-gray-400 mr-2">{{ t('recruit.contactPhone') }}:</span>
                {{ recruitDetail.contactPhone }}
              </div>
            </NGi>
            <NGi v-if="recruitDetail.contactEmail">
              <div class="text-gray-600">
                <span class="text-gray-400 mr-2">{{ t('recruit.contactEmail') }}:</span>
                {{ recruitDetail.contactEmail }}
              </div>
            </NGi>
          </NGrid>
        </div>

        <!-- 底部信息 -->
        <div class="mt-8 pt-4 border-t text-sm text-gray-400 flex justify-between">
          <span>{{ t('recruit.publishTime') }}: {{ formatDate(recruitDetail.createTime) }}</span>
          <span>{{ t('recruit.viewCount') }}: {{ recruitDetail.viewCount || 0 }}</span>
        </div>
      </NCard>
    </NSpin>

    <!-- 简历投递弹窗 -->
    <NModal
      v-model:show="showResumeModal"
      preset="card"
      :title="t('recruit.applyResume')"
      style="width: 600px; max-width: 90vw;"
      :mask-closable="false"
    >
      <ResumeForm
        ref="resumeFormRef"
        :post-name="recruitDetail?.postName || ''"
        :loading="submitLoading"
        @submit="handleSubmitResume"
        @cancel="showResumeModal = false"
      />
    </NModal>
  </div>
</template>

<style scoped>
.salary {
  font-size: 1.5rem;
  line-height: 2rem;
}

.quick-info {
  background: #f8f9fa;
  padding: 16px;
  border-radius: 8px;
}
</style>
