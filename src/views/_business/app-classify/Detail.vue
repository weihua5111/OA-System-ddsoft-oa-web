<script setup lang="tsx">
import { computed, onMounted, ref, shallowRef } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NCard, NDescriptions, NDescriptionsItem, NEmpty, NSpace, NSpin, NTag } from 'naive-ui';
import { useLoading } from '@sa/hooks';
import { fetchGetAppClassify } from '@/service/api/app-classify';
import { useAppStore } from '@/store/modules/app';
import { useDict } from '@/hooks/business/dict';
import { $t } from '@/locales';
import SvgIcon from '@/components/custom/svg-icon.vue';
// 20261105-chenweihua：分类图标改为三来源统一编码，详情页与列表/工作台用同一个渲染器
import SmartIcon from '@/components/business/smart-icon/SmartIcon.vue';
import DictTag from '@/components/custom/dict-tag.vue';

defineOptions({
  name: 'AppClassifyDetail'
});

const route = useRoute();
const router = useRouter();
const appStore = useAppStore();

useDict('sys_normal_disable');

const { loading, startLoading, endLoading } = useLoading();
const classifyData = shallowRef<Api.AppClassify | null>(null);

/** 翻译函数 */
function tr(zh: string, en: string) {
  return !appStore.locale || appStore.locale === 'zh-CN' ? zh : en;
}

/** 获取分类详情 */
async function fetchClassifyDetail() {
  const id = route.query.id;
  if (!id) {
    window.$message?.warning(tr('分类ID不能为空', 'Classify ID is required'));
    return;
  }

  startLoading();
  try {
    const { data, error } = await fetchGetAppClassify(id as string);
    if (error) {
      endLoading();
      return;
    }
    classifyData.value = data;
  } finally {
    endLoading();
  }
}

/** 返回列表 */
function goBack() {
  router.push('/app-classify');
}

/** 预览样式效果 */
const previewStyle = computed(() => {
  if (!classifyData.value) return {};
  return {
    color: classifyData.value.color || '#333333',
    backgroundColor: classifyData.value.backgroundColor || '#ffffff'
  };
});

onMounted(() => {
  fetchClassifyDetail();
});
</script>

