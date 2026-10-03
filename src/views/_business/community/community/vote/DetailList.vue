<script setup lang="ts">
/**
 * 投票详情列表 - 展示投票参与人员
 * @author chenweihua
 */
import { h, onMounted, reactive, ref } from 'vue';
import { NAvatar, NCard, NDataTable, NH3, NSpace, NTabPane, NTabs, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { CommunityVote, CommunityVoteParticipant } from '@/service/api/community/types';
import { fetchVoteDetail, fetchVoteParticipants } from '@/service/api/community';

const props = defineProps<{
  voteId: number;
}>();

defineOptions({ name: 'DetailList' });

const message = useMessage();

const loading = ref(false);
const voteInfo = ref<CommunityVote | null>(null);
const participantList = ref<CommunityVoteParticipant[]>([]);

const pagination = reactive({
  page: 1,
  pageSize: 20,
  pageSizes: [10, 20, 30, 50],
  showSizePicker: true,
  showQuickJumper: true,
  prefix: ({ itemCount }: { itemCount: number }) => `共 ${itemCount} 条`
});

const participantColumns: DataTableColumns<CommunityVoteParticipant> = [
  {
    title: '用户',
    key: 'userName',
    width: 200,
    render(row) {
      return h(
        NSpace,
        { align: 'center' },
        {
          default: () => [
            h(NAvatar, { size: 'small', src: row.userPhoto, round: true }),
            h('span', {}, row.userName || '-')
          ]
        }
      );
    }
  },
  {
    title: '用户ID',
    key: 'userId',
    width: 150
  },
  {
    title: '参与时间',
    key: 'answerDate',
    width: 180
  },
  {
    title: '投票选项',
    key: 'voteListId',
    ellipsis: { tooltip: true }
  }
];

// 获取状态类型
function getStatusType(state: number | undefined) {
  const typeMap: Record<number, 'error' | 'info' | 'success' | 'warning'> = {
    1: 'error',
    2: 'info',
    3: 'success',
    4: 'warning'
  };
  return typeMap[state || 1];
}

// 获取状态文本
function getStatusText(state: number | undefined) {
  const textMap: Record<number, string> = {
    1: '未发布',
    2: '已发布',
    3: '已开始',
    4: '已结束'
  };
  return textMap[state || 1];
}

// 加载投票信息
async function loadVoteInfo() {
  try {
    const detail = await fetchVoteDetail(props.voteId);
    voteInfo.value = detail;
  } catch {
    message.error('获取投票详情失败');
  }
}

// 加载参与人员
async function loadParticipants() {
  loading.value = true;
  try {
    const res = await fetchVoteParticipants(props.voteId, {
      pageNo: pagination.page,
      pageSize: pagination.pageSize
    });
    participantList.value = res.list;
    pagination.page = res.pageNo;
    pagination.pageSize = res.pageSize;
  } catch {
    message.error('加载参与人员失败');
  } finally {
    loading.value = false;
  }
}

// Tab切换
function handleTabChange() {
  loadParticipants();
}

// 分页
function handlePageChange(page: number) {
  pagination.page = page;
  loadParticipants();
}

function handlePageSizeChange(pageSize: number) {
  pagination.pageSize = pageSize;
  pagination.page = 1;
  loadParticipants();
}

onMounted(() => {
  loadVoteInfo();
  loadParticipants();
});
</script>

<template>
  <div class="detail-list-container">
    <NCard :bordered="false" class="detail-list-card">
      <template #header>
        <NSpace align="center">
          <NH3 style="margin: 0">投票参与详情</NH3>
        </NSpace>
      </template>

      <NSpace vertical :size="16">
        <!-- 投票信息 -->
        <NDescriptions :column="2" label-placement="left" bordered>
          <NDescriptionsItem label="投票标题">
            {{ voteInfo?.title || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="状态">
            <NTag :type="getStatusType(voteInfo?.state)" size="small">
              {{ getStatusText(voteInfo?.state) }}
            </NTag>
          </NDescriptionsItem>
          <NDescriptionsItem label="总参与人数">
            {{ voteInfo?.voteCount || 0 }}
          </NDescriptionsItem>
          <NDescriptionsItem label="创建时间">
            {{ voteInfo?.createTime || '-' }}
          </NDescriptionsItem>
        </NDescriptions>

        <!-- 参与人员列表 -->
        <NTabs type="line" @update:value="handleTabChange">
          <NTabPane name="participants" tab="参与人员">
            <NDataTable
              :columns="participantColumns"
              :data="participantList"
              :loading="loading"
              :pagination="pagination"
              :row-key="(row: CommunityVoteParticipant) => row.userId"
              @update:page="handlePageChange"
              @update:page-size="handlePageSizeChange"
            />
          </NTabPane>
        </NTabs>
      </NSpace>
    </NCard>
  </div>
</template>

<style scoped>
.detail-list-container {
  padding: 16px;
}

.detail-list-card {
  border-radius: 8px;
}
</style>
