<script setup lang="ts">
/**
 * 流程发起 - 步骤条样式 (ProcessOneStart4)
 * 对应j前端 ProcessOneStart4.vue
 * 样式：顶部步骤条分类导航 + 右侧流程表格
 *
 * 【功能对齐记录】
 * 20260527: 新增办事咨询(IM)功能
 *
 * 完善历史：
 * - 20260403: 完善发起流程功能，支持表单数据提交
 */
import { computed, defineComponent, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NAlert,
  NButton,
  NDivider,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NModal,
  NSelect,
  NSpin,
  useDialog,
  useMessage
} from 'naive-ui';
import {
  type FlowDefinitionDetail,
  type FlowDefinitionLoadQuery,
  fetchCancelFavoriteProcess,
  fetchCategoryDeployTree,
  fetchFavoriteProcess,
  fetchLoadProcs,
  fetchProcessDefinition,
  fetchProcessStartForm,
  fetchStartProcess
} from '@/service/api/workflow';
import { getFormJson } from '@/service/api/workflow/form';
import type { FlowCategory, FlowDefinition, StartProcessResp } from '@/service/api/workflow/types';
import Icon from '@/components/common/Icon.vue';
import DynamicRenderer from '@/views/_business/form-designer/form-designer/components/DynamicRenderer.vue';

/** 表单设计器字段最小本地结构（原 @/views/_business/form-designer 模块在本仓库不存在，仅用于渲染透传） */
interface FormField {
  field?: string;
  label?: string;
  [key: string]: unknown;
}

// 使用 defineComponent 设置组件名称
defineComponent({ name: 'ProcessOneStart4' });

const router = useRouter();
const message = useMessage();
const dialog = useDialog();

// 状态
const loading = ref(false);
const procates = ref<(FlowCategory & { processes?: FlowDefinition[] })[]>([]);
const selectedCate = ref<string | null>(null);
const categoryProcessMap = ref<Record<string, FlowDefinition[]>>({});
const searchKeyword = ref('');

// 发起弹窗
const startModalVisible = ref(false);
const startForm = reactive({
  definitionId: '',
  definitionKey: '',
  title: '',
  urgency: 'general' as 'general' | 'urgent' | 'very_urgent'
});
const startLoading = ref(false);
const selectedFlowDetail = ref<FlowDefinition | null>(null);

// 表单相关状态
const formConfig = ref<{ fields: FormField[] } | null>(null);
const formData = ref<Record<string, any>>({});
const formLoading = ref(false);
const formRef = ref<any>(null);

const urgencyOptions = [
  { label: '一般', value: 'general' },
  { label: '紧急', value: 'urgent' },
  { label: '非常紧急', value: 'very_urgent' }
];

/**
 * 办事咨询弹窗状态
 * @description 对应j前端的 showConsultDialog 功能
 */
const consultModalVisible = ref(false);
const consultUserId = ref('');
const consultUserName = ref('');

// 计算属性
const displayCategories = computed(() => {
  return procates.value
    .map(cate => ({
      ...cate,
      processes: categoryProcessMap.value[cate.id] || []
    }))
    .filter(cate => cate.processes && cate.processes.length > 0);
});

const currentProcesses = computed(() => {
  let processes: FlowDefinition[] = [];
  if (searchKeyword.value) {
    const kw = searchKeyword.value.toLowerCase();
    displayCategories.value.forEach(cate => {
      (cate.processes || []).forEach(p => {
        if (p.name?.toLowerCase().includes(kw)) {
          processes.push(p);
        }
      });
    });
  } else if (selectedCate.value) {
    const cate = displayCategories.value.find(c => c.id === selectedCate.value);
    processes = cate?.processes || [];
  } else if (displayCategories.value.length > 0) {
    processes = displayCategories.value[0].processes || [];
  }
  return processes;
});

