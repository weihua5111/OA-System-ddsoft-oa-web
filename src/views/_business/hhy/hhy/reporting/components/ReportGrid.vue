<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NCard,
  NCheckbox,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NImage,
  NPagination,
  NSpace,
  NSpin,
  NTag,
  useMessage
} from 'naive-ui';
import { EyeOutline, GridOutline, HeartOutline } from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';

interface ReportItem {
  ureportId: string | number;
  ureportName: string;
  ureportType: string;
  description?: string;
  imagesUrl?: string;
  previewUrl?: string;
  ureportUrl?: string;
  createTime: string;
  createUser?: string;
  userNames?: string[];
  likeCount?: number;
  viewCount?: number;
}

const props = defineProps<{
  keyword?: string | null;
  type?: string | null;
  selectedRows?: any[];
}>();

const emit = defineEmits<{
  (e: 'selection-change', rows: any[]): void;
  (e: 'edit', record: ReportItem): void;
  (e: 'delete', record: ReportItem): void;
  (e: 'preview', record: ReportItem): void;
  (e: 'copy', record: ReportItem): void;
  (e: 'designer', record: ReportItem): void;
}>();

const message = useMessage();
const loading = ref(false);
const dataList = ref<ReportItem[]>([]);
const selectedKeys = ref<(string | number)[]>([]);

const pagination = reactive({
  page: 1,
  pageSize: 10
});

const totalPages = computed(() => Math.ceil(50 / pagination.pageSize));

const reportTypeMap: Record<string, string> = {
  sales: '销售报表',
  finance: '财务报表',
  operation: '运营报表',
  hr: '人力资源',
  analysis: '数据分析'
};

const loadData = async () => {
  loading.value = true;
  try {
    // Mock data
    const types = ['sales', 'finance', 'operation', 'hr', 'analysis'];
    dataList.value = Array.from({ length: 10 }, (_, i) => {
      const type = types[i % types.length];
      return {
        ureportId: `report_grid_${pagination.page}_${i + 1}`,
        ureportName: `${reportTypeMap[type]} ${pagination.page}-${i + 1}`,
        ureportType: type,
        description: `这是${reportTypeMap[type]}的详细描述`,
        imagesUrl: i % 2 === 0 ? `https://placehold.co/200x150/667eea/ffffff?text=${reportTypeMap[type]}` : undefined,
        previewUrl: `/report/preview/${pagination.page}_${i + 1}`,
        ureportUrl: `/report/designer/${pagination.page}_${i + 1}`,
        createTime: new Date(Date.now() - i * 86400000).toLocaleString(getLocale()),
        createUser: '管理员',
        likeCount: Math.floor(Math.random() * 100),
        viewCount: Math.floor(Math.random() * 1000)
      };
    });
  } catch (e) {
    message.error('加载报表列表失败');
    dataList.value = [];
  } finally {
    loading.value = false;
  }
};

const handleCardClick = (item: ReportItem) => {
  // Toggle selection on card click
};

const handleCheckboxChange = (item: ReportItem) => {
  const index = selectedKeys.value.indexOf(item.ureportId);
  if (index === -1) {
    selectedKeys.value.push(item.ureportId);
  } else {
    selectedKeys.value.splice(index, 1);
  }
  const selected = dataList.value.filter(item => selectedKeys.value.includes(item.ureportId));
  emit('selection-change', selected);
};

const reload = () => {
  pagination.page = 1;
  loadData();
};

const clearSelection = () => {
  selectedKeys.value = [];
};

defineExpose({ reload, clearSelection });

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="report-grid">
    <NSpin :show="loading">
      <NGrid :cols="5" :x-gap="16" :y-gap="16">
        <NGi v-for="item in dataList" :key="item.ureportId">
          <NCard
            class="report-card"
            :class="{ selected: selectedKeys.includes(item.ureportId) }"
            hoverable
            @click="handleCardClick(item)"
          >
            <template #header>
              <div class="card-header">
                <NCheckbox
                  :checked="selectedKeys.includes(item.ureportId)"
                  @click.stop
                  @update:checked="handleCheckboxChange(item)"
                />
                <NImage
                  v-if="item.imagesUrl"
                  :src="item.imagesUrl"
                  width="100%"
                  height="140"
                  object-fit="cover"
                  style="border-radius: 4px"
                  preview-disabled
                />
                <div v-else class="default-cover">
                  <NIcon :component="GridOutline" size="48" aria-hidden="true" />
                </div>
              </div>
            </template>

            <div class="card-body">
              <div class="report-name" :title="item.ureportName">
                {{ item.ureportName }}
              </div>
              <div class="report-meta">
                <NTag size="tiny" type="info">
                  {{ reportTypeMap[item.ureportType] || item.ureportType }}
                </NTag>
              </div>
              <div class="report-stats">
                <span class="stat-item">
                  <NIcon :component="HeartOutline" aria-hidden="true" />
                  {{ item.likeCount || 0 }}
                </span>
                <span class="stat-item">
                  <NIcon :component="EyeOutline" aria-hidden="true" />
                  {{ item.viewCount || 0 }}
                </span>
              </div>
            </div>

            <template #footer>
              <NSpace justify="space-between" align="center">
                <span class="create-time">{{ item.createTime?.slice(0, 10) }}</span>
                <NSpace size="small">
                  <NButton size="tiny" quaternary @click.stop="emit('preview', item)">预览</NButton>
                  <NButton size="tiny" quaternary type="primary" @click.stop="emit('edit', item)">编辑</NButton>
                </NSpace>
              </NSpace>
            </template>
          </NCard>
        </NGi>
      </NGrid>

      <div v-if="dataList.length === 0" class="empty-wrapper">
        <NEmpty description="暂无报表数据" size="large" />
      </div>

      <div class="pagination-wrapper">
        <NPagination v-model:page="pagination.page" :page-count="totalPages" :page-slot="5" @update:page="loadData" />
      </div>
    </NSpin>
  </div>
</template>

<style scoped>
.report-grid {
  margin-top: 16px;
}

.report-card {
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.report-card.selected {
  border-color: #667eea;
  box-shadow: 0 0 0 2px rgba(102, 126, 234, 0.2);
}

.card-header {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.default-cover {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 140px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 4px;
  color: #fff;
}

.card-body {
  padding: 12px 0;
}

.report-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-bottom: 8px;
}

.report-meta {
  margin-bottom: 8px;
}

.report-stats {
  display: flex;
  gap: 16px;
  font-size: 12px;
  color: var(--text-3);
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 4px;
}

.create-time {
  font-size: 12px;
  color: var(--text-3);
}

.empty-wrapper {
  padding: 60px 0;
}

.pagination-wrapper {
  display: flex;
  justify-content: center;
  margin-top: 20px;
}
</style>
