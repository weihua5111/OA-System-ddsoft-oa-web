<script setup lang="ts">
/**
 * 投票预览弹窗组件
 * @author chenweihua
 */
import { ref, watch } from 'vue';
import VotePhonePreview from './phonePreview.vue';

const props = defineProps<{
  /** 投票ID */
  voteId?: string | number | null;
  /** 是否显示 */
  visible: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
}>();

defineOptions({ name: 'CommunityVotePreviewModal' });

const currentVoteId = ref<string | number | null>(null);

watch(
  () => props.visible,
  val => {
    if (val && props.voteId) {
      currentVoteId.value = props.voteId;
    }
  }
);

watch(
  () => props.voteId,
  val => {
    if (props.visible && val) {
      currentVoteId.value = val;
    }
  }
);

function handleClose() {
  emit('update:visible', false);
}
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="投票预览"
    class="preview-modal"
    :style="{ width: '420px' }"
    :mask-closable="true"
    @update:show="emit('update:visible', $event)"
    @close="handleClose"
  >
    <VotePhonePreview
      v-if="currentVoteId"
      :vote-id="currentVoteId"
      :visible="visible"
      @update:visible="emit('update:visible', $event)"
      @close="handleClose"
    />
    <template v-else>
      <NEmpty description="请先选择一个投票" />
    </template>
  </NModal>
</template>

<style scoped>
.preview-modal :deep(.n-card__content) {
  padding: 0;
}
</style>
