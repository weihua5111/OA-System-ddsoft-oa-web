<script setup lang="ts">
// 20261127-chenweihua：添加成员——PmUserPicker 单选循环攒多选清单，一次批量提交（MemberAddCmd.userIds[]）
import { ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { pmMemberApi, pmMetaApi } from '@/service/api/pm';
import PmUserPicker from '@/views/pm/components/PmUserPicker.vue';

const props = defineProps<{
  show: boolean;
  projectId: string;
  roles: { label: string; value: string }[];
}>();
const emit = defineEmits<{ (e: 'update:show', v: boolean): void; (e: 'saved'): void }>();

const message = useMessage();

const picked = ref<string | null>(null);
const selected = ref<{ userId: string; name: string }[]>([]);
const roleCode = ref<string | null>(null);
const allocation = ref<number>(100);
const submitting = ref(false);
const nameMap = ref<Record<string, string>>({});

async function loadNames() {
  const users = await pmMetaApi.users();
  if (users) {
    const map: Record<string, string> = {};
    for (const u of users) map[String(u.userId)] = u.nickName;
    nameMap.value = map;
  }
}

watch(
  () => props.show,
  v => {
    if (v) {
      picked.value = null;
      selected.value = [];
      roleCode.value = null;
      allocation.value = 100;
      loadNames();
    }
  }
);

// 单选循环：选中即入清单并清空选择器，支持连续加人
watch(picked, v => {
  if (!v) return;
  const id = String(v);
  if (!selected.value.some(s => s.userId === id)) {
    selected.value.push({ userId: id, name: nameMap.value[id] || id });
  }
  picked.value = null;
});

function removeUser(id: string) {
  selected.value = selected.value.filter(s => s.userId !== id);
}

async function submit() {
  if (!selected.value.length) {
    message.warning('请先选择要加入的成员');
    return;
  }
  if (!roleCode.value) {
    message.warning('请选择项目角色');
    return;
  }
  submitting.value = true;
  try {
    const res = await pmMemberApi.add({
      projectId: props.projectId,
      userIds: selected.value.map(s => s.userId),
      roleCode: roleCode.value,
      allocation: allocation.value
    });
    if (res !== null) {
      message.success('成员已添加（重复/无效用户自动跳过）');
      emit('update:show', false);
      emit('saved');
    }
  } finally {
    submitting.value = false;
  }
}
const modalStyle = { width: '480px', maxWidth: 'calc(100vw - 32px)' }; // 20261127-chenweihua：NModal 卡片会 teleport 到 body，宽度只能用行内 style 传给卡片，scoped CSS 命中不到
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="modalStyle"
    title="添加成员"
    class="add-modal"
    :mask-closable="false"
    @update:show="emit('update:show', $event)"
  >
    <NForm label-placement="top">
      <NFormItem label="选择成员（可连续添加多人）" required>
        <div class="pick-area">
          <PmUserPicker v-model="picked" />
          <div v-if="selected.length" class="picked-list">
            <NTag v-for="s in selected" :key="s.userId" size="small" closable @close="removeUser(s.userId)">
              {{ s.name }}
            </NTag>
          </div>
        </div>
      </NFormItem>
      <NFormItem label="项目角色" required>
        <NSelect v-model:value="roleCode" :options="roles" placeholder="选择角色（负责人角色不可批量授予）" />
      </NFormItem>
      <NFormItem label="投入比例（%）" required>
        <NInputNumber v-model:value="allocation" :min="0" :max="100" :step="10" class="full-w" />
      </NFormItem>
    </NForm>
    <template #footer>
      <div class="modal-footer">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="submit">
          添加 {{ selected.length ? `（${selected.length} 人）` : '' }}
        </NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.add-modal {
  width: 480px;
  max-width: calc(100vw - 32px);
}
.pick-area {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.picked-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.full-w {
  width: 100%;
}
.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
