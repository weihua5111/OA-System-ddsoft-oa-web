<script setup lang="ts">
import { h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDescriptions,
  NDescriptionsItem,
  NIcon,
  NImage,
  NImageGroup,
  NModal,
  NSelect,
  NSpace,
  NTag
} from 'naive-ui';
import { type Topic, type TopicStatus, type TopicType, fetchTopicDetail, fetchTopicList } from '@/service/api/oa';

import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
const loading = ref(false);
const topicList = ref<Topic[]>([]);
const pagination = reactive({ page: 1, pageSize: 20, itemCount: 0 });
const keyword = ref('');
const type = ref<TopicType | undefined>(undefined);
const showDetailModal = ref(false);
const currentTopic = ref<Topic | null>(null);

const typeOptions = [
  { label: '全部', value: undefined },
  { label: '应用专题', value: 'application' },
  { label: '办事专题', value: 'work' },
  { label: '服务专题', value: 'service' }
];

const typeMap: Record<TopicType, { label: string; color: string }> = {
  application: { label: '应用专题', color: 'primary' },
  work: { label: '办事专题', color: 'success' },
  service: { label: '服务专题', color: 'warning' }
};

const statusMap: Record<TopicStatus, { label: string; color: string }> = {
  draft: { label: '草稿', color: 'default' },
  published: { label: '已发布', color: 'success' },
  archived: { label: '已归档', color: 'info' }
};

const columns = [
  {
    title: '封面',
    key: 'coverImage',
    width: 80,
    render: (row: Topic) =>
      row.coverImage
        ? h(NImage, { src: row.coverImage, width: 60, height: 40, objectFit: 'cover', style: 'border-radius: 4px' })
        : h(
            'div',
            {
              style:
                'width:60px;height:40px;background:#f0f0f0;border-radius:4px;display:flex;align-items:center;justify-content:center;color:#999;font-size:12px'
            },
            '暂无'
          )
  },
  { title: '标题', key: 'title', ellipsis: { tooltip: true } },
  {
    title: '类型',
    key: 'type',
    width: 100,
    render: (row: Topic) =>
      h(
        NTag,
        { type: typeMap[row.type]?.color as any, size: 'small' },
        { default: () => typeMap[row.type]?.label || '-' }
      )
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (row: Topic) =>
      h(
        NTag,
        { type: statusMap[row.status]?.color as any, size: 'small' },
        { default: () => statusMap[row.status]?.label || '-' }
      )
  },
  { title: '浏览量', key: 'viewCount', width: 80 },
  { title: '创建时间', key: 'createTime', width: 160 },
  {
    title: '操作',
    key: 'actions',
    width: 100,
    render: (row: Topic) => h(NButton, { size: 'tiny', onClick: () => openDetail(row.id) }, { default: () => '查看' })
  }
];

async function loadTopicList() {
  loading.value = true;
  try {
    const res = await fetchTopicList({
      pageNo: pagination.page,
      pageSize: pagination.pageSize,
      keyword: keyword.value || undefined,
      type: type.value
    });
    topicList.value = res.list;
    pagination.itemCount = res.total;
  } finally {
    loading.value = false;
  }
}

async function openDetail(id: string) {
  currentTopic.value = await fetchTopicDetail(id);
  showDetailModal.value = true;
}

let searchTimer: any = null;
function handleSearch() {
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    pagination.page = 1;
    loadTopicList();
  }, 300);
}

onMounted(() => {
  loadTopicList();
});
</script>

<template>
  <div class="oa-topic-container">
    <NCard :bordered="false" class="topic-card">
      <template #header>
        <div class="card-header">
          <span class="title">专题管理</span>
          <NSpace>
            <NSelect
              v-model:value="type"
              placeholder="专题类型"
              clearable
              style="width: 120px"
              :options="typeOptions"
              @update:value="handleSearch"
            />
            <NInput
              v-model:value="keyword"
              placeholder="搜索专题"
              clearable
              style="width: 200px"
              @update:value="handleSearch"
            />
          </NSpace>
        </div>
      </template>

      <NDataTable
        :columns="columns"
        :data="topicList"
        :loading="loading"
        :pagination="pagination"
        :row-key="(row: Topic) => row.id"
        @update:page="
          page => {
            pagination.page = page;
            loadTopicList();
          }
        "
      />
    </NCard>

    <NModal v-model:show="showDetailModal" preset="dialog" title="专题详情" style="width: 900px">
      <NDescriptions v-if="currentTopic" :column="1" bordered label-placement="left">
        <NDescriptionsItem label="标题">{{ currentTopic.title }}</NDescriptionsItem>
        <NDescriptionsItem label="类型">
          <NTag :type="typeMap[currentTopic.type]?.color as any">{{ typeMap[currentTopic.type]?.label }}</NTag>
        </NDescriptionsItem>
        <NDescriptionsItem label="状态">
          <NTag :type="statusMap[currentTopic.status]?.color as any">{{ statusMap[currentTopic.status]?.label }}</NTag>
        </NDescriptionsItem>
        <NDescriptionsItem label="浏览量">{{ currentTopic.viewCount }}</NDescriptionsItem>
        <NDescriptionsItem label="创建时间">{{ currentTopic.createTime }}</NDescriptionsItem>
        <NDescriptionsItem label="发布时间">{{ currentTopic.publishTime || '-' }}</NDescriptionsItem>
        <NDescriptionsItem label="摘要">{{ currentTopic.summary || '-' }}</NDescriptionsItem>
        <NDescriptionsItem label="封面">
          <NImage
            v-if="currentTopic.coverImage"
            :src="currentTopic.coverImage"
            width="200"
            style="border-radius: 8px"
          />
          <span v-else>暂无封面</span>
        </NDescriptionsItem>
        <NDescriptionsItem label="内容" :span="2">
          <div style="max-height: 400px; overflow-y: auto" v-html="sanitizeRichTextHtml(currentTopic.content)"></div>
        </NDescriptionsItem>
      </NDescriptions>
    </NModal>
  </div>
</template>

<style scoped>
.oa-topic-container {
  padding: 16px;
  background: var(--hover-bg-color);
}
.topic-card {
  border-radius: 8px;
}
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.card-header .title {
  font-size: 18px;
  font-weight: 600;
}
</style>
