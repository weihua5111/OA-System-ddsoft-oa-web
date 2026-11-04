<script setup lang="ts">
/**
 * 信息平台 - 信息列表页（用户视角）
 * 设计：顶部状态 tab（全部/未阅/已阅/收藏/过期）+ 搜索 + 新闻表格
 */
import { h, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NAvatar, NButton, NIcon, NInput, NRadio, NRadioGroup, NTable, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import InfoNewsPublish from './publish.vue';
</script>

<script lang="ts">
defineOptions({ name: 'InfoNewsList' });

const router = useRouter();

/** 新建信息模态窗口 */
const showPublish = ref(false);

/** 状态 tab */
const activeTab = ref('all');
const tabOptions = [
  { label: '全部', value: 'all' },
  { label: '未阅', value: 'unread' },
  { label: '已阅', value: 'read' },
  { label: '收藏', value: 'favorite' },
  { label: '过期', value: 'expired' }
];

/** 搜索关键字 */
const keyword = ref('');

/** 静态数据 */
interface NewsRow {
  id: number;
  title: string;
  type: string;
  publishTime: string;
  status: 'unread' | 'read';
  publisher: string;
  publisherAvatar: string;
  org: string;
}

const tableData = ref<NewsRow[]>([
  {
    id: 1,
    title: '集团以科技之力，赋能未来社会发展',
    type: '营销新闻',
    publishTime: '2026-03-29',
    status: 'unread',
    publisher: '刘秀敏',
    publisherAvatar: '女',
    org: '科技集团'
  },
  {
    id: 2,
    title: '创新引擎轰鸣，驱动科技强国建设',
    type: '营销新闻',
    publishTime: '2026-03-28',
    status: 'unread',
    publisher: '刘晞',
    publisherAvatar: '女',
    org: '科技集团'
  },
  {
    id: 3,
    title: '探索科技前沿，铸就行业典范',
    type: '营销新闻',
    publishTime: '2026-03-28',
    status: 'read',
    publisher: '刘秀明',
    publisherAvatar: '男',
    org: '科技集团'
  },
  {
    id: 4,
    title: '集团科技全球自动驾驶总部项目签约',
    type: '战略新闻',
    publishTime: '2026-03-26',
    status: 'unread',
    publisher: '刘秀敏',
    publisherAvatar: '女',
    org: '科技集团'
  },
  {
    id: 5,
    title: '牵手能建数字科技集团，共筑压缩空气储能基地',
    type: '营销新闻',
    publishTime: '2026-03-25',
    status: 'read',
    publisher: '华鑫',
    publisherAvatar: '女',
    org: '科技集团'
  },
  {
    id: 6,
    title: '科技大学与信息技术集团签约，深化校企合作',
    type: '战略新闻',
    publishTime: '2026-03-25',
    status: 'read',
    publisher: '胡斐',
    publisherAvatar: '女',
    org: '科技集团'
  },
  {
    id: 7,
    title: '高新区与云签约，打造数字文化产业基地中原总部',
    type: '营销新闻',
    publishTime: '2026-03-24',
    status: 'unread',
    publisher: '王心彤',
    publisherAvatar: '女',
    org: '科技集团'
  },
  {
    id: 8,
    title: '科技集团于珠海航展签约 50 余项目，金额近 500 亿',
    type: '营销新闻',
    publishTime: '2026-03-23',
    status: 'read',
    publisher: '张德民',
    publisherAvatar: '男',
    org: '科技集团'
  },
  {
    id: 9,
    title: '云尚科技公司荣登 AI 大模型产业应用创新榜单',
    type: '研发新闻',
    publishTime: '2026-03-23',
    status: 'read',
    publisher: '郝仁',
    publisherAvatar: '男',
    org: '科技集团'
  },
  {
    id: 10,
    title: '云翔科技发布"3+1"AI 战略，推两大创新产品',
    type: '研发新闻',
    publishTime: '2026-03-20',
    status: 'read',
    publisher: '赵晞',
    publisherAvatar: '女',
    org: '科技集团'
  }
]);

/** 表格列 */
const columns: DataTableColumns<NewsRow> = [
  { type: 'selection', width: 40 },
  {
    title: '新闻标题',
    key: 'title',
    minWidth: 280,
    ellipsis: { tooltip: true }
  },
  { title: '新闻类型', key: 'type', width: 120 },
  {
    title: '发布时间',
    key: 'publishTime',
    width: 130,
    render: row => [
      h(NIcon, { key: 'icon', size: 14, style: 'margin-right:6px;vertical-align:middle' }, () =>
        h('i', { class: 'i-ant-design-calendar-outlined' })
      ),
      row.publishTime
    ]
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: row =>
      h(
        NTag,
        {
          size: 'small',
          bordered: false,
          type: row.status === 'unread' ? 'error' : 'info'
        },
        () => (row.status === 'unread' ? '未阅' : '已阅')
      )
  },
  {
    title: '发布人',
    key: 'publisher',
    width: 120,
    render: row =>
      h('div', { style: 'display:flex;align-items:center;gap:8px' }, [
        h(NAvatar, { size: 24, round: true, style: 'background:#8a8f99' }, () => row.publisherAvatar),
        row.publisher
      ])
  },
  { title: '所属组织', key: 'org', width: 120 },
  {
    title: '阅读情况',
    key: 'action',
    width: 100,
    render: row => h('a', { style: 'color:#1890ff;cursor:pointer', onClick: () => goDetail(row.id) }, '查看')
  }
];

/** 跳转详情 */
function goDetail(id: number) {
  router.push(`/info/news/detail/${id}`);
}

/** 新建信息（打开全屏模态窗口） */
function goPublish() {
  showPublish.value = true;
}

/** 重置 */
function handleReset() {
  keyword.value = '';
  activeTab.value = 'all';
}

/** 查询（静态数据，仅前端过滤） */
function handleSearch() {
  // TODO: 对接后端后改为 API 调用
  console.log('搜索', keyword.value, activeTab.value);
}
</script>

<template>
  <div class="info-news-list">
    <!-- 顶部筛选栏 -->
    <div class="filter-bar">
      <NRadioGroup v-model:value="activeTab" class="tab-group">
        <NRadio v-for="opt in tabOptions" :key="opt.value" :value="opt.value">
          {{ opt.label }}
        </NRadio>
      </NRadioGroup>

      <div class="search-area">
        <span class="search-label">新闻标题</span>
        <NInput v-model:value="keyword" placeholder="请输入" style="width: 220px" clearable />
        <NButton quaternary>展开</NButton>
        <NButton @click="handleReset">重置</NButton>
        <NButton type="primary" @click="handleSearch">查询</NButton>
        <NButton type="primary" @click="goPublish">
          <template #icon>
            <NIcon aria-hidden="true"><i class="i-ant-design-plus-outlined" /></NIcon>
          </template>
          新建信息
        </NButton>
      </div>
    </div>

    <!-- 新闻表格 -->
    <NTable :columns="columns" :data="tableData" :bordered="false" striped size="large" class="news-table" />
  </div>

  <!-- 新建信息全屏模态窗口 -->
  <InfoNewsPublish v-model:visible="showPublish" @success="handleSearch" />
</template>

<style scoped>
.info-news-list {
  padding: 0;
  background: #fff;
  min-height: 100%;
}

.filter-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  border-bottom: 1px solid #f0f0f0;
  flex-wrap: wrap;
  gap: 12px;
}

.tab-group {
  display: flex;
  gap: 24px;
}

.search-area {
  display: flex;
  align-items: center;
  gap: 8px;
}

.search-label {
  font-size: 14px;
  color: #333;
  white-space: nowrap;
}

.news-table {
  padding: 0 12px;
}
</style>
