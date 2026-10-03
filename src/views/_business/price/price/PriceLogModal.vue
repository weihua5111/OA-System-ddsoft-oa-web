<script setup lang="ts">
import { ref } from 'vue';
// N_A 不是 naive-ui 导出名（疑为拼写错误），且本文件未使用，故删除该无效导入
import { NEmpty, NModal, NTable, useMessage } from 'naive-ui';
import { fetchPriceLog } from '@/service/api/modules/product';

interface Props {
  orderId?: string;
}

const visible = ref(false);
const loading = ref(false);
const logList = ref<any[]>([]);

const columns = [
  { title: '操作人', key: 'modifyBy', width: 120 },
  { title: '原价格', key: 'originalPrice', width: 100 },
  { title: '修改后价格', key: 'modifiedPrice', width: 120 },
  { title: '事由', key: 'illustrate', ellipsis: { tooltip: true } },
  { title: '附件', key: 'filePath', width: 150, slot: 'filePath' },
  { title: '修改时间', key: 'createDate', width: 180, slot: 'createDate' }
];

const showModal = async (orderId: string) => {
  visible.value = true;
  loading.value = true;
  try {
    const res = await fetchPriceLog(orderId);
    if (res) {
      logList.value = (res as any) || [];
    }
  } catch {
    logList.value = [];
  } finally {
    loading.value = false;
  }
};

const formatDate = (date: string) => {
  if (!date) return '-';
  return date.replace('T', ' ').substring(0, 19);
};

const parseFileList = (filePath: string) => {
  if (!filePath) return [];
  try {
    const list = JSON.parse(filePath);
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};

const getFileUrl = (filePath: string) => {
  try {
    const list = JSON.parse(filePath);
    return Array.isArray(list) && list[0]?.url ? list[0].url : '#';
  } catch {
    return '#';
  }
};

defineExpose({ showModal });
</script>

<template>
  <NModal v-model:show="visible" preset="card" title="价格修改日志" style="width: 700px">
    <NTable :columns="columns" :data="logList" :loading="loading" size="small" :bordered="false">
      <template #createDate="{ row }">
        {{ formatDate(row.createDate) }}
      </template>
      <template #filePath="{ row }">
        <template v-if="row.filePath">
          <NA
            v-for="(url, idx) in parseFileList(row.filePath)"
            :key="idx"
            :href="getFileUrl(row.filePath)"
            target="_blank"
          >
            附件{{ idx + 1 }}
            <template v-if="idx < parseFileList(row.filePath).length - 1">,</template>
          </NA>
        </template>
        <span v-else>-</span>
      </template>
    </NTable>
    <NEmpty v-if="!loading && logList.length === 0" description="暂无价格修改记录" style="margin-top: 20px" />
  </NModal>
</template>
