<script setup lang="ts">
/**
 * 20261115-chenweihua：P2-12 管理控制台 + P2-10 异常告警面板（仅管理员）。
 * 存储总览 + 容量排行 + 异常行为告警三段。
 */
import { ref, watch } from 'vue';
import { NAlert, NDataTable, NDrawer, NDrawerContent, NEmpty, NGi, NGrid, NSpin, NStatistic, NTag } from 'naive-ui';
import { fileAdminAlerts, fileAdminOverview } from '@/service/api/filemanager';
import { formatSize } from '@/utils/format-size';
import { $t } from '@/locales';

const props = defineProps<{ modelValue: boolean }>();
const emit = defineEmits<{ (e: 'update:modelValue', value: boolean): void }>();

const loading = ref(false);
const storage = ref<any>({});
const capacityTop = ref<any[]>([]);
const alerts = ref<any[]>([]);

async function load() {
  loading.value = true;
  try {
    const [overviewRes, alertsRes] = await Promise.all([fileAdminOverview(), fileAdminAlerts()]);
    storage.value = overviewRes.data?.storage ?? {};
    capacityTop.value = overviewRes.data?.capacityTop ?? [];
    alerts.value = alertsRes.data ?? [];
  } catch {
    storage.value = {};
    capacityTop.value = [];
    alerts.value = [];
  } finally {
    loading.value = false;
  }
}

watch(
  () => props.modelValue,
  visible => {
    if (visible) load();
  }
);

const capacityColumns = [
  { title: $t('filemanager.admin.userId'), key: 'userId' },
  { title: $t('filemanager.admin.fileCount'), key: 'fileCount', width: 90 },
  {
    title: $t('filemanager.admin.usedBytes'),
    key: 'usedBytes',
    render: (row: any) => formatSize(Number(row.usedBytes || 0))
  }
];
const alertColumns = [
  { title: $t('filemanager.admin.userId'), key: 'userId' },
  { title: $t('filemanager.admin.delCount'), key: 'delCount', width: 90 },
  { title: $t('filemanager.admin.downCount'), key: 'downCount', width: 90 }
];
function close() {
  emit('update:modelValue', false);
}
</script>

<template>
  <NDrawer :show="modelValue" :width="560" placement="right" @update:show="close">
    <NDrawerContent :title="$t('filemanager.admin.title')" closable>
      <NSpin :show="loading">
        <NGrid :cols="3" :x-gap="12">
          <NGi><NStatistic :label="$t('filemanager.admin.fileCount')" :value="storage.fileCount ?? 0" /></NGi>
          <NGi><NStatistic :label="$t('filemanager.admin.folderCount')" :value="storage.folderCount ?? 0" /></NGi>
          <NGi><NStatistic :label="$t('filemanager.admin.userCount')" :value="storage.userCount ?? 0" /></NGi>
        </NGrid>
        <NStatistic
          :label="$t('filemanager.admin.totalSize')"
          :value="formatSize(Number(storage.totalSize || 0))"
          class="fm-admin__size"
        />

        <NAlert
          v-if="alerts.length > 0"
          type="warning"
          :title="$t('filemanager.admin.alertTitle')"
          class="fm-admin__alert"
        >
          <NDataTable :columns="alertColumns" :data="alerts" size="small" :bordered="false" />
        </NAlert>
        <NTag v-else type="success" size="small">{{ $t('filemanager.admin.noAlert') }}</NTag>

        <div class="fm-admin__section">{{ $t('filemanager.admin.capacityTop') }}</div>
        <NDataTable :columns="capacityColumns" :data="capacityTop" size="small" :bordered="false" />
        <NEmpty v-if="!loading && capacityTop.length === 0" :description="$t('filemanager.admin.empty')" />
      </NSpin>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.fm-admin__size {
  margin: 12px 0;
}
.fm-admin__alert {
  margin: 12px 0;
}
.fm-admin__section {
  margin: 16px 0 8px;
  font-weight: 600;
}
</style>
