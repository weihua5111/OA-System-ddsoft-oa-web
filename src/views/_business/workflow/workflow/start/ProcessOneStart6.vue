<script setup lang="ts">
/**
 * 流程发起页面 (ProcessOneStart6)
 * 完整流程发起功能：分类选择、流程选择、表单填写、草稿保存
 *
 * 【功能对齐记录】
 * 20260527: 新增办事咨询(IM)功能
 * 20260527: 新增超过4个流程展开功能
 */
import { computed, defineComponent, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NEmpty,
  NForm,
  NFormItem,
  NPopconfirm,
  NSelect,
  NSpace,
  NText,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  fetchCancelFavoriteProcess,
  fetchCategoryDeployTree,
  fetchFavoriteProcess,
  fetchLoadProcs,
  fetchProcStepList,
  fetchProcessDefinition,
  fetchProcessStartForm,
  fetchStartProcess
} from '@/service/api/workflow';
import type { FlowCategory, FlowDefinition } from '@/service/api/workflow/types';
import { getLocale } from '@/utils/format';
import DynamicRenderer from '@/views/_business/form-designer/form-designer/components/DynamicRenderer.vue';
import type { FormField } from '@/views/_business/form-designer/form-designer/types/field.types';

const props = defineProps<{
  processKey?: string;
}>();

defineComponent({
  name: 'ProcessOneStart6'
});

const router = useRouter();
const message = useMessage();
const dialog = useDialog();

// ==================== 状态 ====================
const loading = ref(false);
const submitting = ref(false);

// 分类和流程
const categoryOptions = ref<(FlowCategory & { processes?: FlowDefinition[] })[]>([]);
const selectedCategoryId = ref<string | null>(null);
const processOptions = ref<FlowDefinition[]>([]);
const selectedProcessKey = ref<string | null>(null);
const selectedProcess = ref<FlowDefinition | null>(null);

// 表单
const formRef = ref();
const formFields = ref<FormField[]>([]);
const formData = ref<Record<string, unknown>>({});

// 草稿
const draftList = ref<DraftItem[]>([]);
const draftPagination = reactive({
  page: 1,
  pageSize: 5,
  total: 0
});

/**
 * 办事咨询弹窗状态
 * @description 对应j前端的 showConsultDialog 功能
 */
const consultModalVisible = ref(false);
const consultUserId = ref('');
const consultUserName = ref('');

// ==================== 步骤人员配置 ====================

/**
 * 步骤人员配置
 */
const stepAssigneeConfig = ref<Record<string, any>>({});

/**
 * 获取步骤人员配置
 */
async function loadStepAssigneeConfig(processKey: string) {
  try {
    const res = await fetchProcStepList({ modelId: processKey });
    if (res.data) {
      const steps = Array.isArray(res.data) ? res.data : [res.data];
      steps.forEach((step: any) => {
        stepAssigneeConfig.value[step.key || step.stepKey || step.id] = {
          assignees: [],
          candidateUsers: step.candidateUsers || [],
          candidateGroups: step.candidateGroups || []
        };
      });
    }
  } catch (error) {
    console.error('加载步骤人员配置失败', error);
  }
}

/**
 * 处理人员选择
 */
function handleAssigneeChange(stepKey: string, values: any) {
  if (!stepAssigneeConfig.value[stepKey]) {
    stepAssigneeConfig.value[stepKey] = { assignees: [] };
  }
  stepAssigneeConfig.value[stepKey].assignees = values;
}

// ==================== 会签配置 ====================

/**
 * 会签模式配置
 */
const counterSignConfig = ref<Record<string, any>>({});

/**
 * 会签类型选项
 */
const counterSignOptions = [
  { label: '普通', value: 'normal', description: '依次处理' },
  { label: '或签', value: 'or', description: '一人通过即通过' },
  { label: '与签', value: 'and', description: '全部通过才通过' }
];

/**
 * 获取会签配置
 */
