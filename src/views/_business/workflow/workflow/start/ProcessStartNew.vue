<script setup lang="ts">
/**
 * 简单卡片列表 - ProcessStartNew
 * 对应j前端 ProcessStartNew.vue
 *
 * 功能:
 * 1. 左侧分类树（业务分类，带实例数量）
 * 2. 右侧流程卡片列表（自适应高度）
 * 3. 卡片悬浮显示气泡操作菜单
 * 4. 操作：发起 / 查看 / 收藏 / 取消收藏
 */
import { defineOptions } from 'vue';
import { useRouter } from 'vue-router';
import { reactive, ref, onMounted, h, computed } from 'vue';
import {
  NCard,
  NButton,
  NInput,
  NSpace,
  NSpin,
  NTree,
  NEmpty,
  NPopconfirm,
  NPopover,
  useMessage,
  NCardMeta,
  type TreeOption
} from 'naive-ui';
import { $t } from '@/locales';
import {
  fetchCategoryDeployTree,
  fetchLoadProcs,
  fetchStartProcess,
  fetchFavoriteProcess,
  fetchCancelFavoriteProcess
} from '@/service/api/workflow';
import type { FlowDefinition, FlowCategory } from '@/service/api/workflow/types';

defineOptions({ name: 'ProcessStartNew' });

const router = useRouter();
const message = useMessage();

// ==================== 状态 ====================
const loading = ref(false);
const treeLoading = ref(false);

// 分类树
const categoryTree = ref<FlowCategory[]>([]);
const expandedKeys = ref<string[]>([]);
const selectedCategoryId = ref<string | null>(null);

// 流程列表
const flowList = ref<FlowDefinition[]>([]);

// 搜索
const searchKeyword = ref('');

// 发起弹窗
const startModalVisible = ref(false);
const startLoading = ref(false);
const currentFlow = ref<FlowDefinition | null>(null);
const startForm = reactive({
  title: '',
  urgency: 'general' as 'general' | 'urgent' | 'very_urgent'
});
const urgencyOptions = [
  { label: '一般', value: 'general' },
  { label: '紧急', value: 'urgent' },
  { label: '非常紧急', value: 'very_urgent' }
];

// ==================== 计算属性 ====================
const filteredFlowList = computed(() => {
  if (!searchKeyword.value) return flowList.value;
  const keyword = searchKeyword.value.toLowerCase();
  return flowList.value.filter(
    flow =>
      flow.name.toLowerCase().includes(keyword) ||
      flow.description?.toLowerCase().includes(keyword)
  );
});

// ==================== 方法 ====================

/** 加载分类树 */
async function loadCategoryTree() {
  treeLoading.value = true;
  try {
    const res = await fetchCategoryDeployTree();
    categoryTree.value = res.data || [];
    // 默认展开第一层
    expandedKeys.value = (res.data || []).map((c: FlowCategory) => c.id);
  } catch {
    message.error($t('workflow.fail'));
  } finally {
    treeLoading.value = false;
  }
}

/** 加载流程列表 */
async function loadData() {
  loading.value = true;
  try {
    const params: Record<string, any> = {
      kind: 'query',
      page: 1,
      size: 500
    };
    if (selectedCategoryId.value) {
      params.cateId = selectedCategoryId.value;
    }
    const res = await fetchLoadProcs(params);
    flowList.value = res.data || [];
  } catch {
    message.error($t('workflow.fail'));
  } finally {
    loading.value = false;
  }
}

/** 分类树选择 */
function handleTreeSelect(keys: string[], option: TreeOption[]) {
  selectedCategoryId.value = keys[0] || null;
  loadData();
}

/** 搜索 */
function handleSearch() {
  // 搜索在前端过滤，无需重新请求
}

/** 发起流程 */
function handleStartFlow(row: FlowDefinition) {
  currentFlow.value = row;
  startForm.title = row.name;
  startForm.urgency = 'general';
  startModalVisible.value = true;
}

/** 确认发起 */
async function handleConfirmStart() {
  if (!startForm.title.trim()) {
    message.warning('请输入业务标题');
    return;
  }
  startLoading.value = true;
  try {
    const res = await fetchStartProcess({
      procId: currentFlow.value?.id || '',
      title: startForm.title,
      urgency: startForm.urgency
    });
    message.success('发起成功');
    startModalVisible.value = false;
    if (res.data?.instId) {
      // 20260718-修复：发起成功后跳转到流程详情页（form-detail）
      // 不带 view=true，保持编辑模式（可填写表单并提交审批）
      const instId = res.data.instId;
      const procId = currentFlow.value?.id || '';
      router.push(`/workflow/form-detail/${instId}/${encodeURIComponent(procId)}?instId=${instId}&procId=${encodeURIComponent(procId)}`);
    }
  } catch {
    message.error($t('workflow.fail'));
  } finally {
    startLoading.value = false;
  }
}

/** 查看流程图 */
function handleViewImage(row: FlowDefinition) {
  window.open(`${window.location.origin}/workflow/process/bpmn?procId=${row.id}`, '_blank');
}

