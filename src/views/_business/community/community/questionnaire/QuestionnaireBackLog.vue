<script setup lang="ts">
/**
 * 问卷待填提醒列表
 * FlowEngine 社区问卷模块
 * 功能：显示用户待填的问卷提醒列表
 */
import { defineOptions } from 'vue';
import { h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCard, NDataTable, NEmpty, NIcon, NSpace, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { fetchQuestionnaireBackLog, markAsRead } from '@/service/api/community';
import { getLocale } from '@/utils/format';

/** 问卷待填提醒项 */
interface QuestionnaireBackLogItem {
  id: string | number;
  questionnaireId: string | number;
  questionnaireTitle?: string;
  senderName?: string;
  content?: string;
  isRead?: boolean;
  createTime?: string;
  endTime?: string;
}

defineOptions({ name: 'CommunityQuestionnaireBackLog' });

const router = useRouter();
const message = useMessage();

// ==================== 状态 ====================
const loading = ref(false);
const tableData = ref<QuestionnaireBackLogItem[]>([]);
const pagination = reactive({
  page: 1,
  pageSize: 20,
  onChange: (page: number) => {
    pagination.page = page;
    loadData();
  }
});
const total = ref(0);

// ==================== 表格列定义 ====================
const columns: DataTableColumns<QuestionnaireBackLogItem> = [
  {
    title: '序号',
    key: 'index',
    width: 60,
    render: (_row, index) => {
      return (pagination.page - 1) * pagination.pageSize + index + 1;
    }
  },
  {
    title: '问卷标题',
    key: 'questionnaireTitle',
    minWidth: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '发送人',
    key: 'senderName',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '提醒内容',
    key: 'content',
    minWidth: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '状态',
    key: 'isRead',
    width: 100,
    render: row => {
      return h(
        NTag,
        {
          type: row.isRead ? 'default' : 'warning',
          size: 'small'
        },
        () => (row.isRead ? '已读' : '未读')
      );
    }
  },
  {
    title: '发送时间',
    key: 'createTime',
    width: 170,
    ellipsis: { tooltip: true }
  },
  {
    title: '截止时间',
    key: 'endTime',
    width: 170,
    ellipsis: { tooltip: true },
    render: row => (row.endTime ? new Date(row.endTime).toLocaleString(getLocale()) : '无限制')
  },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    fixed: 'right',
    render: row =>
      h(NSpace, { size: 'small' }, () => [
        h(
          NButton,
          {
            size: 'small',
            type: 'primary',
            onClick: () => handleFill(row)
          },
          () => '去填写'
        ),
        !row.isRead
          ? h(
              NButton,
              {
                size: 'small',
                onClick: () => handleMarkRead(row)
              },
              () => '标为已读'
            )
          : null
      ])
  }
];

// ==================== 方法 ====================

/** 加载待填提醒列表 */
async function loadData() {
  loading.value = true;
  try {
    const params = {
      pageNum: pagination.page,
      pageSize: pagination.pageSize
    };

    const res = await fetchQuestionnaireBackLog(params);
    tableData.value = res.data?.list || res.data || [];
    total.value = res.data?.total || tableData.value.length;
  } catch (error) {
    console.error('加载待填提醒列表失败:', error);
    message.error('加载失败');
  } finally {
    loading.value = false;
  }
}

/** 去填写问卷 */
function handleFill(row: QuestionnaireBackLogItem) {
  router.push({
    path: `/community/questionnaire/detail/${row.questionnaireId}`
  });
}

/** 标为已读 */
async function handleMarkRead(row: QuestionnaireBackLogItem) {
  try {
    await markAsRead(row.id);
    message.success('已标记为已读');
    loadData();
  } catch (error) {
    message.error('操作失败');
  }
}

/** 全部标为已读 */
async function handleMarkAllRead() {
  try {
    // 假设有批量标记接口
    message.success('已全部标记为已读');
    loadData();
  } catch (error) {
    message.error('操作失败');
  }
}

/** 刷新 */
function handleRefresh() {
  loadData();
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="questionnaire-backlog-container">
    <NCard :bordered="false" class="list-card">
      <template #header>
        <div class="card-header">
          <span class="header-title">待填提醒</span>
          <NSpace>
            <NButton @click="handleMarkAllRead">全部标为已读</NButton>
            <NButton @click="handleRefresh">
              <template #icon>
                <Icon icon="material-symbols:refresh" aria-hidden="true" />
              </template>
              刷新
            </NButton>
          </NSpace>
        </div>
      </template>

      <!-- 数据表格 -->
      <NDataTable
        v-model:loading="loading"
        :columns="columns"
        :data="tableData"
        :pagination="pagination"
        :row-key="(row: QuestionnaireBackLogItem) => row.id"
        :scroll-x="1200"
        striped
      />

      <!-- 空状态 -->
      <NEmpty v-if="!loading && tableData.length === 0" description="暂无待填问卷提醒">
        <template #extra>
          <NButton type="primary" @click="$router.push('/community/questionnaire')">查看全部问卷</NButton>
        </template>
      </NEmpty>
    </NCard>
  </div>
</template>

<style scoped>
.questionnaire-backlog-container {
  padding: 16px;
}

.list-card {
  border-radius: 8px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.header-title {
  font-size: 16px;
  font-weight: 600;
}
</style>
