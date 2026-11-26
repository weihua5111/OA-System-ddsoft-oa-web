<script setup lang="ts">
// 20261127-chenweihua：容量管理抽屉——成员周工时（默认 40h，后端限 1–80）
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { FormInst, FormRules } from 'naive-ui';
import { pmResourceApi } from '@/service/api/pm';
import type { PmUserOption } from '@/types/api/pm';

const props = defineProps<{ show: boolean; users: PmUserOption[] }>();
const emit = defineEmits<{ (e: 'update:show', v: boolean): void; (e: 'saved'): void }>();
const message = useMessage();

const formRef = ref<FormInst | null>(null);
const userId = ref<string | null>(null);
const weeklyHours = ref<number | null>(40);
const loading = ref(false);
const loadError = ref(false);
const saving = ref(false);

const rules: FormRules = {
  userId: { required: true, message: '请选择成员', trigger: ['change', 'blur'] },
  weeklyHours: {
    required: true,
    type: 'number',
    min: 1,
    max: 80,
    message: '周工时必须在 1–80 之间',
    trigger: ['change', 'blur']
  }
};

const userOptions = computed(() =>
  props.users.map(u => ({ label: u.deptName ? `${u.nickName}（${u.deptName}）` : u.nickName, value: String(u.userId) }))
);

async function loadCapacity() {
  if (!userId.value) return;
  loading.value = true;
  loadError.value = false;
  try {
    const data = await pmResourceApi.capacity(userId.value);
    weeklyHours.value = data?.weeklyHours === null || data?.weeklyHours === undefined ? 40 : Number(data.weeklyHours);
  } catch {
    loadError.value = true;
  } finally {
    loading.value = false;
  }
}

watch(userId, loadCapacity);
watch(
  () => props.show,
  show => {
    if (show && !userId.value && props.users.length) {
      userId.value = String(props.users[0].userId);
    }
  }
);

async function save() {
  try {
    await formRef.value?.validate();
  } catch {
    return;
  }
  if (!userId.value || weeklyHours.value === null || weeklyHours.value === undefined) return;
  saving.value = true;
  try {
    const user = props.users.find(u => String(u.userId) === String(userId.value));
    await pmResourceApi.updateCapacity({
      userId: userId.value,
      userName: user?.nickName,
      weeklyHours: weeklyHours.value
    });
    message.success('周容量已保存');
    emit('saved');
  } catch {
    // 全局错误提示已弹出，保留表单供修改重试
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <NDrawer :show="show" :width="400" @update:show="emit('update:show', $event)">
    <NDrawerContent title="容量管理" closable>
      <NForm ref="formRef" :model="{ userId, weeklyHours }" :rules="rules" label-placement="top">
        <NFormItem label="成员" path="userId" required>
          <NSelect v-model:value="userId" :options="userOptions" placeholder="选择成员" filterable />
        </NFormItem>
        <NSpin :show="loading">
          <NAlert v-if="loadError" type="error" title="容量加载失败" class="cap-alert">
            <NButton size="tiny" @click="loadCapacity">重试</NButton>
          </NAlert>
          <NFormItem v-else label="周工时（小时）" path="weeklyHours" required>
            <NInputNumber v-model:value="weeklyHours" :min="1" :max="80" :step="1" class="hours-input" />
          </NFormItem>
        </NSpin>
        <p class="cap-hint">默认 40h/周；请假日容量按请假小时数扣减，负载热力随之重算。</p>
      </NForm>
      <template #footer>
        <NButton type="primary" :loading="saving" :disabled="loadError" @click="save">保存</NButton>
      </template>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.hours-input {
  width: 100%;
}
.cap-alert {
  margin-bottom: 12px;
}
.cap-hint {
  margin: 8px 0 0;
  font-size: 12px;
  color: var(--text-3);
}
</style>
