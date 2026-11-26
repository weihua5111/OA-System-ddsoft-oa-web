<script setup lang="ts">
// 20261127-chenweihua：请假管理抽屉——区间查询 + 登记（日历选日）+ 删除；请假日容量扣减由后端重算
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { FormInst, FormRules } from 'naive-ui';
import dayjs from 'dayjs';
import { AddOutline } from '@vicons/ionicons5';
import { pmResourceApi } from '@/service/api/pm';
import type { PmLeave, PmUserOption } from '@/types/api/pm';

const props = defineProps<{ show: boolean; users: PmUserOption[] }>();
const emit = defineEmits<{ (e: 'update:show', v: boolean): void; (e: 'changed'): void }>();
const message = useMessage();

const userOptions = computed(() =>
  props.users.map(u => ({ label: u.deptName ? `${u.nickName}（${u.deptName}）` : u.nickName, value: String(u.userId) }))
);

function userNameOf(id: string): string {
  return props.users.find(u => String(u.userId) === String(id))?.nickName || id;
}

/* ---------- 查询 ---------- */
const filterUser = ref<string | null>(null);
const filterRange = ref<[number, number] | null>([
  dayjs().startOf('month').valueOf(),
  dayjs().endOf('month').valueOf()
]);
const listLoading = ref(false);
const listError = ref(false);
const leaves = ref<PmLeave[]>([]);

async function loadLeaves() {
  listLoading.value = true;
  listError.value = false;
  try {
    const data = await pmResourceApi.leave({
      userId: filterUser.value || undefined,
      dateFrom: filterRange.value ? dayjs(filterRange.value[0]).format('YYYY-MM-DD') : undefined,
      dateTo: filterRange.value ? dayjs(filterRange.value[1]).format('YYYY-MM-DD') : undefined
    });
    leaves.value = data || [];
  } catch {
    listError.value = true;
  } finally {
    listLoading.value = false;
  }
}

watch(
  () => props.show,
  show => {
    if (show) loadLeaves();
  }
);
watch([filterUser, filterRange], () => {
  if (props.show) loadLeaves();
});

/* ---------- 登记 ---------- */
const formRef = ref<FormInst | null>(null);
const form = ref<{ userId: string | null; dateTs: number | null; hours: number | null; reason: string }>({
  userId: null,
  dateTs: null,
  hours: 8,
  reason: ''
});
const submitting = ref(false);

const rules: FormRules = {
  userId: { required: true, message: '请选择成员', trigger: ['change', 'blur'] },
  dateTs: { required: true, type: 'number', message: '请选择请假日期', trigger: ['change', 'blur'] },
  hours: {
    required: true,
    type: 'number',
    min: 0,
    max: 24,
    message: '小时数必须在 0–24 之间',
    trigger: ['change', 'blur']
  }
};

async function submit() {
  try {
    await formRef.value?.validate();
  } catch {
    return;
  }
  if (
    !form.value.userId ||
    form.value.dateTs === null ||
    form.value.dateTs === undefined ||
    form.value.hours === null ||
    form.value.hours === undefined
  )
    return;
  submitting.value = true;
  try {
    await pmResourceApi.createLeave({
      userId: form.value.userId,
      leaveDate: dayjs(form.value.dateTs).format('YYYY-MM-DD'),
      hours: form.value.hours,
      reason: form.value.reason.trim() || undefined
    });
    message.success('请假已登记');
    form.value.dateTs = null;
    form.value.reason = '';
    loadLeaves();
    emit('changed');
  } catch {
    // 同日重复等校验错误由全局提示，保留表单
  } finally {
    submitting.value = false;
  }
}

async function removeLeave(row: PmLeave) {
  try {
    await pmResourceApi.removeLeave(String(row.id));
    message.success('请假已删除');
    loadLeaves();
    emit('changed');
  } catch {
    // 全局错误提示已弹出
  }
}
</script>

<template>
  <NDrawer :show="show" :width="520" @update:show="emit('update:show', $event)">
    <NDrawerContent title="请假管理" closable>
      <div class="filter-row">
        <NSelect
          v-model:value="filterUser"
          :options="userOptions"
          placeholder="全部成员"
          filterable
          clearable
          size="small"
          class="filter-user"
        />
        <NDatePicker v-model:value="filterRange" type="daterange" size="small" clearable />
      </div>

      <NSpin :show="listLoading">
        <NAlert v-if="listError" type="error" title="请假记录加载失败" class="leave-alert">
          <NButton size="tiny" @click="loadLeaves">重试</NButton>
        </NAlert>
        <table v-else-if="leaves.length" class="pv-table">
          <thead>
            <tr>
              <th>成员</th>
              <th>日期</th>
              <th>小时</th>
              <th>事由</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="l in leaves" :key="l.id">
              <td>{{ userNameOf(l.userId) }}</td>
              <td>{{ l.leaveDate }}</td>
              <td>{{ l.hours ?? '—' }}</td>
              <td class="reason-cell">{{ l.reason || '—' }}</td>
              <td>
                <NPopconfirm @positive-click="removeLeave(l)">
                  <template #trigger>
                    <NButton size="tiny" type="error" quaternary>删除</NButton>
                  </template>
                  删除后当日容量恢复，确认删除？
                </NPopconfirm>
              </td>
            </tr>
          </tbody>
        </table>
        <NEmpty v-else-if="!listLoading" description="区间内暂无请假记录" class="leave-empty" />
      </NSpin>

      <NDivider title-placement="left">登记请假</NDivider>
      <NForm ref="formRef" :model="form" :rules="rules" label-placement="top">
        <NFormItem label="成员" path="userId" required>
          <NSelect v-model:value="form.userId" :options="userOptions" placeholder="选择成员" filterable />
        </NFormItem>
        <div class="form-row">
          <NFormItem label="请假日期" path="dateTs" required class="form-date">
            <NDatePicker v-model:value="form.dateTs" type="date" :clearable="false" class="full" />
          </NFormItem>
          <NFormItem label="小时数" path="hours" required class="form-hours">
            <NInputNumber v-model:value="form.hours" :min="0" :max="24" :step="1" class="full" />
          </NFormItem>
        </div>
        <NFormItem label="事由">
          <NInput v-model:value="form.reason" type="textarea" :rows="2" placeholder="选填" />
        </NFormItem>
        <NButton type="primary" :loading="submitting" @click="submit">
          <template #icon>
            <NIcon><AddOutline /></NIcon>
          </template>
          登记
        </NButton>
      </NForm>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.filter-row {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}
.filter-user {
  width: 180px;
}
.leave-alert {
  margin-bottom: 12px;
}
.leave-empty {
  padding: 24px 0;
}
.pv-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.pv-table th {
  padding: 8px 10px;
  text-align: left;
  font-weight: 600;
  color: var(--text-2);
  background: var(--fill-3);
  border-bottom: 1px solid var(--line-color);
}
.pv-table td {
  padding: 10px;
  height: 44px;
  color: var(--text-1);
  border-bottom: 1px solid var(--line-color);
}
.reason-cell {
  max-width: 140px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.form-row {
  display: flex;
  gap: 12px;
}
.form-date {
  flex: 1;
}
.form-hours {
  flex: 0 0 140px;
}
.full {
  width: 100%;
}
</style>