<template>
  <div class="h-full overflow-auto p-24px">
    <NSpin :show="loading">
      <NCard :bordered="false" size="small" class="mb-16px">
        <template #header>
          <NSpace>
            <NButton size="small" @click="goBack">
              <template #icon>
                <SvgIcon icon="material-symbols:arrow-back-rounded" />
              </template>
              {{ $t('common.back') }}
            </NButton>
            <span class="text-16px font-semibold">{{ tr('分类详情', 'Classify Detail') }}</span>
          </NSpace>
        </template>
      </NCard>

      <template v-if="classifyData">
        <NCard :bordered="false" size="small" class="mb-16px">
          <template #header>
            <span class="font-semibold">{{ tr('基本信息', 'Basic Info') }}</span>
          </template>
          <NDescriptions
            label-placement="left"
            size="small"
            bordered
            :column="appStore.isMobile ? 1 : 2"
            label-class="w-20% min-w-100px"
          >
            <NDescriptionsItem :label="tr('分类名称', 'Name')">
              <div class="flex items-center gap-8px">
                <SmartIcon v-if="classifyData.icon" :icon="classifyData.icon" :size="20" />
                <span>{{ classifyData.name }}</span>
              </div>
            </NDescriptionsItem>
            <NDescriptionsItem :label="tr('分类编码', 'Code')">
              {{ classifyData.code }}
            </NDescriptionsItem>
            <NDescriptionsItem :label="tr('状态', 'Status')">
              <DictTag size="small" :value="classifyData.status" dict-code="sys_normal_disable" />
            </NDescriptionsItem>
            <NDescriptionsItem :label="tr('排序', 'Sort')">
              <NTag size="small" type="primary">{{ classifyData.sort }}</NTag>
            </NDescriptionsItem>
            <NDescriptionsItem :label="tr('上级分类', 'Parent Classify')">
              <NTag v-if="classifyData.parentId === 0" size="small">{{ tr('顶级分类', 'Top Classify') }}</NTag>
              <span v-else>{{ classifyData.parentId }}</span>
            </NDescriptionsItem>
            <NDescriptionsItem :label="$t('page.common.createTime')">
              {{ classifyData.createTime }}
            </NDescriptionsItem>
            <NDescriptionsItem v-if="classifyData.createBy" :label="$t('page.common.createBy')">
              {{ classifyData.createBy }}
            </NDescriptionsItem>
            <NDescriptionsItem :label="$t('page.common.updateTime')">
              {{ classifyData.updateTime }}
            </NDescriptionsItem>
            <NDescriptionsItem v-if="classifyData.updateBy" :label="$t('page.common.updateBy')">
              {{ classifyData.updateBy }}
            </NDescriptionsItem>
          </NDescriptions>
        </NCard>

        <NCard :bordered="false" size="small" class="mb-16px">
          <template #header>
            <span class="font-semibold">{{ tr('样式配置', 'Style Config') }}</span>
          </template>
          <NDescriptions label-placement="left" size="small" bordered :column="appStore.isMobile ? 1 : 3">
            <NDescriptionsItem :label="tr('分类图标', 'Icon')">
              <div class="flex items-center gap-8px">
                <SmartIcon v-if="classifyData.icon" :icon="classifyData.icon" :size="24" />
                <span class="text-gray-500">{{ classifyData.icon || '-' }}</span>
              </div>
            </NDescriptionsItem>
            <NDescriptionsItem :label="tr('主色', 'Color')">
              <div class="flex items-center gap-8px">
                <div class="h-20px rounded w-20px" :style="{ backgroundColor: classifyData.color || '#333333' }" />
                <span>{{ classifyData.color || '#333333' }}</span>
              </div>
            </NDescriptionsItem>
            <NDescriptionsItem :label="tr('背景色', 'Background Color')">
              <div class="flex items-center gap-8px">
                <div
                  class="h-20px border border-gray-300 rounded w-20px"
                  :style="{ backgroundColor: classifyData.backgroundColor || '#ffffff' }"
                />
                <span>{{ classifyData.backgroundColor || '#ffffff' }}</span>
              </div>
            </NDescriptionsItem>
          </NDescriptions>
        </NCard>

        <NCard :bordered="false" size="small" class="mb-16px">
          <template #header>
            <span class="font-semibold">{{ tr('预览', 'Preview') }}</span>
          </template>
          <div class="preview-area">
            <div class="preview-item" :style="previewStyle">
              <SmartIcon v-if="classifyData.icon" :icon="classifyData.icon" :size="32" class="mb-8px" />
              <span class="text-18px font-semibold">{{ classifyData.name }}</span>
            </div>
          </div>
        </NCard>

        <NCard v-if="classifyData.remark" :bordered="false" size="small">
          <template #header>
            <span class="font-semibold">{{ $t('page.common.remark') }}</span>
          </template>
          <div class="whitespace-pre-wrap text-gray-600">{{ classifyData.remark }}</div>
        </NCard>
      </template>

      <NCard v-else :bordered="false" size="small">
        <NEmpty :description="tr('未找到该分类', 'Classify not found')" />
      </NCard>
    </NSpin>
  </div>
</template>

<style scoped lang="scss">
.preview-area {
  display: flex;
  justify-content: center;
  padding: 24px;

  .preview-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 24px 48px;
    border-radius: 12px;
    border: 1px solid var(--n-border-color);
    transition:
      transform 0.3s,
      opacity 0.3s,
      background-color 0.3s,
      border-color 0.3s,
      color 0.3s,
      box-shadow 0.3s;
  }
}
</style>
