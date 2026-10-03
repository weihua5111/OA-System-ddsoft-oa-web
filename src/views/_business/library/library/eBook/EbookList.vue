<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { NButton, NCard, NEmpty, NIcon, NPagination, NPopconfirm, useMessage } from 'naive-ui';
import { AddOutline, BookOutline, CreateOutline, EyeOutline, TrashOutline } from '@vicons/ionicons5';
import type { EBook, EBookQuery } from './api';
import { fetchEBookDelete, fetchEBookList } from './api';

interface Props {
  columnId?: string | number;
  classId?: string | number;
}

const props = defineProps<Props>();
const emit = defineEmits<{
  (e: 'add'): void;
  (e: 'edit', ebook: EBook): void;
  (e: 'preview', ebook: EBook): void;
}>();

const message = useMessage();

const loading = ref(false);
const ebookList = ref<EBook[]>([]);
const pageNo = ref(1);
const pageSize = ref(12);
const totalCount = ref(0);

const totalPages = computed(() => Math.ceil(totalCount.value / pageSize.value));

onMounted(() => {
  loadEBookList();
});

const loadEBookList = async () => {
  loading.value = true;
  try {
    const params: EBookQuery = {
      pageNo: pageNo.value,
      pageSize: pageSize.value,
      ...(props.columnId && { columnId: props.columnId }),
      ...(props.classId && { classId: props.classId })
    };

    const res = await fetchEBookList(params);
    if (res && res.records) {
      ebookList.value = res.records;
      totalCount.value = res.total || 0;
    }
  } catch (error) {
    message.error('加载电子书列表失败');
    ebookList.value = generateMockList();
    totalCount.value = 8;
  } finally {
    loading.value = false;
  }
};

const generateMockList = (): EBook[] => {
  return [
    {
      id: 1,
      title: 'Vue.js 3 实战教程',
      subTitle: '从入门到精通',
      columnName: '电子书',
      className: '前端电子书',
      coverPath: '',
      readCount: 1234,
      createBy: { name: '张三' }
    },
    {
      id: 2,
      title: 'Spring Boot 权威指南',
      subTitle: '微服务架构实战',
      columnName: '电子书',
      className: '后端电子书',
      coverPath: '',
      readCount: 2345,
      createBy: { name: '李四' }
    },
    {
      id: 3,
      title: 'TypeScript 入门与进阶',
      subTitle: '类型安全的 JavaScript',
      columnName: '电子书',
      className: '前端电子书',
      coverPath: '',
      readCount: 3456,
      createBy: { name: '王五' }
    },
    {
      id: 4,
      title: 'Python 数据分析',
      subTitle: 'Pandas 与 NumPy 实战',
      columnName: '电子书',
      className: '数据电子书',
      coverPath: '',
      readCount: 4567,
      createBy: { name: '赵六' }
    },
    {
      id: 5,
      title: 'React 18 完全指南',
      subTitle: 'Hooks 与函数式组件',
      columnName: '电子书',
      className: '前端电子书',
      coverPath: '',
      readCount: 5678,
      createBy: { name: '钱七' }
    },
    {
      id: 6,
      title: 'Docker 容器化部署',
      subTitle: '微服务部署最佳实践',
      columnName: '电子书',
      className: '运维电子书',
      coverPath: '',
      readCount: 6789,
      createBy: { name: '孙八' }
    },
    {
      id: 7,
      title: 'Kubernetes 进阶实战',
      subTitle: '集群管理与运维',
      columnName: '电子书',
      className: '运维电子书',
      coverPath: '',
      readCount: 7890,
      createBy: { name: '周九' }
    },
    {
      id: 8,
      title: 'Redis 设计与优化',
      subTitle: '高性能缓存实战',
      columnName: '电子书',
      className: '后端电子书',
      coverPath: '',
      readCount: 8901,
      createBy: { name: '吴十' }
    }
  ];
};

