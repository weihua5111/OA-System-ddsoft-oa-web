<script setup lang="ts">
import { reactive, ref } from 'vue';
import { NDataTable, NModal } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { fetchGetReplyLog } from '@/service/api/system/personal-setting';
import { $t } from '@/locales';

defineOptions({ name: 'ChatLog' });

interface LogItem {
  userName: string;
  createTime: string;
  inputContent: string;
  content: string;
  selectedUrl: string;
}

const showVisible = ref(false);

// 对齐j前端：分页参数结构
const qparams = reactive({
  pageNo: 1,
  pageSize: 20,
  imAutoReplyExpandSettingId: undefined as number | undefined
});

// 对齐j前端：分页配置结构
const pagination = reactive({
  page: 1,
  pageSize: 20,
  itemCount: 0,
  total: 0,
  pageSizes: [20, 30, 40, 100, 300, 500] as Array<number>,
  showSizePicker: true,
  showQuickJumper: true,
  // 对齐j前端：onChange分页变化
  onChange: (page: number) => {
    qparams.pageNo = page;
    loadTableData();
  },
  // 对齐j前端：onUpdatePageSize每页数量变化
  onUpdatePageSize: (pageSize: number) => {
    qparams.pageSize = pageSize;
    qparams.pageNo = 1;
    loadTableData();
  }
});

// 对齐j前端：表格列结构
const columns: DataTableColumns<LogItem> = [
  {
    title: $t('page.personalSetting.chatLog.text1'),
    dataIndex: 'userName',
    width: 100
  },
  {
    title: $t('page.personalSetting.chatLog.text2'),
    dataIndex: 'createTime',
    width: 160
  },
  {
    title: $t('page.personalSetting.chatLog.text3'),
    dataIndex: 'inputContent',
    width: 200
  },
  {
    title: $t('page.personalSetting.chatLog.text4'),
    dataIndex: 'content'
  },
  {
    title: $t('page.personalSetting.chatLog.text5'),
    dataIndex: 'selectedUrl',
    width: 200
  }
];

const tableData = ref<LogItem[]>([]);

/**
 * 加载日志数据
 * 对齐j前端：getReplylog接口调用和数据处理
 */
async function loadTableData() {
  try {
    const res: any = await fetchGetReplyLog(qparams);
    // 响应拦截器已解包 R.data，PageVO 分页结构为 { list, total, pageNum, pageSize }
    if (res && Array.isArray(res.list)) {
      showVisible.value = true;
      tableData.value = res.list || [];
      // 更新分页数据（Naive UI 使用 itemCount 展示总数）
      pagination.pageSize = res.pageSize || 20;
      pagination.page = res.pageNum || 1;
      pagination.itemCount = res.total || 0;
      pagination.total = res.total || 0;
    }
  } catch (error) {
    console.error('加载日志数据失败', error);
  }
}

/**
 * 打开日志弹窗
 * @param id - 配置ID
 */
function showModal(id: number) {
  qparams.imAutoReplyExpandSettingId = id;
  loadTableData();
}

/**
 * 关闭弹窗
 */
function handleCancel() {
  showVisible.value = false;
}

// 暴露方法给父组件调用
defineExpose({
  showModal
});
</script>

<template>
  <NModal
    v-model:show="showVisible"
    preset="card"
    :title="$t('page.personalSetting.chatLog.text1')"
    :style="{ width: '1000px' }"
    :mask-closable="false"
  >
    <NDataTable :columns="columns" :data="tableData" :pagination="pagination" remote :bordered="true" />
  </NModal>
</template>