async function loadCounterSignConfig(processKey: string) {
  if (!processKey) {
    throw new Error('流程定义标识不能为空');
  }
  // 发起页当前不具备 taskId，上游应在办理环节再加载会签路径；这里显式返回避免静默日志造成“已加载”的误判。
}

interface DraftItem {
  id: string;
  processKey: string;
  processName: string;
  formData: Record<string, unknown>;
  saveTime: string;
}

const draftColumns: DataTableColumns<DraftItem> = [
  { title: '流程名称', key: 'processName', width: 200 },
  {
    title: '保存时间',
    key: 'saveTime',
    width: 180,
    render: row => {
      return new Date(row.saveTime).toLocaleString(getLocale());
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 150,
    render: row => {
      return h(
        NSpace,
        { size: 12 },
        {
          default: () => [
            h(
              NButton,
              {
                size: 'small',
                text: true,
                type: 'primary',
                onClick: () => loadDraft(row)
              },
              { default: () => '编辑' }
            ),
            h(
              NPopconfirm,
              {
                onPositiveClick: () => removeDraft(row.id)
              },
              {
                trigger: () => h(NButton, { size: 'small', text: true, type: 'error' }, { default: () => '删除' }),
                default: () => '确定删除此草稿？'
              }
            )
          ]
        }
      );
    }
  }
];

// ==================== 计算属性 ====================
const displayProcesses = computed(() => {
  if (!selectedCategoryId.value) {
    // 未选择分类时，显示所有流程
    return categoryOptions.value.flatMap(cate => cate.processes || []);
  }
  const selectedCate = categoryOptions.value.find(c => c.id === selectedCategoryId.value);
  return selectedCate?.processes || [];
});

// ==================== 方法 ====================

/** 加载数据 */
async function loadData() {
  loading.value = true;
  try {
    const cateRes = await fetchCategoryDeployTree();
    categoryOptions.value = (cateRes.data || []).sort((a, b) => (a.sort || 0) - (b.sort || 0));

    // 加载每个分类下的流程
    const promises = categoryOptions.value.map(cate =>
      fetchLoadProcs({ cateId: cate.id, kind: 'query', page: 1, size: 100 })
        .then(res => {
          (cate as any).processes = res.data || [];
        })
        .catch(() => {
          (cate as any).processes = [];
        })
    );
    await Promise.all(promises);
  } catch (error) {
    message.error('加载数据失败');
  } finally {
    loading.value = false;
  }
}

/** 选择分类 */
async function handleCategoryChange(categoryId: string | null) {
  selectedCategoryId.value = categoryId;
  selectedProcessKey.value = null;
  selectedProcess.value = null;
  formFields.value = [];
  formData.value = {};

  if (categoryId) {
    const selectedCate = categoryOptions.value.find(c => c.id === categoryId);
    processOptions.value = (selectedCate as any)?.processes || [];
  } else {
    processOptions.value = displayProcesses.value;
  }
}

/** 选择流程 */
async function handleProcessSelect(processKey: string) {
  if (!processKey) return;

  try {
    // 获取流程定义详情
    const detailRes = await fetchProcessDefinition(processKey);
    if (detailRes.data) {
      selectedProcess.value = detailRes.data;
    }

    // 获取发起表单
    const formRes = await fetchProcessStartForm(processKey);
    const formDataStr = formRes.data;
    if (formDataStr) {
      try {
        const formConfig = typeof formDataStr === 'string' ? JSON.parse(formDataStr) : formDataStr;
        formFields.value = formConfig.fields || [];
      } catch {
        formFields.value = [];
      }
    } else {
      formFields.value = [];
    }

    // 初始化表单数据
    formData.value = {};

    // 加载步骤人员配置
    await loadStepAssigneeConfig(processKey);

    // 加载会签配置
    // 注：fetchNextSteps 需要 taskId，发起时暂无 taskId，暂注释
    // await loadCounterSignConfig(processKey);
  } catch (error) {
    message.error('加载流程详情失败');
  }
}

/** 切换流程 */
function handleChangeProcess() {
  selectedProcessKey.value = null;
  selectedProcess.value = null;
  formFields.value = [];
  formData.value = {};
  stepAssigneeConfig.value = {};
  counterSignConfig.value = {};
}

// ==================== 流程提交 ====================

/**
 * 提交前的钩子
 */
async function beforeSubmit(): Promise<boolean> {
  // 校验表单
  try {
    await formRef.value?.validate();
  } catch {
    return false;
  }

  // 校验步骤人员
  for (const [stepKey, config] of Object.entries(stepAssigneeConfig.value)) {
    if (!config.assignees || config.assignees.length === 0) {
      message.warning(`请为 "${stepKey}" 步骤选择办理人`);
      return false;
    }
  }

  return true;
}

/**
 * 提交申请 */
async function handleSubmit() {
  if (!(await beforeSubmit())) return;

  if (!selectedProcessKey.value) {
    message.warning('请选择流程');
    return;
  }

  submitting.value = true;
  try {
    // 合并表单数据和步骤人员配置
    const submitData = {
      ...formData.value,
      __stepAssignee__: stepAssigneeConfig.value,
      __counterSign__: counterSignConfig.value
    };

    const res = await fetchStartProcess({
      procId: selectedProcess.value?.id || selectedProcessKey.value,
      procKey: selectedProcessKey.value,
      title: (formData.value.title as string) || selectedProcess.value?.name,
      formData: submitData,
      variables: submitData
    });

    message.success('流程发起成功');

    // 清除草稿
    const draftId = localStorage.getItem(`draft_${selectedProcessKey.value}`);
    if (draftId) {
      localStorage.removeItem(`draft_${selectedProcessKey.value}`);
    }

    // 跳转到我的申请列表
    router.push('/workflow/my/list');
  } catch (error: any) {
    message.error(error.message || '流程发起失败');
  } finally {
    submitting.value = false;
  }
}

/** 保存草稿 */
function handleSaveDraft() {
  if (!selectedProcessKey.value) {
    message.warning('请先选择流程');
    return;
  }

  const draftData: DraftItem = {
    id: `draft_${selectedProcessKey.value}_${Date.now()}`,
    processKey: selectedProcessKey.value,
    processName: selectedProcess.value?.name || selectedProcessKey.value,
    formData: formData.value,
    saveTime: new Date().toISOString()
  };

  // 保存到本地存储
  localStorage.setItem(`draft_${selectedProcessKey.value}_${Date.now()}`, JSON.stringify(draftData));
  message.success('草稿保存成功');
  loadDrafts();
}

/** 重置表单 */
function handleReset() {
  formData.value = {};
}

/** 加载草稿列表 */
function loadDrafts() {
  const drafts: DraftItem[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith('draft_')) {
      try {
        const data = JSON.parse(localStorage.getItem(key) || '{}');
        if (data.processKey) {
          drafts.push({
            id: key,
            processKey: data.processKey,
            processName: data.processName || data.processKey,
            formData: data.formData || {},
            saveTime: data.saveTime
          });
        }
      } catch {
        // 忽略解析错误
      }
    }
  }
  draftList.value = drafts.sort((a, b) => new Date(b.saveTime).getTime() - new Date(a.saveTime).getTime());
  draftPagination.total = drafts.length;
}

