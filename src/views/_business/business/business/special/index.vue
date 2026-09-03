<script setup lang="ts">
import { computed, h, onMounted, ref } from 'vue';
import {
  NCard, NButton, NDataTable, NInput, NIcon, NModal, NForm, NFormItem,
  NSpace, NPopconfirm, NTag, NEmpty, NSpin, NGrid, NGi, NTabPane, NTabs,
  NSwitch, NImage, useMessage, NAlert
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { useRouter } from 'vue-router';
import {
  fetchServiceSpecialList,
  fetchWorkSpecialList,
  fetchAppSpecialList,
  saveServiceSpecial,
  saveWorkSpecial,
  saveAppSpecial,
  deleteServiceSpecial,
  deleteWorkSpecial,
  deleteAppSpecial,
} from '@/service/api/modules/businessSpecial';
import type { SpecialDTO } from '@/service/api/modules/businessSpecial';

defineOptions({ name: 'BusinessSpecialIndex' });

const message = useMessage();
const router = useRouter();
const loading = ref(false);
const activeTab = ref('service');

// 搜索
const searchKeyword = ref('');

// 三类数据
const serviceData = ref<SpecialDTO[]>([]);
const workData = ref<SpecialDTO[]>([]);
const appData = ref<SpecialDTO[]>([]);

// 弹窗
const modalVisible = ref(false);
const modalLoading = ref(false);
const isEdit = ref(false);
const currentItem = ref<Partial<SpecialDTO>>({});

// 通用表格列
function getColumns(type: string): DataTableColumns<SpecialDTO> {
  return [
    {
      title: '图标',
      key: 'iconUrl',
      width: 70,
      render: (row) => row.iconUrl
        ? h(NImage, { src: row.iconUrl, width: 40, height: 40, objectFit: 'cover', style: 'border-radius: 8px' })
        : h('div', { class: 'icon-placeholder' }, '📁')
    },
    { title: '名称', key: 'name', width: 160 },
    { title: '标题', key: 'title', width: 160 },
    { title: '路由URL', key: 'routeUrl', width: 180, ellipsis: { tooltip: true } },
    {
      title: '状态',
      key: 'status',
      width: 80,
      render: (row) => h(NTag, { type: row.status === '1' ? 'success' : 'default', size: 'small' }, {
        default: () => row.status === '1' ? '启用' : '禁用'
      })
    },
    { title: '浏览', key: 'viewCount', width: 80 },
    { title: '点赞', key: 'likeCount', width: 80 },
    { title: '创建时间', key: 'createTime', width: 160 },
    {
      title: '操作',
      key: 'actions',
      width: 200,
      fixed: 'right',
      render: (row) =>
        h(NSpace, { size: 12 }, {
          default: () => [
            h(NButton, { size: 'small', type: 'primary', text: true, onClick: () => handleEdit(row, type) }, { default: () => '编辑' }),
            h(NButton, { size: 'small', type: 'info', text: true, onClick: () => handleView(row) }, { default: () => '预览' }),
            h(NPopconfirm, {
              onPositiveClick: () => handleDelete(row.id!, type)
            }, {
              trigger: () => h(NButton, { size: 'small', type: 'error', text: true }, { default: () => '删除' }),
              default: () => `确认删除「${row.name}」？`
            })
          ]
        })
    }
  ];
}

async function loadData() {
  loading.value = true;
  try {
    const [s, w, a] = await Promise.all([
      fetchServiceSpecialList().catch(() => ({ data: [] })),
      fetchWorkSpecialList().catch(() => ({ data: [] })),
      fetchAppSpecialList().catch(() => ({ data: [] }))
    ]);
    serviceData.value = s.data || [];
    workData.value = w.data || [];
    appData.value = a.data || [];
  } finally {
    loading.value = false;
  }
}

async function handleEdit(row?: SpecialDTO, type?: string) {
  if (row?.id) {
    currentItem.value = { ...row };
    isEdit.value = true;
  } else {
    currentItem.value = { status: '1', sortOrder: 0 };
    isEdit.value = false;
  }
  modalVisible.value = true;
}

function handleView(row: SpecialDTO) {
  if (row.routeUrl) {
    window.open(row.routeUrl, '_blank');
  } else {
    message.warning('暂无预览地址');
  }
}

async function handleDelete(id: string, type: string) {
  try {
    if (type === 'service') await deleteServiceSpecial(id);
    else if (type === 'work') await deleteWorkSpecial(id);
    else await deleteAppSpecial(id);
    message.success('删除成功');
    loadData();
  } catch {
    message.error('删除失败');
  }
}

async function handleSave() {
  modalLoading.value = true;
  try {
    if (activeTab.value === 'service') await saveServiceSpecial(currentItem.value as SpecialDTO);
    else if (activeTab.value === 'work') await saveWorkSpecial(currentItem.value as SpecialDTO);
    else await saveAppSpecial(currentItem.value as SpecialDTO);
    message.success(isEdit.value ? '更新成功' : '新增成功');
    modalVisible.value = false;
    loadData();
  } catch {
    message.error('保存失败');
  } finally {
    modalLoading.value = false;
  }
}

function handleTabChange(tab: string) {
  activeTab.value = tab;
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="special-container">
    <!-- 页面标题 -->
    <div class="page-header">
      <h1 class="page-title">
        <n-icon size="24" color="#667eea" aria-hidden="true"><i class="i-ant-design-appstore-outlined" /></n-icon>
        业务专题管理
      </h1>
      <n-button type="primary" @click="handleEdit()">
        <template #icon><n-icon aria-hidden="true"><i class="i-ant-design-plus-outlined" /></n-icon></template>
        新建专题
      </n-button>
    </div>

    <!-- 统计 -->
    <n-grid :cols="3" :x-gap="16" :y-gap="16" class="stat-row">
      <n-gi>
        <n-card size="small" class="stat-card" hoverable @click="activeTab = 'service'; loadData()">
          <div class="stat-content">
            <n-icon size="32" color="#667eea" aria-hidden="true"><i class="i-ant-design-cloud-server-outlined" /></n-icon>
            <div class="stat-info">
              <div class="stat-value">{{ serviceData.length }}</div>
              <div class="stat-label">服务专题</div>
            </div>
          </div>
        </n-card>
      </n-gi>
      <n-gi>
        <n-card size="small" class="stat-card" hoverable @click="activeTab = 'work'; loadData()">
          <div class="stat-content">
            <n-icon size="32" color="#18a058" aria-hidden="true"><i class="i-ant-design-branches-outlined" /></n-icon>
            <div class="stat-info">
              <div class="stat-value">{{ workData.length }}</div>
              <div class="stat-label">办事专题</div>
            </div>
          </div>
        </n-card>
      </n-gi>
      <n-gi>
        <n-card size="small" class="stat-card" hoverable @click="activeTab = 'app'; loadData()">
          <div class="stat-content">
            <n-icon size="32" color="#d46b08" aria-hidden="true"><i class="i-ant-design-desktop-outlined" /></n-icon>
            <div class="stat-info">
              <div class="stat-value">{{ appData.length }}</div>
              <div class="stat-label">系统专题</div>
            </div>
          </div>
        </n-card>
      </n-gi>
    </n-grid>

    <!-- 专题Tab切换 -->
    <n-card class="main-card">
      <n-tabs
        v-model:value="activeTab"
        type="line"
        animated
        @update:value="handleTabChange"
      >
        <n-tab-pane name="service" tab="服务专题">
          <n-data-table
            :columns="getColumns('service')"
            :data="serviceData"
            :loading="loading"
            :pagination="{ pageSize: 20 }"
            :scroll-x="1200"
            :row-key="(row: SpecialDTO) => row.id"
          />
        </n-tab-pane>
        <n-tab-pane name="work" tab="办事专题">
          <n-data-table
            :columns="getColumns('work')"
            :data="workData"
            :loading="loading"
            :pagination="{ pageSize: 20 }"
            :scroll-x="1200"
            :row-key="(row: SpecialDTO) => row.id"
          />
        </n-tab-pane>
        <n-tab-pane name="app" tab="系统专题">
          <n-data-table
            :columns="getColumns('app')"
            :data="appData"
            :loading="loading"
            :pagination="{ pageSize: 20 }"
            :scroll-x="1200"
            :row-key="(row: SpecialDTO) => row.id"
          />
        </n-tab-pane>
      </n-tabs>
    </n-card>

    <!-- 编辑弹窗 -->
    <n-modal
      v-model:show="modalVisible"
      :title="isEdit ? '编辑专题' : '新建专题'"
      preset="card"
      style="width: 680px; max-width: 90vw"
    >
      <n-spin :show="modalLoading">
        <n-form label-placement="left" label-width="100">
          <n-grid :cols="2" :x-gap="16">
            <n-gi>
              <n-form-item label="专题名称" required>
                <n-input v-model:value="currentItem.name" placeholder="输入专题名称" />
              </n-form-item>
            </n-gi>
            <n-gi>
              <n-form-item label="标题">
                <n-input v-model:value="currentItem.title" placeholder="输入显示标题" />
              </n-form-item>
            </n-gi>
            <n-gi>
              <n-form-item label="副标题">
                <n-input v-model:value="currentItem.subTitle" placeholder="副标题" />
              </n-form-item>
            </n-gi>
            <n-gi>
              <n-form-item label="路由URL">
                <n-input v-model:value="currentItem.routeUrl" placeholder="如 /service/xxx" />
              </n-form-item>
            </n-gi>
            <n-gi>
              <n-form-item label="排序号">
                <n-input-number v-model:value="currentItem.sortOrder" :min="0" :max="9999" style="width: 100%" />
              </n-form-item>
            </n-gi>
            <n-gi>
              <n-form-item label="状态">
                <n-switch
                  v-model:value="currentItem.status"
                  checked-value="1"
                  unchecked-value="0"
                  :unchecked-text="'禁用'"
                  :checked-text="'启用'"
                />
              </n-form-item>
            </n-gi>
            <n-gi span="2">
              <n-form-item label="图标URL">
                <n-input v-model:value="currentItem.iconUrl" placeholder="输入图标URL" />
              </n-form-item>
            </n-gi>
            <n-gi span="2">
              <n-form-item label="封面图">
                <n-input v-model:value="currentItem.coverImage" placeholder="输入封面图URL" />
              </n-form-item>
            </n-gi>
            <n-gi span="2">
              <n-form-item label="描述">
                <n-input v-model:value="currentItem.description" type="textarea" :rows="2" placeholder="专题描述" />
              </n-form-item>
            </n-gi>
            <n-gi span="2">
              <n-form-item label="启用权限控制">
                <n-switch
                  v-model:value="currentItem.enableAuth"
                  checked-value="1"
                  unchecked-value="0"
                />
              </n-form-item>
            </n-gi>
          </n-grid>
        </n-form>
      </n-spin>
      <template #footer>
        <n-space justify="end">
          <n-button @click="modalVisible = false">取消</n-button>
          <n-button type="primary" :loading="modalLoading" @click="handleSave">保存</n-button>
        </n-space>
      </template>
    </n-modal>
  </div>
</template>

<style scoped>
.special-container {
  padding: 20px;
}

.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.page-title {
  font-size: 20px;
  font-weight: 600;
  color: #1a1a2e;
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0;
}

.stat-row {
  margin-bottom: 16px;
}

.stat-card {
  cursor: pointer;
}

.stat-content {
  display: flex;
  align-items: center;
  gap: 16px;
}

.stat-info {
  flex: 1;
}

.stat-value {
  font-size: 24px;
  font-weight: 700;
  color: #1a1a2e;
  line-height: 1.2;
}

.stat-label {
  font-size: 13px;
  color: #86909c;
  margin-top: 4px;
}

.main-card {
  margin-top: 0;
}

.icon-placeholder {
  width: 40px;
  height: 40px;
  border-radius: 8px;
  background: #f0f0f0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
}
</style>