/** 收藏 */
async function handleFavorite(row: FlowDefinition) {
  try {
    await fetchFavoriteProcess(row.id);
    message.success('收藏成功');
    loadData();
  } catch {
    message.error($t('workflow.fail'));
  }
}

/** 取消收藏 */
async function handleCancelFavorite(row: FlowDefinition) {
  try {
    await fetchCancelFavoriteProcess(row.id);
    message.success('取消收藏成功');
    loadData();
  } catch {
    message.error($t('workflow.fail'));
  }
}

/** 刷新 */
function handleRefresh() {
  loadCategoryTree();
  loadData();
}

// ==================== 生命周期 ====================
onMounted(() => {
  loadCategoryTree();
  loadData();
});
</script>

<template>
  <div class="process-start-new h-full flex">
    <!-- 左侧分类树 -->
    <aside class="w-56 flex-shrink-0 border-r border-gray-200 dark:border-gray-700 overflow-auto">
      <NCard
        :title="$t('workflow.category')"
        :bordered="false"
        class="h-full"
        :content-style="{ padding: '12px' }"
      >
        <template #header-extra>
          <NButton size="tiny" quaternary @click="loadCategoryTree">
            <template #icon>
              <span class="text-gray-400">↻</span>
            </template>
          </NButton>
        </template>

        <NSpin :show="treeLoading">
          <NTree
            v-model:expanded-keys="expandedKeys"
            :data="categoryTree"
            :selected-keys="selectedCategoryId ? [selectedCategoryId] : []"
            block-line
            selectable
            @update:selected-keys="handleTreeSelect"
          />
        </NSpin>
      </NCard>
    </aside>

    <!-- 右侧内容 -->
    <main class="flex-1 overflow-auto p-4">
      <NCard :bordered="false">
        <template #header>
          <div class="flex items-center justify-between">
            <span class="text-base font-medium">流程列表</span>
            <NSpace>
              <NInput
                v-model:value="searchKeyword"
                placeholder="搜索流程..."
                clearable
                style="width: 200px"
                @keyup.enter="handleSearch"
              />
              <NButton @click="handleRefresh">
                {{ $t('common.refresh') }}
              </NButton>
            </NSpace>
          </div>
        </template>

        <NSpin :show="loading">
          <!-- 卡片列表 -->
          <div v-if="filteredFlowList.length > 0" class="flow-card-grid">
            <div
              v-for="flow in filteredFlowList"
              :key="flow.id"
              class="flow-card-item"
            >
              <NPopover trigger="hover" placement="bottom" :delay="100">
                <template #trigger>
                  <NCard
                    hoverable
                    class="flow-card cursor-pointer"
                    :content-style="{ padding: '15px 20px', textAlign: 'center' }"
                  >
                    <div class="flow-name">{{ flow.name }}</div>
                  </NCard>
                </template>
                <div class="card-actions">
                  <NButton size="small" type="primary" block @click="handleStartFlow(flow)">
                    发起
                  </NButton>
                  <NButton size="small" type="default" block @click="handleViewImage(flow)">
                    查看
                  </NButton>
                    <NPopconfirm
                    v-if="(flow as any).collection"
                    @positive-click="handleCancelFavorite(flow)"
                  >
                    <template #trigger>
                      <NButton size="small" type="warning" block>取消收藏</NButton>
                    </template>
                    <template #default><span>确认取消收藏？</span></template>
                  </NPopconfirm>
                  <NPopconfirm
                    v-else
                    @positive-click="handleFavorite(flow)"
                  >
                    <template #trigger>
                      <NButton size="small" type="default" block>收藏</NButton>
                    </template>
                    <template #default><span>确认收藏？</span></template>
                  </NPopconfirm>
                </div>
              </NPopover>
            </div>
          </div>

          <NEmpty v-else description="暂无数据" />
        </NSpin>
      </NCard>
    </main>

    <!-- 发起流程弹窗 -->
    <NModal
      v-model:show="startModalVisible"
      preset="dialog"
      title="发起流程"
      positive-text="确认发起"
      negative-text="取消"
      :loading="startLoading"
      style="width: 500px"
      @positive-click="handleConfirmStart"
    >
      <NAlert type="info" style="margin-bottom: 16px">
        当前流程：<strong>{{ currentFlow?.name }}</strong>
      </NAlert>
      <NSpace vertical size="large" style="width: 100%">
        <div>
          <div class="form-label">业务标题</div>
          <NInput
            v-model:value="startForm.title"
            placeholder="请输入业务标题"
            style="width: 100%"
          />
        </div>
        <div>
          <div class="form-label">紧急程度</div>
          <NSelect
            v-model:value="startForm.urgency"
            :options="urgencyOptions"
            style="width: 100%"
          />
        </div>
      </NSpace>
    </NModal>
  </div>
</template>

<style scoped>
.flow-card-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 20px;
  margin-left: 16px;
}

.flow-card-item {
  display: inline-block;
  margin-bottom: 20px;
}

.flow-card {
  width: 288px;
  border-radius: 6px;
  transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
}

.flow-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  transform: translateY(-2px);
}

.flow-name {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 14px;
  color: #333;
}

.card-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 120px;
}

.form-label {
  font-weight: 500;
  margin-bottom: 8px;
  color: #333;
}
</style>
