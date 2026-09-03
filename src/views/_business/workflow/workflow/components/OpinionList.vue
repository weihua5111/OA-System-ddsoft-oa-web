<script setup lang="ts">
import { getLocale } from '@/utils/format';
/**
 * 意见编辑/删除组件
 */
import { ref, computed } from 'vue';
import {
  NCard,
  NButton,
  NInput,
  NModal,
  NTag,
  NAvatar,
  NSpace,
  NText,
  NEmpty,
  useMessage,
  NPopconfirm,
  NRate
} from 'naive-ui';
import { Icon } from '@iconify/vue';;

interface OpinionRecord {
  id: string;
  instanceId?: string;
  stepId?: string;
  stepName?: string;
  userId?: string;
  userName?: string;
  userAvatar?: string;
  content?: string;
  result?: 'agree' | 'disagree' | 'pass' | 'reject' | 'default';
  createTime?: string;
  score?: number;
  scoreColor?: string;
}

const props = withDefaults(defineProps<{
  opinions?: OpinionRecord[];
  editable?: boolean;
  deletable?: boolean;
  currentUserId?: string;
}>(), {
  opinions: () => [],
  editable: true,
  deletable: true,
  currentUserId: ''
});

const emit = defineEmits<{
  update: [];
  edit: [opinion: OpinionRecord];
}>();

const message = useMessage();
const editModalVisible = ref(false);
const editLoading = ref(false);
const editContent = ref('');
const currentEditOpinion = ref<OpinionRecord | null>(null);

function getResultType(result?: string) {
  const map: Record<string, any> = {
    'agree': 'success',
    'pass': 'success',
    'disagree': 'error',
    'reject': 'error',
    'default': 'default'
  };
  return map[result || 'default'] || 'default';
}

function getResultText(result?: string) {
  const map: Record<string, string> = {
    'agree': '同意',
    'pass': '通过',
    'disagree': '不同意',
    'reject': '驳回',
    'default': '待审'
  };
  return map[result || 'default'] || '待审';
}

function formatTime(time?: string) {
  if (!time) return '-';
  try {
    return new Date(time).toLocaleString(getLocale());
  } catch {
    return time;
  }
}

function renderScore(score: number) {
  return h(NRate, { value: score, readonly: true, size: 'small' });
}

function canEdit(opinion: OpinionRecord) {
  return props.editable && opinion.userId === props.currentUserId;
}

function canDelete(opinion: OpinionRecord) {
  return props.deletable && opinion.userId === props.currentUserId;
}

function handleEdit(opinion: OpinionRecord) {
  currentEditOpinion.value = opinion;
  editContent.value = opinion.content || '';
  editModalVisible.value = true;
}

function confirmEdit() {
  if (!currentEditOpinion.value) return;
  editLoading.value = true;
  // 模拟API调用
  setTimeout(() => {
    message.success('修改成功');
    editModalVisible.value = false;
    editLoading.value = false;
    emit('update');
  }, 500);
}

function handleDelete(opinion: OpinionRecord) {
  message.success('删除成功');
  emit('update');
}
</script>

<template>
  <div class="opinion-list">
    <!-- 意见列表 -->
    <div v-if="opinions && opinions.length > 0" class="opinion-items">
      <div v-for="opinion in opinions" :key="opinion.id" class="opinion-item">
        <!-- 用户信息 -->
        <div class="opinion-header">
          <NSpace align="center">
            <NAvatar :size="24" :src="opinion.userAvatar" round>
              {{ opinion.userName?.charAt(0) || 'U' }}
            </NAvatar>
            <NText strong>{{ opinion.userName || '未知用户' }}</NText>
            <NTag size="small" :type="getResultType(opinion.result)">
              {{ getResultText(opinion.result) }}
            </NTag>
            <NRate v-if="opinion.score" :value="opinion.score" readonly size="small" />
          </NSpace>
          <NSpace>
            <NText depth="3" style="font-size: 12px">{{ formatTime(opinion.createTime) }}</NText>
            <NButton
              v-if="canEdit(opinion)"
              text
              size="tiny"
              @click="handleEdit(opinion)"
            >
              <Icon icon="ion:-edit-outline" aria-hidden="true" />
            </NButton>
            <NPopconfirm
              v-if="canDelete(opinion)"
              @positive-click="handleDelete(opinion)"
            >
              <template #trigger>
                <NButton text size="tiny" type="error">
                  <Icon icon="ion:-delete-outline" aria-hidden="true" />
                </NButton>
              </template>
              <template #default><span>确定删除这条意见吗？</span></template>
            </NPopconfirm>
          </NSpace>
        </div>

        <!-- 意见内容 -->
        <div class="opinion-content">
          <NText>{{ opinion.content || '-' }}</NText>
        </div>

        <!-- 步骤信息 -->
        <div v-if="opinion.stepName" class="opinion-step">
          <NText depth="3" style="font-size: 12px">环节：{{ opinion.stepName }}</NText>
        </div>
      </div>
    </div>
    <NEmpty v-else description="暂无审批意见" />

    <!-- 编辑弹窗 -->
    <NModal
      v-model:show="editModalVisible"
      preset="dialog"
      title="编辑意见"
      positive-text="保存"
      negative-text="取消"
      :loading="editLoading"
      @positive-click="confirmEdit"
    >
      <NInput
        v-model:value="editContent"
        type="textarea"
        :rows="4"
        placeholder="请输入意见内容"
      />
    </NModal>
  </div>
</template>
