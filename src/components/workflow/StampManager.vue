/** * StampManager - 流程签章管理组件 * * 功能: * 1. 签章列表展示与管理 * 2. 支持签章上传、预览、下载、删除操作 * 3.
支持签章使用记录查看 * 4. 支持设置默认签章 */
<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import {
  NButton,
  NCard,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NImage,
  NImageGroup,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NSpin,
  NTag,
  NTooltip,
  NUpload,
  NUploadDragger,
  useMessage
} from 'naive-ui';
import type { FlowStamp, FlowStampUsage, StampType } from '@/service/api/workflow/types';
import {
  fetchDeleteStamp,
  fetchDeleteStampUsage,
  fetchInstStampList,
  fetchSetDefaultStamp,
  fetchStampDetail,
  fetchStampList,
  fetchStepStampList,
  fetchUpdateStamp,
  fetchUploadStamp,
  fetchUseStamp
} from '@/service/api/workflow';
import { getLocale } from '@/utils/format';
import { $t } from '@/locales';

const props = withDefaults(defineProps<Props>(), {
  instId: '',
  stepId: '',
  readonly: false,
  showUpload: true,
  showUsageHistory: true,
  modelValue: '',
  stampTypes: () => []
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void;
  (e: 'select', stamp: FlowStamp): void;
  (e: 'use', usage: FlowStampUsage): void;
  (e: 'change', stamp: FlowStamp | null): void;
}>();

defineOptions({ name: 'StampManager' });

interface Props {
  /** 实例ID */
  instId?: string;
  /** 步骤ID */
  stepId?: string;
  /** 是否只读模式 */
  readonly?: boolean;
  /** 是否显示上传按钮 */
  showUpload?: boolean;
  /** 是否显示使用记录 */
  showUsageHistory?: boolean;
  /** 选中的签章ID */
  modelValue?: string;
  /** 签章类型筛选列表 */
  stampTypes?: StampType[];
}

const message = useMessage();

// 加载状态
const loading = ref(false);
const stamps = ref<FlowStamp[]>([]);
const selectedStamp = ref<FlowStamp | null>(null);
const usageHistory = ref<FlowStampUsage[]>([]);

// 上传表单弹窗
const uploadVisible = ref(false);
const uploadLoading = ref(false);
const uploadForm = ref({
  name: '',
  type: 'official' as StampType,
  isDefault: false
});

// 上传表单文件对象
const uploadFile = ref<File | null>(null);

// 签章类型选项
const stampTypeOptions = [
  { label: '公章', value: 'official' },
  { label: '财务章', value: 'financial' },
  { label: '合同章', value: 'contract' },
  { label: '私章', value: 'personal' }
];

// 签章状态颜色映射
const statusColors: Record<string, string> = {
  active: 'success',
  inactive: 'warning',
  expired: 'error'
};

// 签章状态文本映射
const statusText: Record<string, string> = {
  active: '有效',
  inactive: '已禁用',
  expired: '已过期'
};

// 签章类型颜色映射
const typeColors: Record<string, string> = {
  official: 'blue',
  financial: 'orange',
  contract: 'purple',
  personal: 'cyan'
};

// 根据类型筛选签章
const filteredStamps = computed(() => {
  if (props.stampTypes.length === 0) {
    return stamps.value;
  }
  return stamps.value.filter(s => props.stampTypes.includes(s.type));
});

// 选中的签章ID
const selectedStampId = computed({
  get: () => props.modelValue || selectedStamp.value?.id || '',
  set: val => {
    const stamp = stamps.value.find(s => s.id === val);
    selectedStamp.value = stamp || null;
    emit('update:modelValue', val);
    if (stamp) {
      emit('select', stamp);
    }
  }
});

// 加载签章列表
async function loadStamps() {
  loading.value = true;
  try {
    // request 运行时为 flat 信封，本组件历史按 FlowStamp[] 直接消费；边界断言保持原取值方式
    const data = (await fetchStampList()) as unknown as FlowStamp[] | undefined;
    stamps.value = data || [];

    // 自动选中默认签章
    if (!selectedStamp.value && stamps.value.length > 0) {
      const defaultStamp = stamps.value.find(s => s.isDefault) || stamps.value[0];
      selectStamp(defaultStamp);
    }
  } catch (error) {
    console.error('加载签章列表失败:', error);
    message.error('加载签章列表失败');
  } finally {
    loading.value = false;
  }
}

// 加载使用记录
async function loadUsageHistory() {
  if (!props.instId) return;

  try {
    if (props.stepId) {
      const data = (await fetchStepStampList(props.instId, props.stepId)) as unknown as FlowStampUsage[] | undefined;
      usageHistory.value = data || [];
    } else {
      const data = (await fetchInstStampList(props.instId)) as unknown as FlowStampUsage[] | undefined;
      usageHistory.value = data || [];
    }
  } catch (error) {
    console.error('加载使用记录失败:', error);
  }
}

// 选中签章
function selectStamp(stamp: FlowStamp) {
  if (props.readonly) return;
  selectedStamp.value = stamp;
  emit('update:modelValue', stamp.id);
  emit('select', stamp);
}

// 使用签章
async function useStamp() {
  if (!selectedStamp.value || !props.instId) {
    message.warning('请先选择要使用的签章');
    return;
  }

  try {
    const result = await fetchUseStamp({
      instanceId: props.instId,
      stepId: props.stepId,
      stampId: selectedStamp.value.id
    });

    message.success('签章使用成功');
    emit('use', {
      id: String(result),
      stampId: selectedStamp.value.id,
      stampName: selectedStamp.value.name,
      instanceId: props.instId,
      stepId: props.stepId,
      userId: '',
      useTime: new Date().toISOString()
    });
    emit('change', selectedStamp.value);

    // 刷新使用记录
    loadUsageHistory();
  } catch (error) {
    console.error('签章使用失败:', error);
    message.error('签章使用失败');
  }
}

// 删除使用记录
async function deleteUsage(usage: FlowStampUsage) {
  try {
    await fetchDeleteStampUsage(usage.id);
    message.success('删除成功');
    loadUsageHistory();
  } catch (error) {
    console.error('删除失败:', error);
    message.error('删除失败');
  }
}

// 上传表单文件变化
function handleUploadChange(options: { file: File }) {
  uploadFile.value = options.file;
}

// 上传签章
async function handleUpload() {
  if (!uploadFile.value || !uploadForm.value.name) {
    message.warning('请填写签章名称并选择要上传的文件');
    return;
  }

  uploadLoading.value = true;
  try {
    await fetchUploadStamp({
      name: uploadForm.value.name,
      type: uploadForm.value.type,
      file: uploadFile.value,
      isDefault: uploadForm.value.isDefault
    });

    message.success('上传成功');
    uploadVisible.value = false;
    uploadFile.value = null;
    uploadForm.value = { name: '', type: 'official', isDefault: false };
    loadStamps();
  } catch (error) {
    console.error('上传失败:', error);
    message.error('上传失败');
  } finally {
    uploadLoading.value = false;
  }
}

// 删除签章
async function handleDeleteStamp(stamp: FlowStamp) {
  try {
    await fetchDeleteStamp(stamp.id);
    message.success('删除成功');
    loadStamps();
  } catch (error) {
    console.error('删除失败:', error);
    message.error('删除失败');
  }
}

// 设置默认签章
async function handleSetDefault(stamp: FlowStamp) {
  try {
    await fetchSetDefaultStamp(stamp.id);
    message.success('设置成功');
    loadStamps();
  } catch (error) {
    console.error('设置失败:', error);
    message.error('设置失败');
  }
}

// 格式化日期
function formatDate(dateStr?: string): string {
  if (!dateStr) return '-';
  return new Date(dateStr).toLocaleString(getLocale());
}

// 组件挂载时加载数据
onMounted(() => {
  loadStamps();
  if (props.instId && props.showUsageHistory) {
    loadUsageHistory();
  }
});

// 导出方法供外部调用
defineExpose({
  loadStamps,
  loadUsageHistory,
  useStamp,
  selectStamp
});
</script>

<template>
  <div class="stamp-manager">
    <!-- 签章列表区域 -->
    <div class="stamp-list">
      <div class="stamp-list-header">
        <span class="stamp-list-title">签章列表</span>
        <NButton
          v-if="showUpload && !readonly"
          type="primary"
          size="small"
          quaternary
          :aria-label="$t('common.ariaLabel.add')"
          @click="uploadVisible = true"
        >
          <template #icon>
            <Icon icon="material-symbols:add" aria-hidden="true" />
          </template>
          上传签章
        </NButton>
      </div>

      <NSpin :show="loading">
        <NGrid v-if="filteredStamps.length > 0" :cols="3" :x-gap="12" :y-gap="12">
          <NGi v-for="stamp in filteredStamps" :key="stamp.id">
            <div
              class="stamp-card"
              :class="{
                selected: selectedStampId === stamp.id,
                disabled: readonly || stamp.status !== 'active'
              }"
              role="button"
              tabindex="0"
              @click="selectStamp(stamp)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="stamp-image-wrapper">
                <NImage :src="stamp.url" :alt="stamp.name" object-fit="contain" class="stamp-image" />
                <NTag v-if="stamp.isDefault" size="tiny" type="warning" class="default-tag">默认</NTag>
              </div>
              <div class="stamp-info">
                <div class="stamp-name" :title="stamp.name">{{ stamp.name }}</div>
                <div class="stamp-meta">
                  <NTag size="tiny" :type="typeColors[stamp.type] as any">
                    {{ stampTypeOptions.find(t => t.value === stamp.type)?.label || stamp.type }}
                  </NTag>
                  <NTag size="tiny" :type="statusColors[stamp.status] as any">
                    {{ statusText[stamp.status] }}
                  </NTag>
                </div>
              </div>

              <!-- 签章操作按钮 -->
              <div v-if="!readonly" class="stamp-actions">
                <NTooltip v-if="!stamp.isDefault">
                  <template #trigger>
                    <NButton
                      size="tiny"
                      quaternary
                      :aria-label="$t('common.ariaLabel.star')"
                      @click.stop="handleSetDefault(stamp)"
                    >
                      <template #icon>
                        <Icon icon="material-symbols:star-outline" aria-hidden="true" />
                      </template>
                    </NButton>
                  </template>
                  设为默认签章
                </NTooltip>

                <NPopconfirm @positive-click="handleDeleteStamp(stamp)">
                  <template #trigger>
                    <NButton size="tiny" quaternary type="error" :aria-label="$t('common.ariaLabel.delete')">
                      <template #icon>
                        <Icon icon="material-symbols:delete-outline" aria-hidden="true" />
                      </template>
                    </NButton>
                  </template>
                  确定要删除该签章吗？
                </NPopconfirm>
              </div>
            </div>
          </NGi>
        </NGrid>

        <NEmpty v-else description="暂无签章" size="small" style="margin-top: 20px">
          <template #extra>
            <NButton v-if="showUpload && !readonly" size="small" type="primary" @click="uploadVisible = true">
              上传签章
            </NButton>
          </template>
        </NEmpty>
      </NSpin>
    </div>

    <!-- 签章操作按钮区域 -->
    <div v-if="instId && !readonly" class="stamp-action-bar">
      <NSpace align="center">
        <NButton type="primary" :disabled="!selectedStamp" @click="useStamp">
          <template #icon>
            <Icon icon="material-symbols:approval" aria-hidden="true" />
          </template>
          使用签章
        </NButton>
        <span v-if="selectedStamp" class="selected-stamp-name">已选签章: {{ selectedStamp.name }}</span>
      </NSpace>
    </div>

    <!-- 使用记录 -->
    <div v-if="showUsageHistory && usageHistory.length > 0" class="stamp-history">
      <div class="stamp-history-header">
        <span class="stamp-history-title">使用记录</span>
      </div>
      <div class="stamp-history-list">
        <div v-for="usage in usageHistory" :key="usage.id" class="stamp-history-item">
          <div class="usage-info">
            <NImage
              :src="usage.stampId ? stamps.find(s => s.id === usage.stampId)?.url : ''"
              width="40"
              height="40"
              object-fit="contain"
            />
            <div class="usage-detail">
              <div class="usage-stamp-name">{{ usage.stampName }}</div>
              <div class="usage-meta">
                <span>{{ usage.userName }}</span>
                <span>{{ formatDate(usage.useTime) }}</span>
              </div>
            </div>
          </div>
          <NButton
            v-if="!readonly"
            size="tiny"
            quaternary
            type="error"
            :aria-label="$t('common.ariaLabel.close')"
            @click="deleteUsage(usage)"
          >
            <template #icon>
              <Icon icon="material-symbols:close" aria-hidden="true" />
            </template>
          </NButton>
        </div>
      </div>
    </div>

    <!-- 上传表单弹窗 -->
    <NModal v-model:show="uploadVisible" preset="card" title="上传签章" style="width: 500px">
      <NForm label-placement="left" label-width="80">
        <NFormItem label="签章名称" required>
          <NInput v-model:value="uploadForm.name" placeholder="请输入签章名称" />
        </NFormItem>

        <NFormItem label="签章类型">
          <NSelect v-model:value="uploadForm.type" :options="stampTypeOptions" placeholder="请选择签章类型" />
        </NFormItem>

        <NFormItem label="签章图片" required>
          <NUpload accept="image/*" :max="1" @change="(options: any) => handleUploadChange(options)">
            <NUploadDragger>
              <div style="padding: 20px 0">
                <Icon icon="material-symbols:upload" style="font-size: 48px" aria-hidden="true" />
                <p style="margin-top: 8px">点击或拖拽上传签章图片</p>
                <p style="font-size: 12px; color: var(--n-text-color-3)">支持 JPG、PNG 格式，建议尺寸 200x200</p>
              </div>
            </NUploadDragger>
          </NUpload>
        </NFormItem>

        <NFormItem label="设为默认">
          <!-- 历史用 NInput 承载 checkbox（类型联合不支持），运行时绑定与事件赋值保持不变，仅边界断言 -->
          <NInput
            :value="uploadForm.isDefault as unknown as string"
            :type="'checkbox' as unknown as 'text'"
            style="width: auto"
            @update:value="(v: string) => (uploadForm.isDefault = v as unknown as boolean)"
          />
        </NFormItem>
      </NForm>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="uploadVisible = false">取消</NButton>
          <NButton
            type="primary"
            :loading="uploadLoading"
            :disabled="!uploadFile || !uploadForm.name"
            @click="handleUpload"
          >
            上传
          </NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.stamp-manager {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.stamp-list {
  background: var(--n-color);
  border-radius: 8px;
  padding: 16px;
}

.stamp-list-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.stamp-list-title {
  font-weight: 500;
  font-size: 14px;
}

.stamp-card {
  background: var(--n-color);
  border: 2px solid var(--n-border-color);
  border-radius: 8px;
  padding: 12px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  position: relative;
}

.stamp-card:hover:not(.disabled) {
  border-color: var(--n-primary-color);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.stamp-card.selected {
  border-color: var(--n-primary-color);
  background: var(--n-primary-color-supplimentary);
}

.stamp-card.disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.stamp-image-wrapper {
  position: relative;
  width: 100%;
  aspect-ratio: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--hover-bg-color);
  border-radius: 4px;
  overflow: hidden;
}

.stamp-image {
  width: 100%;
  height: 100%;
}

.default-tag {
  position: absolute;
  top: 4px;
  right: 4px;
}

.stamp-info {
  margin-top: 8px;
}

.stamp-name {
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-bottom: 4px;
}

.stamp-meta {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
}

.stamp-actions {
  position: absolute;
  top: 4px;
  left: 4px;
  display: flex;
  gap: 2px;
  opacity: 0;
  transition: opacity 0.2s;
}

.stamp-card:hover .stamp-actions {
  opacity: 1;
}

.stamp-action-bar {
  padding: 12px 16px;
  background: var(--n-color);
  border-radius: 8px;
}

.selected-stamp-name {
  font-size: 13px;
  color: var(--n-text-color-2);
}

.stamp-history {
  background: var(--n-color);
  border-radius: 8px;
  padding: 16px;
}

.stamp-history-header {
  margin-bottom: 12px;
}

.stamp-history-title {
  font-weight: 500;
  font-size: 14px;
}

.stamp-history-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 200px;
  overflow-y: auto;
}

.stamp-history-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px;
  background: var(--rich-table-header-bg);
  border-radius: 6px;
}

.usage-info {
  display: flex;
  align-items: center;
  gap: 12px;
}

.usage-detail {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.usage-stamp-name {
  font-size: 13px;
  font-weight: 500;
}

.usage-meta {
  display: flex;
  gap: 8px;
  font-size: 12px;
  color: var(--n-text-color-3);
}
</style>