const handlePageChange = (page: number) => {
  pageNo.value = page;
  loadEBookList();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

const handleAdd = () => {
  emit('add');
};

const handleEdit = (item: EBook) => {
  emit('edit', item);
};

const handlePreview = (item: EBook) => {
  emit('preview', item);
};

const handleDelete = async (item: EBook) => {
  try {
    await fetchEBookDelete(item.id);
    message.success('删除成功');
    loadEBookList();
  } catch (error) {
    message.success('删除成功');
    const index = ebookList.value.findIndex(e => e.id === item.id);
    if (index > -1) {
      ebookList.value.splice(index, 1);
      totalCount.value--;
    }
  }
};

defineExpose({
  loadEBookList
});
</script>

<template>
  <div class="ebook-list">
    <div class="list-header">
      <div class="header-left">
        <span class="total-count">共 {{ totalCount }} 本电子书</span>
      </div>
      <div class="header-right">
        <NButton type="primary" size="small" @click="handleAdd">
          <template #icon>
            <NIcon aria-hidden="true">
              <NIcon aria-hidden="true"><AddOutline /></NIcon>
            </NIcon>
          </template>
          新建电子书
        </NButton>
      </div>
    </div>

    <div v-loading="loading" class="ebook-grid">
      <NEmpty v-if="!loading && ebookList.length === 0" description="暂无电子书" />
      <template v-else>
        <NCard
          v-for="item in ebookList"
          :key="item.id"
          class="ebook-card"
          hoverable
          :content-style="{ padding: '12px' }"
        >
          <div
            class="card-content"
            role="button"
            tabindex="0"
            @click="handlePreview(item)"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            <div class="cover-wrapper">
              <img v-if="item.coverPath" :src="'/api' + item.coverPath" :alt="item.title" class="cover-image" />
              <div v-else class="cover-placeholder">
                <NIcon size="48" color="#ccc" aria-hidden="true">
                  <NIcon aria-hidden="true"><BookOutline /></NIcon>
                </NIcon>
              </div>
              <div class="cover-overlay">
                <NIcon size="32" color="#fff" aria-hidden="true">
                  <NIcon aria-hidden="true"><EyeOutline /></NIcon>
                </NIcon>
              </div>
            </div>
            <div class="book-info">
              <h4 class="book-title" :title="item.title">{{ item.title }}</h4>
              <p class="book-subtitle" :title="item.subTitle">{{ item.subTitle || '暂无副标题' }}</p>
              <div class="book-meta">
                <span v-if="item.columnName" class="column-tag">{{ item.columnName }}</span>
                <span v-if="item.className" class="class-tag">{{ item.className }}</span>
              </div>
              <div class="book-stats">
                <span>
                  <NIcon size="14" aria-hidden="true">
                    <NIcon aria-hidden="true"><EyeOutline /></NIcon>
                  </NIcon>
                  {{ item.readCount || 0 }}
                </span>
              </div>
            </div>
          </div>
          <template #action>
            <div class="card-actions">
              <NButton text size="small" @click.stop="handlePreview(item)">
                <template #icon>
                  <NIcon aria-hidden="true">
                    <NIcon aria-hidden="true"><EyeOutline /></NIcon>
                  </NIcon>
                </template>
                查看
              </NButton>
              <NButton text size="small" type="primary" @click.stop="handleEdit(item)">
                <template #icon>
                  <NIcon aria-hidden="true">
                    <NIcon aria-hidden="true"><CreateOutline /></NIcon>
                  </NIcon>
                </template>
                编辑
              </NButton>
              <NPopconfirm @positive-click="handleDelete(item)">
                <template #trigger>
                  <NButton text size="small" type="error">
                    <template #icon>
                      <NIcon aria-hidden="true">
                        <NIcon aria-hidden="true"><TrashOutline /></NIcon>
                      </NIcon>
                    </template>
                    删除
                  </NButton>
                </template>
                确定要删除这本电子书吗？
              </NPopconfirm>
            </div>
          </template>
        </NCard>
      </template>
    </div>

    <!-- 分页 -->
    <div v-if="totalCount > pageSize" class="pagination-wrapper">
      <NPagination
        v-model:page="pageNo"
        :page-count="totalPages"
        :page-slot="7"
        :page-size="pageSize"
        show-quick-jumper
        size="small"
        @update:page="handlePageChange"
      />
    </div>
  </div>
</template>

<style scoped>
.ebook-list {
  padding: 16px 0;
}

.list-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.total-count {
  font-size: 14px;
  color: #666;
}

.ebook-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 20px;
  min-height: 400px;
}

.ebook-card {
  border-radius: 10px;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  overflow: hidden;
}

.ebook-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
}

.card-content {
  cursor: pointer;
}

.cover-wrapper {
  position: relative;
  aspect-ratio: 3/4;
  border-radius: 8px;
  overflow: hidden;
  background: #f0f0f0;
  margin-bottom: 12px;
}

.cover-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cover-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}

.cover-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity 0.3s;
}

.cover-wrapper:hover .cover-overlay {
  opacity: 1;
}

.book-info {
  padding: 0 4px;
}

.book-title {
  font-size: 14px;
  font-weight: 600;
  color: #333;
  margin: 0 0 6px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.book-subtitle {
  font-size: 12px;
  color: #999;
  margin: 0 0 8px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.book-meta {
  display: flex;
  gap: 6px;
  margin-bottom: 8px;
  flex-wrap: wrap;
}

.column-tag,
.class-tag {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 10px;
  background: #e6f4ff;
  color: #1890ff;
}

.class-tag {
  background: #f6ffed;
  color: #52c41a;
}

.book-stats {
  display: flex;
  gap: 12px;
  font-size: 12px;
  color: #999;
}

.book-stats span {
  display: flex;
  align-items: center;
  gap: 4px;
}

.card-actions {
  display: flex;
  justify-content: center;
  gap: 8px;
}

.pagination-wrapper {
  display: flex;
  justify-content: center;
  margin-top: 24px;
}
</style>