// 方法
async function loadData() {
  loading.value = true;
  try {
    const cateRes = await fetchCategoryDeployTree();
    procates.value = (cateRes.data || []).sort((a, b) => (a.sort || 0) - (b.sort || 0));
    if (procates.value.length > 0) {
      selectedCate.value = String(procates.value[0].id);
    }

    const promises = procates.value.map(cate =>
      fetchLoadProcs({ cateId: String(cate.id), kind: 'query', page: 1, size: 100 })
        .then(res => {
          const payload = res.data as FlowDefinition[] | { list?: FlowDefinition[] } | null | undefined;
          categoryProcessMap.value[String(cate.id)] = Array.isArray(payload) ? payload : (payload?.list ?? []);
        })
        .catch(() => {
          categoryProcessMap.value[cate.id] = [];
        })
    );
    await Promise.all(promises);
  } catch {
    message.error('加载数据失败');
  } finally {
    loading.value = false;
  }
}

function selectCategory(cate: FlowCategory) {
  selectedCate.value = String(cate.id);
  searchKeyword.value = '';
}

function getIconUrl(icon: string) {
  if (!icon) return '';
  if (icon.startsWith('http')) return icon;
  return `/api/file/${icon}`;
}

/**
 * 打开发起流程弹窗
 */
async function handleStartFlow(flow: FlowDefinition) {
  selectedFlowDetail.value = flow;
  startForm.definitionId = flow.id;
  startForm.definitionKey = flow.key || '';
  startForm.title = flow.name || '';
  startForm.urgency = (flow.defaultUrgency as 'general' | 'urgent' | 'very_urgent') || 'general';

  // 清空表单数据
  formData.value = {};
  formConfig.value = null;

  // 尝试获取流程定义详情和表单配置
  try {
    // 获取流程定义详情
    const defRes = await fetchProcessDefinition(startForm.definitionKey);
    if (defRes.data) {
      const procDef = defRes.data as FlowDefinitionDetail;
      // 如果流程定义中有表单ID，加载表单配置
      if (procDef.formId) {
        await loadFormConfig(procDef.formId);
      }
    }

    // 尝试获取发起表单配置
    const formRes: any = await fetchProcessStartForm(startForm.definitionKey);
    if (formRes && formRes.data && formRes.data !== '{}') {
      try {
        const formJson = typeof formRes.data === 'string' ? JSON.parse(formRes.data) : formRes.data;
        if (formJson.fields || formJson.column) {
          formConfig.value = {
            fields: formJson.fields || formJson.column || []
          };
        }
      } catch {
        // ignore parse error
      }
    }

    // 尝试加载草稿
    const draft = loadDraft(startForm.definitionId);
    if (draft) {
      formData.value = draft.formData || {};
      if (draft.title) startForm.title = draft.title;
      if (draft.urgency) startForm.urgency = draft.urgency;
      message.info('已自动加载上次保存的草稿');
    }
  } catch (error) {
    console.error('加载流程信息失败:', error);
    // 继续打开弹窗，只是没有表单配置
  }

  startModalVisible.value = true;
}

/**
 * 加载表单配置
 */
async function loadFormConfig(formId: string | number) {
  formLoading.value = true;
  try {
    const numericId = Number(formId);
    if (!Number.isFinite(numericId)) return;
    const res = await getFormJson(numericId);
    const rawJson = res.data?.json;
    if (rawJson) {
      const formJson = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
      formConfig.value = {
        fields: formJson.fields || formJson.column || []
      };
    }
  } catch (error) {
    console.error('加载表单配置失败:', error);
    message.warning('加载表单配置失败，将使用简化表单');
  } finally {
    formLoading.value = false;
  }
}

/**
 * 确认发起流程
 */
