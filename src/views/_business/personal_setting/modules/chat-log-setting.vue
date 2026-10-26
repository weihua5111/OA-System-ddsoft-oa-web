<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { NDataTable, NModal } from 'naive-ui';
import { fetchGetReplyLog } from '@/service/api/system/personal-setting';
import { useAppStore } from '@/store/modules/app';
import { $t } from '@/locales';
import { localizeDeep } from '@/views/wecom/utils/localize';

defineOptions({ name: 'ChatLogSetting' });

const appStore = useAppStore();
const lang = computed<'zh' | 'en'>(() => (appStore.locale === 'en-US' ? 'en' : 'zh'));

const _columns = [
  {
    title: { zh: '姓名', en: 'Name' },
    key: 'userName',
    width: 100
  },
  {
    title: { zh: '时间', en: 'Time' },
    key: 'createTime',
    width: 160
  },
  {
    title: { zh: '输入内容', en: 'Input Content' },
    key: 'inputContent',
    width: 200
  },
  {
    title: { zh: '响应内容', en: 'Response Content' },
    key: 'content'
  },
  {
    title: { zh: '选择内容', en: 'Selected Content' },
    key: 'selectedUrl',
    width: 200
  }
];

const columns = computed(() => localizeDeep(_columns, lang.value));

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
  imAutoReplyExpandSettingId: null as number | null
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
  }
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
  showModal
});
</script>

<template>
  <NModal
    v-model:show="showVisible"
    preset="card"
    :title="$t('page.personalSetting.chatLog.log')"
    :width="1000"
    @close="handleCancel"
  >
    <NDataTable :columns="columns" :data="tableData" :pagination="pagination" remote :bordered="true" />
  </NModal>
</template>