/** 加载草稿 */
async function loadDraft(draft: DraftItem) {
  selectedProcessKey.value = draft.processKey;

  // 重新选择流程以加载表单
  await handleProcessSelect(draft.processKey);

  // 恢复表单数据
  formData.value = { ...draft.formData };
}

/** 删除草稿 */
function removeDraft(id: string) {
  localStorage.removeItem(id);
  loadDrafts();
  message.success('草稿已删除');
}

/** 收藏/取消收藏 */
async function handleToggleFavorite(flow: FlowDefinition, event: Event) {
  event.stopPropagation();
  try {
    if (flow.collection) {
      await fetchCancelFavoriteProcess(flow.id);
    } else {
      await fetchFavoriteProcess(flow.id);
    }
    message.success(flow.collection ? '已取消收藏' : '已添加收藏');
    loadData();
  } catch {
    message.error('操作失败');
  }
}

/**
 * 办事咨询
 * @description 对应j前端的 showConsultDialog 方法，点击后打开IM聊天窗口
 * @param flow 流程定义对象
 */
function handleConsult(flow: FlowDefinition) {
  const extra = flow as FlowDefinition & { receiverUserId?: string; receiverUserName?: string };
  if (!extra.receiverUserId) return;
  consultUserId.value = extra.receiverUserId;
  consultUserName.value = extra.receiverUserName || '';
  dialog.warning({
    title: '办事咨询',
    content: `是否向【${consultUserName.value}】咨询该流程？`,
    positiveText: '确认',
    negativeText: '取消',
    onPositiveClick: () => {
      // 打开IM聊天窗口，对应j前端的 openImChat 方法
      message.info(`正在向【${consultUserName.value}】发起咨询...`);
      // 触发全局事件打开IM聊天
      window.dispatchEvent(
        new CustomEvent('open-im-chat', {
          detail: { userId: consultUserId.value }
        })
      );
    }
  });
}

