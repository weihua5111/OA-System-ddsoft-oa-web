<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import {
  NButton,
  NCard,
  NDescriptions,
  NDescriptionsItem,
  NGi,
  NGrid,
  NImage,
  NImageGroup,
  NSpace,
  useMessage
} from 'naive-ui';
import { fetchGetAppSystemDetail } from '@/service/api/app-admin';
import { $t } from '@/locales';

defineOptions({
  name: 'AppSystemDetail'
});

const route = useRoute();
const message = useMessage();

interface AppSystem {
  id: string;
  systemName: string;
  columnName: string;
  typeName: string;
  menu: string;
  layout: number;
  css: string;
  tag: string[];
  desp: string;
  image: string;
  icon: string;
  logo: string;
  identification: string;
  isCharge: string;
  chargeMoney: string;
  systemType: string;
  systemUrl: string;
  createDate: string;
}

const loading = ref(false);
const detail = ref<AppSystem | null>(null);

const layoutMap: Record<number, string> = {
  1: 'Top-Bottom',
  2: 'Left-Right',
  3: 'Top-Bottom-Right',
  4: 'Left-Top-Bottom',
  5: 'Left-Top-Bottom-Right'
};

const imageList = ref<{ src: string }[]>([]);

async function fetchDetail() {
  const id = route.params.id as string;
  if (!id) {
    message.error($t('common.paramError'));
    return;
  }

  loading.value = true;
  try {
    const res = await fetchGetAppSystemDetail(id);
    if (res.data) {
      detail.value = res.data;
      if (res.data.image) {
        imageList.value = res.data.image.split(',').map((url: string) => ({ src: url }));
      }
    }
  } catch {
    message.error($t('common.getDataError'));
  } finally {
    loading.value = false;
  }
}

function handleCopy(text: string) {
  navigator.clipboard.writeText(text);
  message.success($t('common.copySuccess'));
}

onMounted(() => {
  fetchDetail();
});
</script>

<template>
  <div class="min-h-500px">
    <NCard :title="$t('page.appAdmin.systemDetail')" :bordered="false" :loading="loading">
      <NDescriptions v-if="detail" :column="2" label-placement="left" bordered>
        <NDescriptionsItem :label="$t('page.appAdmin.systemName')">
          {{ detail.systemName }}
        </NDescriptionsItem>
        <NDescriptionsItem :label="$t('page.appAdmin.column')">
          {{ detail.columnName }}
        </NDescriptionsItem>
        <NDescriptionsItem :label="$t('page.appAdmin.type')">
          {{ detail.typeName }}
        </NDescriptionsItem>
        <NDescriptionsItem :label="$t('page.appAdmin.menu')">
          {{ detail.menu }}
        </NDescriptionsItem>
        <NDescriptionsItem :label="$t('page.appAdmin.layout')">
          {{ layoutMap[detail.layout] || '-' }}
        </NDescriptionsItem>
        <NDescriptionsItem :label="$t('page.appAdmin.cssStyle')">
          {{ detail.css }}
        </NDescriptionsItem>
        <NDescriptionsItem :label="$t('page.appAdmin.isCharge')">
          {{ detail.isCharge === '1' ? $t('page.appAdmin.paid') : $t('page.appAdmin.free') }}
        </NDescriptionsItem>
        <NDescriptionsItem v-if="detail.isCharge === '1'" :label="$t('page.appAdmin.chargeMoney')">
          {{ detail.chargeMoney }}
        </NDescriptionsItem>
        <NDescriptionsItem :label="$t('page.appAdmin.identification')">
          {{ detail.identification || '-' }}
        </NDescriptionsItem>
        <NDescriptionsItem :label="$t('page.appAdmin.systemType')">
          {{ detail.systemType === '2' ? $t('page.appAdmin.urlType') : $t('page.appAdmin.menuType') }}
        </NDescriptionsItem>
        <NDescriptionsItem v-if="detail.systemType === '2'" :label="$t('page.appAdmin.url')">
          {{ detail.systemUrl }}
        </NDescriptionsItem>
        <NDescriptionsItem :label="$t('page.appAdmin.createTime')">
          {{ detail.createDate }}
        </NDescriptionsItem>
        <NDescriptionsItem :label="$t('page.appAdmin.intro')" :span="2">
          {{ detail.desp || '-' }}
        </NDescriptionsItem>
        <NDescriptionsItem :label="$t('page.appAdmin.tags')" :span="2">
          <NSpace>
            <NButton v-for="tag in detail.tag" :key="tag" size="small" tertiary>
              {{ tag }}
            </NButton>
          </NSpace>
        </NDescriptionsItem>
        <NDescriptionsItem :label="$t('page.appAdmin.icon')">
          <NImage v-if="detail.icon" :src="detail.icon" width="64" height="64" />
          <span v-else>-</span>
        </NDescriptionsItem>
        <NDescriptionsItem :label="$t('page.appAdmin.logo')">
          <NImage v-if="detail.logo" :src="detail.logo" width="64" height="64" />
          <span v-else>-</span>
        </NDescriptionsItem>
        <NDescriptionsItem :label="$t('page.appAdmin.images')" :span="2">
          <NImageGroup v-if="imageList.length > 0">
            <NSpace>
              <NImage v-for="(img, index) in imageList" :key="index" :src="img.src" width="100" height="100" />
            </NSpace>
          </NImageGroup>
          <span v-else>-</span>
        </NDescriptionsItem>
      </NDescriptions>
    </NCard>
  </div>
</template>

<style scoped></style>
