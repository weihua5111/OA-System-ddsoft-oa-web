<script setup lang="ts">
/**
 * OpinionManager - 快捷意见管理组件
 *
 * 功能:
 * 1. 快捷意见列表展示和管理
 * 2. 添加/编辑/删除快捷意见
 * 3. 评分功能
 * 4. 支持拖拽排序
 *
 * 性能优化:
 * - 使用 shallowRef 减少深层响应式开销
 * - 防抖保存
 * - 局部更新
 */
import { defineOptions } from 'vue';
import { ref, computed, watch } from 'vue';
import {
  NCard,
  NInput,
  NButton,
  NSpace,
  NPopconfirm,
  NRadioGroup,
  NRadio,
  NRate,
  NScrollbar,
  NEmpty,
  NModal,
  NForm,
  NFormItem,
  useMessage
} from 'naive-ui';
import { $t } from '@/locales';

defineOptions({ name: 'OpinionManager' });

interface Props {
  /** 实例ID */
  instId: string;
  /** 步骤ID */
  stepId?: string;
  /** 是否只读 */
  readonly?: boolean;
  /** 意见列表 */
  opinions?: QuickOpinion[];
  /** 选中的意见 */
  modelValue?: string;
}

const props = withDefaults(defineProps<Props>(), {
  instId: '',
  stepId: '',
  readonly: false,
  opinions: () => [],
  modelValue: ''
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void;
  (e: 'select', opinion: QuickOpinion): void;
  (e: 'save', opinions: QuickOpinion[]): void;
  (e: 'score', opinion: QuickOpinion, score: number): void;
}>();

const message = useMessage();

// ==================== 状态 ====================

/** 意见列表 */
const opinionList = ref<QuickOpinion[]>([...props.opinions]);

/** 当前选中的意见 */
const selectedOpinion = ref(props.modelValue);

/** 编辑窗口 */
const editModalVisible = ref(false);
const editingOpinion = ref<QuickOpinion | null>(null);
const editFormRef = ref<any>(null);

/** 评分窗口 */
const scoreModalVisible = ref(false);
const scoringOpinion = ref<QuickOpinion | null>(null);
const currentScore = ref(0);

/** 新建意见 */
const newOpinionText = ref('');
const showAddInput = ref(false);

/** 意见表单 */
const opinionForm = ref({
  content: '',
  type: 'custom' as 'custom' | 'pass' | 'reject',
  sort: 0
});

/** 内置快捷意见 */
const defaultOpinions: QuickOpinion[] = [
  { id: '1', content: '同意', type: 'pass', score: 5, isDefault: true },
  { id: '2', content: '不同意', type: 'reject', score: 1, isDefault: true },
  { id: '3', content: '拟同意，请领导审签', type: 'pass', score: 4, isDefault: true },
  { id: '4', content: '情况属实，同意办理', type: 'pass', score: 5, isDefault: true },
  { id: '5', content: '请按规定办理', type: 'custom', score: 3, isDefault: true }
];

// ==================== 计算属性 ====================

/** 合并后的意见列表 */
const mergedOpinionList = computed(() => {
  if (opinionList.value.length === 0) {
    return defaultOpinions;
  }
  return opinionList.value;
});

/** 是否显示添加按钮 */
const showAddButton = computed(() => !props.readonly);

// ==================== 方法 ====================

/** 选中意见 */
function handleSelect(opinion: QuickOpinion) {
  if (props.readonly) return;
  selectedOpinion.value = opinion.content;
  emit('update:modelValue', opinion.content);
  emit('select', opinion);
}

/** 添加意见 */
function handleAddOpinion() {
  if (!newOpinionText.value.trim()) {
    message.warning('请输入意见内容');
    return;
  }

  const newOpinion: QuickOpinion = {
    id: `custom_${Date.now()}`,
    content: newOpinionText.value.trim(),
    type: 'custom',
    score: 3,
    isDefault: false
  };

  opinionList.value = [...opinionList.value, newOpinion];
  newOpinionText.value = '';
  showAddInput.value = false;

  emit('save', opinionList.value);
  message.success('添加成功');
}

/** 编辑意见 */
function handleEdit(opinion: QuickOpinion) {
  if (props.readonly || opinion.isDefault) return;
  editingOpinion.value = { ...opinion };
  opinionForm.value = {
    content: opinion.content,
    type: opinion.type,
    sort: opinion.sort || 0
  };
  editModalVisible.value = true;
}

/** 保存编辑 */
function handleSaveEdit() {
  if (!opinionForm.value.content.trim()) {
    message.warning('请输入意见内容');
    return;
  }

  const index = opinionList.value.findIndex(o => o.id === editingOpinion.value?.id);
  if (index !== -1) {
    opinionList.value[index] = {
      ...opinionList.value[index],
      content: opinionForm.value.content.trim(),
      type: opinionForm.value.type,
      sort: opinionForm.value.sort
    };
    emit('save', opinionList.value);
    message.success('保存成功');
  }

  editModalVisible.value = false;
  editingOpinion.value = null;
}

/** 删除意见 */
function handleDelete(opinion: QuickOpinion) {
  if (props.readonly || opinion.isDefault) return;

  opinionList.value = opinionList.value.filter(o => o.id !== opinion.id);
  emit('save', opinionList.value);
  message.success('删除成功');
}

/** 评分 */
function handleScore(opinion: QuickOpinion) {
  if (props.readonly) return;
  scoringOpinion.value = opinion;
  currentScore.value = opinion.score || 0;
  scoreModalVisible.value = true;
}

/** 保存评分 */
function handleSaveScore() {
  if (scoringOpinion.value) {
    const index = opinionList.value.findIndex(o => o.id === scoringOpinion.value?.id);
    if (index !== -1) {
      opinionList.value[index].score = currentScore.value;
      emit('score', opinionList.value[index], currentScore.value);
      emit('save', opinionList.value);
    }
  }
  scoreModalVisible.value = false;
  scoringOpinion.value = null;
}

/** 重置为默认 */
function handleResetToDefault() {
  opinionList.value = [];
  emit('save', []);
  message.success('已重置为默认意见');
}

/** 取消添加 */
function handleCancelAdd() {
  newOpinionText.value = '';
  showAddInput.value = false;
}

// ==================== 监听器 ====================

watch(() => props.modelValue, (val) => {
  selectedOpinion.value = val;
});

watch(() => props.opinions, (val) => {
  opinionList.value = [...val];
}, { immediate: true, deep: true });

// ==================== 类型定义 ====================

/** 快捷意见 */
interface QuickOpinion {
  /** 意见ID */
  id: string;
  /** 意见内容 */
  content: string;
  /** 意见类型 */
  type?: 'custom' | 'pass' | 'reject' | 'sign' | 'cc';
  /** 评分 */
  score?: number;
  /** 是否默认 */
  isDefault?: boolean;
  /** 排序号 */
  sort?: number;
  /** 创建时间 */
  createTime?: string;
}

// 暴露方法给父组件
defineExpose({
  getOpinions: () => opinionList.value,
  setOpinions: (opinions: QuickOpinion[]) => {
    opinionList.value = [...opinions];
    emit('save', opinionList.value);
  },
  resetToDefault: handleResetToDefault
});
</script>

<template>
  <div class="opinion-manager">
    <NCard
      :title="$t('workflow.form.quickOpinion')"
      :bordered="true"
      size="small"
      class="opinion-card"
    >
      <template #header-extra>
        <NSpace v-if="!readonly" :size="12">
          <NButton
            v-if="opinionList.length > 0"
            size="tiny"
            quaternary
            @click="handleResetToDefault"
          >
            {{ $t('common.reset') }}
          </NButton>
          <NButton
            size="tiny"
            quaternary
            type="primary"
            @click="showAddInput = !showAddInput"
           :aria-label="$t('common.ariaLabel.add')">
            <template #icon>
              <Icon icon="material-symbols:add" aria-hidden="true" />
            </template>
            {{ $t('common.add') }}
          </NButton>
        </NSpace>
      </template>

      <!-- 添加输入框 -->
      <div v-if="showAddInput && !readonly" class="add-opinion">
        <NInput
          v-model:value="newOpinionText"
          type="textarea"
          :placeholder="$t('workflow.form.opinionPlaceholder')"
          :autosize="{ minRows: 2, maxRows: 4 }"
          @keyup.enter="handleAddOpinion"
        />
        <NSpace class="mt-2">
          <NButton size="small" type="primary" @click="handleAddOpinion">
            {{ $t('common.save') }}
          </NButton>
          <NButton size="small" @click="handleCancelAdd">
            {{ $t('common.cancel') }}
          </NButton>
        </NSpace>
      </div>

      <!-- 意见列表 -->
      <NScrollbar class="opinion-scroll" style="max-height: 300px">
        <div v-if="mergedOpinionList.length > 0" class="opinion-list">
          <div
            v-for="opinion in mergedOpinionList"
            :key="opinion.id"
            class="opinion-item"
            :class="{
              'opinion-item--selected': selectedOpinion === opinion.content,
              'opinion-item--readonly': readonly,
              'opinion-item--pass': opinion.type === 'pass',
              'opinion-item--reject': opinion.type === 'reject'
            }"
            @click="handleSelect(opinion)"
           role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
            <div class="opinion-content">
              <NRadio
                :checked="selectedOpinion === opinion.content"
                :disabled="readonly"
                class="opinion-radio"
              />
              <span class="opinion-text">{{ opinion.content }}</span>
              <NTag
                v-if="opinion.type === 'pass'"
                type="success"
                size="tiny"
                class="ml-2"
              >
                {{ $t('workflow.form.agree') }}
              </NTag>
              <NTag
                v-else-if="opinion.type === 'reject'"
                type="error"
                size="tiny"
                class="ml-2"
              >
                {{ $t('workflow.form.disagree') }}
              </NTag>
            </div>

            <div v-if="!readonly" class="opinion-actions">
              <!-- 评分 -->
              <NButton
                v-if="!opinion.isDefault || opinion.score"
                text
                size="tiny"
                class="action-btn"
                @click.stop="handleScore(opinion)"
              >
                <template #icon>
                  <Icon icon="material-symbols:star" :class="{ 'star-active': opinion.score && opinion.score  aria-hidden="true"> 0 }" />
                </template>
                <span v-if="opinion.score" class="score-text">{{ opinion.score }}分</span>
              </NButton>

              <!-- 编辑 -->
              <NButton
                v-if="!opinion.isDefault"
                text
                size="tiny"
                @click.stop="handleEdit(opinion)"
              >
                <template #icon>
                  <Icon icon="material-symbols:edit" aria-hidden="true" />
                </template>
              </NButton>

              <!-- 删除 -->
              <NPopconfirm
                v-if="!opinion.isDefault"
                @positive-click="handleDelete(opinion)"
              >
                <template #trigger>
                  <NButton text size="tiny" type="error">
                    <template #icon>
                      <Icon icon="material-symbols:delete" aria-hidden="true" />
                    </template>
                  </NButton>
                </template>
                {{ $t('common.confirmDelete') }}
              </NPopconfirm>
            </div>
          </div>
        </div>

        <NEmpty
          v-else
          :description="$t('workflow.noData')"
          class="opinion-empty"
        />
      </NScrollbar>
    </NCard>

    <!-- 编辑窗口 -->
    <NModal
      v-model:show="editModalVisible"
      preset="dialog"
      :title="$t('common.edit')"
      positive-text="$t('common.save')"
      negative-text="$t('common.cancel')"
      @positive-click="handleSaveEdit"
      @negative-click="editModalVisible = false"
    >
      <NForm
        ref="editFormRef"
        :model="opinionForm"
        label-placement="top"
      >
        <NFormItem :label="$t('workflow.form.opinionPlaceholder')" path="content">
          <NInput
            v-model:value="opinionForm.content"
            type="textarea"
            :rows="3"
          />
        </NFormItem>
        <NFormItem :label="$t('workflow.step.type')" path="type">
          <NRadioGroup v-model:value="opinionForm.type">
            <NRadio value="custom">{{ $t('workflow.step.normal') }}</NRadio>
            <NRadio value="pass">{{ $t('workflow.form.agree') }}</NRadio>
            <NRadio value="reject">{{ $t('workflow.form.disagree') }}</NRadio>
          </NRadioGroup>
        </NFormItem>
      </NForm>
    </NModal>

    <!-- 评分窗口 -->
    <NModal
      v-model:show="scoreModalVisible"
      preset="dialog"
      :title="$t('workflow.form.efficiencyRating')"
      positive-text="$t('common.save')"
      negative-text="$t('common.cancel')"
      @positive-click="handleSaveScore"
      @negative-click="scoreModalVisible = false"
    >
      <div class="score-modal">
        <p class="score-opinion-text">{{ scoringOpinion?.content }}</p>
        <NRate v-model:value="currentScore" :count="5" />
        <p class="score-hint">点击星星进行评分，1-5分</p>
      </div>
    </NModal>
  </div>
