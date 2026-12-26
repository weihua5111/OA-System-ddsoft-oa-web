<script setup lang="ts">
/**
 * 到期提醒设置组件
 * FlowEngine - 合同管理模块
 * 功能：设置合同到期提前提醒天数和提醒人员
 */
import { computed, ref, watch } from 'vue';
import { NButton, NCard, NForm, NFormItem, NIcon, NInput, NInputNumber, NSpace, NTag, useMessage } from 'naive-ui';
import { AddOutline } from '@vicons/ionicons5';
import type { ContractMemberPO } from '@/types/api/personnel';

const props = defineProps<{
  expireDay?: number;
  expireNumber?: string;
  expireContractMember?: ContractMemberPO[];
}>();

const emit = defineEmits<{
  (e: 'update:expireDay', value: number): void;
  (e: 'update:expireNumber', value: string): void;
  (e: 'update:expireContractMember', value: ContractMemberPO[]): void;
}>();

defineOptions({ name: 'ExpireReminderSettings' });

const message = useMessage();

// 本地提醒天数
const localExpireDay = ref(props.expireDay || 30);

// 本地提醒频次
const localExpireNumber = ref(props.expireNumber || '1');

// 本地提醒人员
const localMembers = ref<ContractMemberPO[]>(props.expireContractMember || []);

// 提醒频次选项
const frequencyOptions = [
  { label: '每天一次', value: '1' },
  { label: '每周一次', value: '2' },
  { label: '每月一次', value: '3' },
  { label: '每月两次', value: '4' }
];

// 监听props变化
watch(
  () => props.expireDay,
  val => {
    localExpireDay.value = val || 30;
  }
);

watch(
  () => props.expireNumber,
  val => {
    localExpireNumber.value = val || '1';
  }
);

watch(
  () => props.expireContractMember,
  val => {
    localMembers.value = val ? [...val] : [];
  },
  { immediate: true, deep: true }
);

// 更新数据
function updateExpireDay(val: number | null) {
  // NInputNumber 清空时回传 null，归一化为 0 以符合 number 契约
  const day = val ?? 0;
  localExpireDay.value = day;
  emit('update:expireDay', day);
}

function updateExpireNumber(val: string) {
  localExpireNumber.value = val;
  emit('update:expireNumber', val);
}

function updateMembers(members: ContractMemberPO[]) {
  localMembers.value = [...members];
  emit('update:expireContractMember', [...members]);
}

// 添加提醒人员
function handleAddMember() {
  // 触发父组件打开用户选择器
  emit('update:expireContractMember', localMembers.value);
}

// 移除提醒人员
function handleRemoveMember(index: number) {
  localMembers.value.splice(index, 1);
  emit('update:expireContractMember', [...localMembers.value]);
}

// 格式化频次显示
function formatFrequency(val: string): string {
  const opt = frequencyOptions.find(o => o.value === val);
  return opt?.label || val;
}
</script>

<template>
  <NCard title="到期提醒设置" size="small" class="expire-reminder-card">
    <NForm label-placement="left" label-width="100">
      <!-- 提前提醒天数 -->
      <NFormItem label="提前提醒">
        <NSpace align="center">
          <NInputNumber
            :value="localExpireDay"
            :min="0"
            :max="365"
            :precision="0"
            placeholder="天数"
            style="width: 100px"
            @update:value="updateExpireDay"
          >
            <template #suffix>天</template>
          </NInputNumber>
          <span class="hint">设置提前多少天开始提醒</span>
        </NSpace>
      </NFormItem>

      <!-- 提醒频次 -->
      <NFormItem label="提醒频次">
        <NSpace align="center">
          <NSpace>
            <NTag
              v-for="opt in frequencyOptions"
              :key="opt.value"
              :type="localExpireNumber === opt.value ? 'success' : 'default'"
              :closable="localExpireNumber === opt.value"
              @close="localExpireNumber !== opt.value && updateExpireNumber(opt.value)"
              @click="updateExpireNumber(opt.value)"
            >
              {{ opt.label }}
            </NTag>
          </NSpace>
        </NSpace>
      </NFormItem>

      <!-- 提醒人员 -->
      <NFormItem label="提醒人员">
        <div class="members-area">
          <div class="members-list">
            <NTag
              v-for="(member, index) in localMembers"
              :key="index"
              type="info"
              closable
              @close="handleRemoveMember(index)"
            >
              {{ member.memberName }}
            </NTag>
            <span v-if="localMembers.length === 0" class="no-members">暂未选择提醒人员</span>
          </div>
          <NButton size="small" type="primary" @click="handleAddMember">
            <template #icon>
              <NIcon aria-hidden="true"><AddOutline /></NIcon>
            </template>
            选择人员
          </NButton>
        </div>
      </NFormItem>
    </NForm>
  </NCard>
</template>

<style scoped>
.expire-reminder-card {
  border-radius: 8px;
  margin-bottom: 16px;
}

.hint {
  color: var(--text-3);
  font-size: 12px;
  margin-left: 8px;
}

.members-area {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
}

.members-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  min-height: 32px;
  padding: 8px;
  background: var(--hover-bg-color);
  border-radius: 4px;
}

.no-members {
  color: var(--text-3);
  font-size: 13px;
  line-height: 24px;
}
</style>