async function handleConfirmStart() {
  // 校验标题
  if (!startForm.title.trim()) {
    message.warning('请输入业务标题');
    return;
  }

  // 校验表单
  if (formRef.value) {
    const valid = await validateForm();
    if (!valid) {
      message.warning('请完善表单信息');
      return;
    }
  }

  startLoading.value = true;
  try {
    // 构建发起参数
    const startData = {
      procId: startForm.definitionId,
      procKey: startForm.definitionKey,
      title: startForm.title,
      urgency: startForm.urgency,
      formData: formData.value,
      variables: {
        ...formData.value,
        urgency: startForm.urgency
      }
    };

    const res = await fetchStartProcess(startData);

    message.success('流程发起成功');
    startModalVisible.value = false;

    // 清理草稿
    clearDraft(startForm.definitionId);

    // 跳转到流程表单页面或待办列表
    const resultData = res.data as StartProcessResp;
    if (resultData) {
      dialog.success({
        title: '流程发起成功',
        content: () => {
          const children: ReturnType<typeof h>[] = [
            h('div', { class: 'mb-2' }, `流程名称: ${selectedFlowDetail.value?.name || ''}`),
            h('div', { class: 'mb-2' }, `实例ID: ${resultData.instId}`)
          ];
          if (resultData.sn) {
            children.push(h('div', {}, `流水号: ${resultData.sn}`));
          }
          return children;
        },
        positiveText: '查看流程',
        negativeText: '继续发起',
        onPositiveClick: () => {
          router.push(`/workflow/task/list`);
        },
        onNegativeClick: () => {
          // 继续发起，重置表单
          loadData();
        }
      });
    } else {
      // 如果没有返回数据，跳转到我的流程页面
      router.push(`/workflow/task/list`);
    }
  } catch (error: any) {
    console.error('发起流程失败:', error);
    message.error(error?.message || '发起流程失败');
  } finally {
    startLoading.value = false;
  }
}

/**
 * 清理草稿
 */
function clearDraft(definitionId: string) {
  const keys = Object.keys(localStorage).filter(k => k.startsWith(`draft_${definitionId}_`));
  keys.forEach(k => localStorage.removeItem(k));
}

/**
 * 保存草稿
 */
function handleSaveDraft() {
  const draftKey = `draft_${startForm.definitionId}_${Date.now()}`;
  const draftData = {
    definitionId: startForm.definitionId,
    definitionKey: startForm.definitionKey,
    title: startForm.title,
    urgency: startForm.urgency,
    formData: formData.value,
    saveTime: new Date().toISOString()
  };
  localStorage.setItem(draftKey, JSON.stringify(draftData));
  message.success('草稿保存成功');
}

/**
 * 加载草稿
 */
function loadDraft(definitionId: string) {
  // 查找最新的草稿
  const keys = Object.keys(localStorage).filter(k => k.startsWith(`draft_${definitionId}_`));
  if (keys.length === 0) return null;

  // 按时间排序，取最新的
  keys.sort((a, b) => {
    const timeA = Number.parseInt(a.split('_')[2] || '0');
    const timeB = Number.parseInt(b.split('_')[2] || '0');
    return timeB - timeA;
  });

  try {
    const draftData = JSON.parse(localStorage.getItem(keys[0]) || '{}');
    if (draftData.definitionId === definitionId) {
      return draftData;
    }
  } catch {
    // ignore
  }
  return null;
}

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
      window.dispatchEvent(
        new CustomEvent('open-im-chat', {
          detail: { userId: consultUserId.value }
        })
      );
    }
  });
}

/** 模板内咨询弹窗确认：脚本内访问 window/CustomEvent，避免模板类型检查报组件实例无 window */
function handleConsultConfirm() {
  consultModalVisible.value = false;
  window.dispatchEvent(new CustomEvent('open-im-chat', { detail: { userId: consultUserId.value } }));
}

/**
 * 表单验证
 */