/**
 * 分类卡片展开/收起状态
 * @description 对应j前端的分类卡片展开收起功能
 */
const categoryExpanded = ref<Record<string, boolean>>({});

/**
 * 获取分类显示的流程
 * @description 如果流程数超过4个，默认收起只显示前4个
 * @param category 分类对象
 */
function getDisplayProcesses(category: any): FlowDefinition[] {
  const processes = category.processes || [];
  const isExpanded = categoryExpanded.value[category.id];
  if (isExpanded || processes.length <= 4) {
    return processes;
  }
  return processes.slice(0, 4);
}

/**
 * 切换分类展开/收起状态
 * @param category 分类对象
 */
function toggleCategoryExpand(category: any) {
  categoryExpanded.value[category.id] = !categoryExpanded.value[category.id];
}

/**
 * 流程分类列表（按分类分组）
 * @description 对应j前端的分类卡片显示方式
 */
const categorizedProcesses = computed(() => {
  if (selectedCategoryId.value) {
    // 已选择分类，只显示该分类下的流程
    const selectedCate = categoryOptions.value.find(c => c.id === selectedCategoryId.value);
    return selectedCate ? [{ ...selectedCate, expanded: categoryExpanded.value[selectedCate.id] || false }] : [];
  }
  // 未选择分类，显示所有分类
  return categoryOptions.value.map(cate => ({
    ...cate,
    expanded: categoryExpanded.value[cate.id] || false
  }));
});

onMounted(() => {
  loadData();
  loadDrafts();
});
</script>

