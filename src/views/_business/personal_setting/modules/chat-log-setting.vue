<template>
  <n-modal
    v-model:show="showVisible"
    preset="card"
    title="日志"
    :width="1000"
    @close="handleCancel"
  >
    <n-data-table
      :columns="columns"
      :data="tableData"
      :pagination="pagination"
      remote
      :bordered="true"
    />
  </n-modal>
</template>

<script setup lang="ts">
import { ref, reactive } from 'vue';
import { NDataTable, NModal } from 'naive-ui';

import { fetchGetReplyLog } from '@/service/api/system/personal-setting';

defineOptions({ name: 'ChatLogSetting' });

const columns = [
  {
    title: '姓名',
    key: 'userName',
    width: 100,
  },
  {
    title: '时间',
    key: 'createTime',
    width: 160,
  },
  {
    title: '输入内容',
    key: 'inputContent',
    width: 200,
  },
  {
    title: '响应内容',
    key: 'content',
  },
  {
    title: '选择内容',
    key: 'selectedUrl',
    width: 200,
  },
];

interface TableRow {
  userName: string;
  createTime: string;
  inputContent: string;
  content: string;
  selectedUrl: string;
}

const qparams = reactive({
  pageNo: 1,
  pageSize: 20,
  imAutoReplyExpandSettingId: null as number | null,
});

// Naive UI NDataTable 分页配置（服务端分页，数据由接口返回）
const pagination = reactive({
  page: 1,
  pageSize: 20,
  itemCount: 0,
  pageSizes: [20, 30, 40, 100, 300, 500] as Array<number>,
  showSizePicker: true,
  showQuickJumper: true,
  onChange: (page: number) => {
    qparams.pageNo = page;
    getTableData();
  },
  onUpdatePageSize: (pageSize: number) => {
    qparams.pageSize = pageSize;
    qparams.pageNo = 1;
    getTableData();
  },
});

const tableData = ref<TableRow[]>([]);
const showVisible = ref(false);

function showModal(id: number) {
  qparams.imAutoReplyExpandSettingId = id;
  getTableData();
}

function handleCancel() {
  showVisible.value = false;
}

async function getTableData() {
  const res = await fetchGetReplyLog(qparams);
  // 响应拦截器已解包 R.data，PageVO 分页结构为 { list, total, pageNum, pageSize }
  if (res && Array.isArray(res.list)) {
    showVisible.value = true;
    tableData.value = res.list || [];
    pagination.pageSize = res.pageSize || 20;
    pagination.page = res.pageNum || 1;
    pagination.itemCount = res.total || 0;
  }
}

defineExpose({
  showModal,
});
</script>