function validateForm(): Promise<boolean> {
  return new Promise(resolve => {
    if (formRef.value?.validate) {
      formRef.value.validate((valid: boolean) => {
        resolve(valid !== false);
      });
    } else {
      resolve(true);
    }
  });
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="h-full flex flex-col overflow-hidden">
    <NSpin :show="loading" class="flex flex-col flex-1">
      <!-- 顶部步骤条分类导航 -->
      <div
        class="step-nav flex flex-shrink-0 items-center border-b border-gray-200 bg-gray-50 px-4 py-3 dark:border-gray-700 dark:bg-gray-800/50"
      >
        <div class="category-line scrollbar-hide flex items-center gap-0 overflow-x-auto">
          <template v-for="(cate, index) in displayCategories" :key="cate.id">
            <!-- 步骤节点 -->
            <div
              class="step-node flex flex-shrink-0 cursor-pointer items-center gap-3 rounded-lg px-4 py-2 transition-all"
              :class="{
                'bg-primary text-white shadow-md': selectedCate === cate.id,
                'bg-white dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700': selectedCate !== cate.id
              }"
              role="button"
              tabindex="0"
              @click="selectCategory(cate)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div
                class="step-number h-7 w-7 flex flex-shrink-0 items-center justify-center rounded-full text-sm font-bold"
                :class="selectedCate === cate.id ? 'bg-white text-primary' : 'bg-primary/10 text-primary'"
              >
                {{ index + 1 }}
              </div>
              <div class="step-content">
                <div class="flex items-center gap-1">
                  <img v-if="cate.icon" :src="getIconUrl(cate.icon)" alt="" class="h-4 w-4 rounded object-cover" />
                  <Icon v-else icon="material-symbols:folder-outline" class="text-xs" aria-hidden="true" />
                  <span class="whitespace-nowrap text-xs font-medium">
                    {{ cate.name }}
                    <span class="opacity-60">({{ cate.processes?.length || 0 }})</span>
                  </span>
                </div>
              </div>
            </div>

            <!-- 连接线 -->
            <div
              v-if="index < displayCategories.length - 1"
              class="step-connector mx-1 h-0.5 flex-shrink-0"
              :class="selectedCate === cate.id ? 'bg-primary' : 'bg-gray-300 dark:bg-gray-600'"
              style="width: 40px"
            />
          </template>
        </div>
      </div>

      <!-- 搜索栏 -->
      <div class="flex items-center gap-3 border-b border-gray-100 px-4 py-2 dark:border-gray-800">
        <NInput v-model:value="searchKeyword" placeholder="搜索流程..." clearable style="width: 240px">
          <template #prefix>
            <Icon icon="material-symbols:search" aria-hidden="true" />
          </template>
        </NInput>
      </div>

      <!-- 流程列表表格 -->
      <div class="process-table flex-1 overflow-auto p-4">
        <!-- 表头 -->
        <div
          class="table-header flex items-center border border-b-0 border-gray-200 rounded-t-lg bg-gray-50 px-4 py-2 dark:border-gray-700 dark:bg-gray-800/50"
        >
          <div class="col-name flex-1 font-medium">事项名称</div>
          <div class="col-action w-64 text-right font-medium">操作</div>
        </div>

        <!-- 表体 -->
        <div class="table-body border border-gray-200 rounded-b-lg dark:border-gray-700">
          <div
            v-for="proc in currentProcesses"
            :key="proc.id"
            class="flex table-row items-center border-b border-gray-100 px-4 py-3 transition-colors last:border-b-0 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50"
          >
            <div class="col-name min-w-0 flex items-center gap-2">
              <span class="flex-shrink-0 text-lg text-primary leading-none">•</span>
              <span class="truncate text-sm">{{ proc.name }}</span>
            </div>
            <div class="col-action w-64 flex flex-shrink-0 items-center gap-1">
              <NButton
                v-if="(proc as any).bootCreateStatus == 1"
                type="primary"
                size="small"
                @click="router.push(`/workflow/guide/${proc.id}`)"
              >
                {{ (proc as any).bootCreateValue || '办事指南' }}
              </NButton>
              <NButton
                v-if="(proc as any).traditionCreateStatus == 1"
                type="primary"
                size="small"
                @click="handleStartFlow(proc)"
              >
                {{ (proc as any).traditionCreateValue || '在线办理' }}
              </NButton>
              <!-- 办事咨询按钮，对应j前端的 receiverUserId 判断 -->
              <NButton v-if="(proc as any).receiverUserId" type="info" size="small" @click="handleConsult(proc)">
                办事咨询
              </NButton>
              <NButton size="small" @click="handleToggleFavorite(proc, $event)">
                {{ proc.collection ? '取消收藏' : '收藏' }}
              </NButton>
            </div>
          </div>
          <div v-if="currentProcesses.length === 0" class="py-12 text-center text-sm text-gray-400">暂无流程数据</div>
        </div>
      </div>
    </NSpin>

    <!-- 发起流程弹窗 -->
    <NModal
      v-model:show="startModalVisible"
      preset="card"
      :title="'发起流程 - ' + (selectedFlowDetail?.name || '')"
      style="width: 700px; max-width: 90vw"
      :mask-closable="false"
    >
      <div class="start-form-container">
        <!-- 基本信息 -->
        <NGrid :cols="1" :x-gap="16" :y-gap="16" class="basic-info-section">
          <NGi>
            <div class="form-item-label">流程名称</div>
            <div class="form-item-value text-primary font-medium">{{ selectedFlowDetail?.name }}</div>
          </NGi>
          <NGi>
            <NFormItem label="业务标题" required class="form-item">
              <NInput v-model:value="startForm.title" placeholder="请输入业务标题，如：请假申请 - 张三 - 2024-01-01" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="紧急程度" class="form-item">
              <NSelect v-model:value="startForm.urgency" :options="urgencyOptions" style="width: 100%" />
            </NFormItem>
          </NGi>
        </NGrid>

        <!-- 分隔线 -->
        <NDivider v-if="formConfig?.fields?.length" />

        <!-- 动态表单区域 -->
        <div v-if="formConfig?.fields?.length" class="dynamic-form-section">
          <div class="form-section-title">
            <Icon icon="material-symbols:edit-document-outline" class="mr-2" aria-hidden="true" />
            表单信息
          </div>
          <NSpin :show="formLoading">
            <DynamicRenderer
              ref="formRef"
              :fields="formConfig.fields"
              :model-value="formData"
              :readonly="false"
              :disabled="startLoading"
              @update:model-value="(val: Record<string, any>) => (formData = val)"
            />
          </NSpin>
        </div>

        <!-- 无表单时的提示 -->
        <NAlert v-else type="info" class="mt-4" :show-icon="true">该流程暂未配置表单，请填写基本信息后发起</NAlert>
      </div>

      <template #footer>
        <div class="flex justify-end gap-3">
          <NButton :disabled="startLoading" @click="handleSaveDraft">保存草稿</NButton>
          <NButton :disabled="startLoading" @click="startModalVisible = false">取消</NButton>
          <NButton type="primary" :loading="startLoading" @click="handleConfirmStart">确认发起</NButton>
        </div>
      </template>
    </NModal>

    <!-- 办事咨询确认弹窗，对应j前端的 showConsultDialog -->
    <NModal
      v-model:show="consultModalVisible"
      preset="dialog"
      title="办事咨询"
      positive-text="确认"
      negative-text="取消"
      style="width: 400px"
      @positive-click="handleConsultConfirm"
    >
      <NAlert type="info">
        确定向【
        <strong>{{ consultUserName }}</strong>
        】咨询该流程吗？
        <br />
        将打开即时通讯窗口进行咨询。
      </NAlert>
    </NModal>
  </div>
</template>

<style scoped>
.start-form-container {
  max-height: 60vh;
  overflow-y: auto;
}

.basic-info-section {
  margin-bottom: 8px;
}

.form-item {
  margin-bottom: 0;
}

.form-item-label {
  font-size: 12px;
  color: var(--text-2);
  margin-bottom: 4px;
}

.form-item-value {
  padding: 6px 0;
}

.form-section-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
  margin-bottom: 16px;
  display: flex;
  align-items: center;
}

.mt-4 {
  margin-top: 16px;
}

.mr-2 {
  margin-right: 8px;
}

.text-primary {
  color: rgb(var(--primary-color));
}

.font-medium {
  font-weight: 500;
}
</style>

<style scoped>
.scrollbar-hide::-webkit-scrollbar {
  display: none;
}
.scrollbar-hide {
  -ms-overflow-style: none;
  scrollbar-width: none;
}
</style>