<template>
  <div class="process-start-container p-4">
    <NCard title="发起流程">
      <!-- 流程选择区域 -->
      <div v-if="!selectedProcess">
        <!-- 分类选择 -->
        <NForm :label-width="100" class="mb-4">
          <NFormItem label="流程分类">
            <NSelect
              v-model:value="selectedCategoryId"
              :options="categoryOptions.map(c => ({ label: c.name, value: c.id }))"
              placeholder="请选择流程分类（可选）"
              clearable
              filterable
              @update:value="handleCategoryChange"
            />
          </NFormItem>
        </NForm>

        <!-- 流程列表 -->
        <!-- 分类卡片视图：每个分类显示为一个卡片组 -->
        <!-- 对应j前端的分类卡片展示方式 -->
        <div v-if="displayProcesses.length > 0" class="process-list">
          <!-- 分类筛选 -->
          <div v-if="categoryOptions.length > 0" class="mb-4">
            <NSelect
              v-model:value="selectedCategoryId"
              :options="[
                { label: '全部分类', value: '' },
                ...categoryOptions.map(c => ({ label: c.name + ` (${c.processes?.length || 0})`, value: c.id }))
              ]"
              placeholder="选择分类筛选"
              clearable
              filterable
              @update:value="handleCategoryChange"
            />
          </div>

          <!-- 分类卡片列表 -->
          <div class="space-y-4">
            <div
              v-for="category in categorizedProcesses"
              :key="category.id"
              class="category-card overflow-hidden border border-gray-200 rounded-lg dark:border-gray-700"
            >
              <!-- 分类标题 -->
              <div class="category-header flex items-center justify-between bg-gray-50 px-4 py-3 dark:bg-gray-800">
                <div class="flex items-center gap-2">
                  <span class="font-medium">{{ category.name }}</span>
                  <span class="text-xs text-gray-500">({{ category.processes?.length || 0 }}个流程)</span>
                </div>
                <NButton
                  v-if="(category.processes?.length || 0) > 4"
                  size="small"
                  text
                  type="primary"
                  @click="toggleCategoryExpand(category)"
                >
                  {{ categoryExpanded[category.id] ? '收起' : `展开全部(${category.processes?.length})` }}
                </NButton>
              </div>

              <!-- 流程卡片网格 -->
              <div class="p-4">
                <div class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  <div
                    v-for="proc in getDisplayProcesses(category)"
                    :key="proc.id"
                    class="process-card cursor-pointer border border-gray-200 rounded-lg bg-white p-4 transition-all dark:border-gray-700 hover:border-primary dark:bg-gray-800 hover:shadow-md"
                    :class="{ 'border-primary shadow-md': selectedProcessKey === proc.key }"
                    role="button"
                    tabindex="0"
                    @click="handleProcessSelect(proc.key)"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    <div class="flex items-start justify-between gap-3">
                      <div class="min-w-0 flex-1">
                        <div class="mb-1 truncate text-sm font-medium">{{ proc.name }}</div>
                        <div class="line-clamp-2 text-xs text-gray-400">{{ proc.description || '暂无描述' }}</div>
                      </div>
                      <div class="flex flex-shrink-0 items-center gap-1">
                        <NButton
                          size="tiny"
                          :type="proc.collection ? 'warning' : 'default'"
                          @click.stop="handleToggleFavorite(proc, $event)"
                        >
                          {{ proc.collection ? '★' : '☆' }}
                        </NButton>
                        <!-- 办事咨询: 对应j前端 receiverUserId 触发IM咨询 -->
                        <NButton
                          v-if="(proc as any).receiverUserId"
                          size="tiny"
                          type="info"
                          @click.stop="handleConsult(proc)"
                        >
                          咨询
                        </NButton>
                        <NButton
                          v-if="(proc as any).traditionCreateStatus == 1"
                          size="tiny"
                          type="primary"
                          @click.stop="handleProcessSelect(proc.key)"
                        >
                          {{ (proc as any).traditionCreateValue || '发起' }}
                        </NButton>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 表单填写区域 -->
      <template v-else>
        <NAlert type="info" style="margin-bottom: 16px">
          <NSpace align="center">
            <NText strong>当前流程：</NText>
            <NText>{{ selectedProcess.name }}</NText>
            <NButton text type="primary" @click="handleChangeProcess">切换流程</NButton>
          </NSpace>
        </NAlert>

        <!-- 动态表单 -->
        <DynamicRenderer ref="formRef" v-model="formData" :fields="formFields" mode="add" />

        <!-- 操作按钮 -->
        <NSpace justify="center" style="margin-top: 24px">
          <NButton @click="handleSaveDraft">保存草稿</NButton>
          <NButton @click="handleReset">重置</NButton>
          <NButton type="primary" :loading="submitting" @click="handleSubmit">提交申请</NButton>
        </NSpace>
      </template>
    </NCard>

    <!-- 草稿列表 -->
    <NCard v-if="draftList.length > 0" title="草稿列表" style="margin-top: 16px">
      <NDataTable :columns="draftColumns" :data="draftList" :pagination="draftPagination" :bordered="false" />
    </NCard>
  </div>
</template>

<style scoped>
.process-start-container {
  max-width: 1400px;
  margin: 0 auto;
}

.process-card:hover {
  transform: translateY(-2px);
}

.line-clamp-2 {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