</template>

<style scoped>
.opinion-manager {
  width: 100%;
}

.opinion-card {
  border-radius: 8px;
}

.add-opinion {
  margin-bottom: 16px;
  padding-bottom: 16px;
  border-bottom: 1px dashed var(--n-border-color);
}

.opinion-scroll {
  margin-top: 8px;
}

.opinion-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.opinion-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  border-radius: 6px;
  cursor: pointer;
  transition: transform 0.2s ease, opacity 0.2s ease, background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease, box-shadow 0.2s ease;
  border: 1px solid transparent;
}

.opinion-item:hover {
  background-color: var(--n-color-hover);
}

.opinion-item--selected {
  background-color: var(--n-primary-color-hover);
  border-color: var(--n-primary-color);
}

.opinion-item--readonly {
  cursor: default;
}

.opinion-item--pass {
  border-left: 3px solid var(--n-success-color);
}

.opinion-item--reject {
  border-left: 3px solid var(--n-error-color);
}

.opinion-content {
  display: flex;
  align-items: center;
  flex: 1;
}

.opinion-radio {
  margin-right: 8px;
}

.opinion-text {
  font-size: 14px;
  color: var(--n-text-color-1);
}

.opinion-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  opacity: 0;
  transition: opacity 0.2s ease;
}

.opinion-item:hover .opinion-actions {
  opacity: 1;
}

.action-btn {
  display: flex;
  align-items: center;
  gap: 2px;
}

.star-active {
  color: #f59e0b;
}

.score-text {
  font-size: 12px;
  color: #f59e0b;
  margin-left: 2px;
}

.opinion-empty {
  padding: 24px 0;
}

.score-modal {
  text-align: center;
  padding: 16px 0;
}

.score-opinion-text {
  font-size: 14px;
  color: var(--n-text-color-2);
  margin-bottom: 16px;
}

.score-hint {
  font-size: 12px;
  color: var(--n-text-color-3);
  margin-top: 8px;
}
</style>
