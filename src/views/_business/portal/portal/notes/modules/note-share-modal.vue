<script setup lang="ts">
import { ref, watch } from 'vue';
import {
  NModal,
  NSpace,
  NButton,
  NInput,
  NDatePicker,
  useMessage
} from 'naive-ui';
import { createNoteShare } from '@/service/api/notes';

const props = defineProps<{
  visible: boolean;
  noteId: number | null;
}>();

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void;
}>();

const message = useMessage();

const shareToUsers = ref('');
const expireType = ref('forever');
const expireTime = ref<number | null>(null);
const submitLoading = ref(false);

function handleClose() {
  emit('update:visible', false);
}

async function handleShare() {
  if (!props.noteId) return;
  submitLoading.value = true;
  try {
    const data: Record<string, any> = {
      shareTitle: '',
      shareType: 'link',
      shareScope: 'public',
      expireType: expireType.value
    };
    if (expireType.value === 'days' && expireTime.value) {
      data.expireValue = Math.ceil((expireTime.value - Date.now()) / (1000 * 60 * 60 * 24));
    }
    if (shareToUsers.value.trim()) {
      data.shareTo = shareToUsers.value.trim();
      data.shareScope = 'private';
    }
    const shareCode = await createNoteShare(props.noteId, data);
    message.success(`分享成功！分享码：${shareCode}`);
    handleClose();
  } catch {
    message.error('分享失败');
  } finally {
    submitLoading.value = false;
  }
}
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="分享笔记"
    style="width: 500px"
    @update:show="(val) => emit('update:visible', val)"
  >
    <NSpace vertical :size="16">
      <div>
        <label style="display: block; margin-bottom: 8px; color: #666">分享给</label>
        <NInput
          v-model:value="shareToUsers"
          type="textarea"
          placeholder="请输入用户ID，多个用逗号分隔（留空则为公开分享）"
          :rows="2"
        />
      </div>

      <div>
        <label style="display: block; margin-bottom: 8px; color: #666">有效期</label>
        <NSpace>
          <NButton
            :type="expireType === 'forever' ? 'primary' : 'default'"
            @click="expireType = 'forever'"
          >
            永久有效
          </NButton>
          <NButton
            :type="expireType === 'days' ? 'primary' : 'default'"
            @click="expireType = 'days'"
          >
            指定过期时间
          </NButton>
        </NSpace>
      </div>

      <NDatePicker
        v-if="expireType === 'days'"
        v-model:value="expireTime"
        type="datetime"
        style="width: 100%"
      />
    </NSpace>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" :loading="submitLoading" @click="handleShare">
          分享
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>
