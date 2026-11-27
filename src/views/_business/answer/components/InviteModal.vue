<script setup lang="ts">
// 20261126-chenweihua：邀请回答弹窗——复用仓内 UserSelect（/system/user/optionselect 真实用户），
// 多选 ≤20 人 → fetchInvite → 成功提示「已通知受邀人」。ID 一律 String 化，防雪花精度丢失。
import { ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import UserSelect from '@/components/custom/user-select.vue';
import { fetchInvite } from '../demo/source';
import { demoMode } from '../demo/mode';

const props = defineProps<{ questionId: string }>();

const emit = defineEmits<{ (e: 'invited'): void }>();

const show = defineModel<boolean>('show', { default: false });

defineOptions({ name: 'InviteModal' });

const message = useMessage();

const MAX_INVITEES = 20;
// 演示模式不依赖用户接口，用固定候选人保证离线可操作
const demoUserOptions = [
  { label: '李架构（前端）', value: '2002' },
  { label: '王稳健（后端）', value: '2003' },
  { label: '赵账房（账务）', value: '2004' },
  { label: '孙测试（质量）', value: '2005' },
  { label: '周产品（产品）', value: '2006' },
  { label: '吴运维（运维）', value: '2008' }
];
const userIds = ref<string[]>([]);
const submitting = ref(false);

// 每次打开清空上次选择，避免误把上一批人再邀请一遍
watch(show, visible => {
  if (visible) userIds.value = [];
});

/** UserSelect 的选项 value 来自系统用户接口（可能 number 承载），统一转 string */
function onUsersUpdate(value: unknown) {
  const ids = Array.isArray(value) ? value.map(String) : [];
  if (ids.length > MAX_INVITEES) {
    message.warning(`一次最多邀请 ${MAX_INVITEES} 人`);
  }
  userIds.value = ids.slice(0, MAX_INVITEES);
}

async function onSubmit() {
  if (!userIds.value.length || submitting.value) return;
  submitting.value = true;
  try {
    const { error } = await fetchInvite(props.questionId, userIds.value);
    if (error) return; // 错误提示由统一 request 全局弹出
    message.success('已通知受邀人');
    show.value = false;
    emit('invited');
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <NModal v-model:show="show" preset="card" title="邀请回答" class="invite-modal" :bordered="false">
    <div class="invite-hint">选择要邀请的用户（最多 {{ MAX_INVITEES }} 人），对方会收到站内邀请通知。</div>
    <UserSelect
      v-if="!demoMode"
      :value="userIds"
      multiple
      filterable
      clearable
      :max-tag-count="3"
      @update:value="onUsersUpdate"
    />
    <NSelect
      v-else
      :value="userIds"
      :options="demoUserOptions"
      multiple
      filterable
      clearable
      :max-tag-count="3"
      @update:value="onUsersUpdate"
    />
    <template #footer>
      <div class="invite-footer">
        <NButton @click="show = false">取消</NButton>
        <NButton type="primary" :loading="submitting" :disabled="!userIds.length" @click="onSubmit">发送邀请</NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.invite-modal {
  width: 480px;
  max-width: calc(100vw - 32px);
}
.invite-hint {
  margin-bottom: 10px;
  font-size: 12px;
  opacity: 0.65;
}
.invite-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
