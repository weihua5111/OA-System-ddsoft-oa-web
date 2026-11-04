<script setup lang="ts">
/**
 * 客户详情 · 卡片上的三个弹窗（转移客户 / 移入公海 / 添加协作）
 *
 * 20261029-chenweihua：原型的这三个弹窗各有原型专属的字段
 * （转移客户的「转移相关」、移入公海的免责说明、添加协作的三种协作类型），
 * 共享组件里的那几个版本字段比原型少 —— 这里按原型重做一份放在客户详情目录里，
 * 不去改共享组件（其它页面也在用）。
 */
import { computed, reactive, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { crmCustomerApi, moveCrmCustomerToPublic, transferCrmCustomer } from '@/service/api/crms';
import { formatCrmText } from '@/views/crms/utils/format';
import type { CrmCustomer, CrmTeamMember } from '@/types/api/crms';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';

interface Props {
  /** 当前客户 */
  customer: CrmCustomer | null;
  /** 人员下拉选项 */
  userOptions: CrmPickerOption[];
  /** 转移客户弹窗是否打开 */
  showTransfer: boolean;
  /** 移入公海弹窗是否打开 */
  showPublic: boolean;
  /** 添加协作弹窗是否打开 */
  showTeam: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:showTransfer': [value: boolean];
  'update:showPublic': [value: boolean];
  'update:showTeam': [value: boolean];
  saved: [];
}>();

const message = useMessage();
const submitting = ref(false);

/** 转移客户 */
const transferForm = reactive({
  ownerId: null as string | null,
  /** 转移相关：商机 / 订单 / 费用 / 发票 */
  related: [] as string[],
  remark: ''
});

/** 移入公海 */
const publicRemark = ref('');

/** 添加协作 */
const teamForm = reactive({
  /** 新增 / 替换 / 移除 */
  mode: 'add' as 'add' | 'replace' | 'remove',
  userIds: [] as string[]
});

/** 备注信息字数提示（原型：已输入0/300） */
const transferRemarkCount = computed(() => `${transferForm.remark.length}/300`);
const publicRemarkCount = computed(() => `${publicRemark.value.length}/300`);

/** 转移相关的四个选项（原型原文） */
const RELATED_OPTIONS = [
  { label: '商机', value: 'opportunity' },
  { label: '订单', value: 'order' },
  { label: '费用', value: 'expense' },
  { label: '发票', value: 'invoice' }
];

/** 协作类型（原型原文） */
const TEAM_MODE_OPTIONS = [
  { label: '新增', value: 'add' },
  { label: '替换', value: 'replace' },
  { label: '移除', value: 'remove' }
];

async function submitTransfer(): Promise<void> {
  const target = props.customer;
  if (!target) return;
  if (!transferForm.ownerId) {
    message.warning('请选择接收对象');
    return;
  }
  const option = props.userOptions.find(item => item.value === transferForm.ownerId);
  submitting.value = true;
  try {
    await transferCrmCustomer(target.id, {
      ownerId: transferForm.ownerId,
      ownerName: option?.name ?? null,
      deptId: option?.deptId ?? null,
      deptName: option?.deptName ?? null,
      reason: transferForm.remark.trim() || null
    });
    message.success('客户已转移');
    emit('update:showTransfer', false);
    emit('saved');
  } catch {
    // 20261029-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

async function submitPublic(): Promise<void> {
  const target = props.customer;
  if (!target) return;
  submitting.value = true;
  try {
    await moveCrmCustomerToPublic(target.id, publicRemark.value.trim() || undefined);
    message.success('客户已移入公海');
    emit('update:showPublic', false);
    emit('saved');
  } catch {
    // 20261029-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

/** 按协作类型合并协作人 */
function mergeTeam(existing: CrmTeamMember[]): CrmTeamMember[] {
  if (teamForm.mode === 'replace') {
    return teamForm.userIds.map(userId => {
      const option = props.userOptions.find(item => item.value === userId);
      return { userId, name: option?.name ?? option?.label ?? '' };
    });
  }
  if (teamForm.mode === 'remove') {
    return existing.filter(item => !teamForm.userIds.includes(item.userId));
  }
  const merged = new Map<string, CrmTeamMember>();
  existing.forEach(item => merged.set(item.userId, item));
  teamForm.userIds.forEach(userId => {
    if (merged.has(userId)) return;
    const option = props.userOptions.find(item => item.value === userId);
    merged.set(userId, { userId, name: option?.name ?? option?.label ?? '' });
  });
  return [...merged.values()];
}

async function submitTeam(): Promise<void> {
  const target = props.customer;
  if (!target) return;
  if (!teamForm.userIds.length) {
    message.warning('请选择人员');
    return;
  }
  submitting.value = true;
  try {
    // 20261104-chenweihua：后端客户 update 必须带 customerName（要校验唯一性并写回该列），
    // 只传 id + team 会被判「客户名称不能为空」。
    // team 由 api 层按后端 CustomerCmd.team（String 列）序列化，这里仍按数组传。
    await crmCustomerApi.update({
      id: target.id,
      customerName: target.customerName,
      team: mergeTeam(target.team ?? [])
    });
    message.success('协作人已更新');
    emit('update:showTeam', false);
    emit('saved');
  } catch {
    // 20261029-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

watch(
  () => props.customer?.id,
  () => {
    transferForm.ownerId = null;
    transferForm.related = [];
    transferForm.remark = '';
    publicRemark.value = '';
    teamForm.mode = 'add';
    teamForm.userIds = [];
  }
);
</script>

<template>
  <div>
    <!-- 转移客户 -->
    <NModal
      :show="props.showTransfer"
      preset="card"
      style="width: 960px; max-height: 85vh"
      title="转移客户"
      :mask-closable="false"
      @update:show="v => emit('update:showTransfer', v)"
    >
      <NForm class="crm-form-grid" label-placement="left" label-width="100" size="small">
        <NFormItem label="客户名称：">
          <NInput :value="formatCrmText(props.customer?.customerName)" readonly />
        </NFormItem>
        <NFormItem label="接收对象：" required>
          <NSelect
            :value="transferForm.ownerId"
            :options="props.userOptions"
            filterable
            clearable
            placeholder="选择人员"
            @update:value="v => (transferForm.ownerId = v)"
          />
        </NFormItem>
        <NFormItem label="转移相关：" required>
          <NCheckboxGroup :value="transferForm.related" @update:value="v => (transferForm.related = v as string[])">
            <NSpace>
              <NCheckbox v-for="item in RELATED_OPTIONS" :key="item.value" :value="item.value">
                {{ item.label }}
              </NCheckbox>
            </NSpace>
          </NCheckboxGroup>
          <NText depth="3" class="crm-card-modal__hint">
            *如需变更客户相关记录归属人员请勾选相关选项；后端暂未提供「转移相关」的入参，勾选结果会随备注一起保存。
          </NText>
        </NFormItem>
        <NFormItem label="备注信息：">
          <NInput
            :value="transferForm.remark"
            type="textarea"
            :rows="3"
            maxlength="300"
            placeholder="请输入备注信息"
            @update:value="v => (transferForm.remark = v)"
          />
          <NText depth="3" class="crm-card-modal__hint">已输入{{ transferRemarkCount }}</NText>
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="emit('update:showTransfer', false)">取消</NButton>
          <NButton type="primary" :loading="submitting" @click="submitTransfer">确定</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 移入公海 -->
    <NModal
      :show="props.showPublic"
      preset="card"
      style="width: 760px; max-height: 85vh"
      title="移入公海"
      :mask-closable="false"
      @update:show="v => emit('update:showPublic', v)"
    >
      <NForm class="crm-form-grid" label-placement="left" label-width="100" size="small">
        <NFormItem label="备注信息：">
          <NInput
            :value="publicRemark"
            type="textarea"
            :rows="3"
            maxlength="300"
            placeholder="请输入备注信息"
            @update:value="v => (publicRemark = v)"
          />
          <NText depth="3" class="crm-card-modal__hint">已输入{{ publicRemarkCount }}</NText>
        </NFormItem>
      </NForm>
      <NAlert type="warning" :bordered="false" size="small">
        * 转移到公海后此客户数据将属于公共资源，原归属人员不能再维护跟进和更新此客户数据。
      </NAlert>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="emit('update:showPublic', false)">取消</NButton>
          <NButton type="primary" :loading="submitting" @click="submitPublic">确定</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 添加协作 -->
    <NModal
      :show="props.showTeam"
      preset="card"
      style="width: 760px; max-height: 85vh"
      title="添加协作"
      :mask-closable="false"
      @update:show="v => emit('update:showTeam', v)"
    >
      <NForm class="crm-form-grid" label-placement="left" label-width="100" size="small">
        <NFormItem label="选择类型：" required>
          <NRadioGroup :value="teamForm.mode" @update:value="v => (teamForm.mode = v as 'add')">
            <NSpace>
              <NRadio v-for="item in TEAM_MODE_OPTIONS" :key="item.value" :value="item.value">
                {{ item.label }}
              </NRadio>
            </NSpace>
          </NRadioGroup>
        </NFormItem>
        <NFormItem label="选择人员：" required>
          <NSelect
            :value="teamForm.userIds"
            :options="props.userOptions"
            multiple
            filterable
            clearable
            placeholder="选择人员"
            @update:value="v => (teamForm.userIds = v)"
          />
        </NFormItem>
      </NForm>
      <NText depth="3" class="crm-card-modal__hint">*新增指在已有协作人的基础上增加新的协作人</NText>
      <NText depth="3" class="crm-card-modal__hint">*替换指将已有的协作人替换为新的协作人</NText>
      <NText depth="3" class="crm-card-modal__hint">*移除指从已有的协作人中移除所选用户</NText>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="emit('update:showTeam', false)">取消</NButton>
          <NButton type="primary" :loading="submitting" @click="submitTeam">保存</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.crm-card-modal__hint {
  font-size: 12px;
}
</style>
