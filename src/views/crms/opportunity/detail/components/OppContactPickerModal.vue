<script setup lang="ts">
/**
 * 添加联系人弹窗（结构级 1:1 对齐原型《商机详情》的「添加联系人」动态面板）
 *
 * 20261030-chenweihua：原型的面板是
 * 「* 选择联系人：」下拉 + 「* 联系人角色：」单选（主要联系人 / 次要联系人）
 * + 一句「添加的新主要联系人将替换对应商机的原主要联系人」+「新增客户联系人」入口。
 *
 * <p>20261030-chenweihua：商机表只有一个 contactId 字段（没有「次要联系人」列），
 * 所以选「次要联系人」时如实提示这一点 —— 控件保留，但不假装能存。
 */
import { computed, ref, watch } from 'vue';
import { NAlert, NButton, NForm, NFormItem, NModal, NRadio, NRadioGroup, NSelect, NSpace, NText } from 'naive-ui';
import type { CrmContact } from '@/types/api/crms';
import { formatCrmText } from '@/views/crms/utils/format';

/** 联系人角色 */
export type OppContactRole = 'main' | 'secondary';

interface Props {
  /** 是否显示 */
  show: boolean;
  /** 候选联系人（该客户名下的联系人） */
  contacts: CrmContact[];
  /** 提交中 */
  submitting?: boolean;
}

const props = withDefaults(defineProps<Props>(), { submitting: false });

const emit = defineEmits<{
  'update:show': [value: boolean];
  /** 确认选择 */
  confirm: [payload: { contactId: string; role: OppContactRole }];
  /** 新建客户联系人 */
  'create-contact': [];
}>();

/** 选中的联系人 id */
const contactId = ref<string | null>(null);
/** 联系人角色 */
const role = ref<OppContactRole>('main');

/** 候选人下拉 */
const contactOptions = computed(() =>
  props.contacts.map(item => ({
    label: `${formatCrmText(item.contactName)}（${formatCrmText(item.phone)}）`,
    value: item.id
  }))
);

/** 角色选项（原型：主要联系人 / 次要联系人） */
const ROLE_OPTIONS: { label: string; value: OppContactRole }[] = [
  { label: '主要联系人', value: 'main' },
  { label: '次要联系人', value: 'secondary' }
];

/** 提示文案（原型原文） */
const REPLACE_HINT = '添加的新主要联系人将替换对应商机的原主要联系人';

/** 确定 */
function handleConfirm(): void {
  if (!contactId.value) return;
  emit('confirm', { contactId: contactId.value, role: role.value });
}

watch(
  () => props.show,
  show => {
    if (!show) return;
    contactId.value = null;
    role.value = 'main';
  }
);
</script>

<template>
  <NModal
    :show="props.show"
    preset="card"
    :style="{ width: '760px', maxHeight: '85vh' }"
    title="添加联系人"
    class="crm-opp-contact-picker"
    :mask-closable="false"
    @update:show="v => emit('update:show', v)"
  >
    <NForm class="crm-form-grid" label-placement="left" label-width="96" size="small" :show-feedback="false">
      <NFormItem label="选择联系人：" required>
        <NSelect
          :value="contactId"
          :options="contactOptions"
          filterable
          placeholder="选择联系人"
          class="crm-opp-contact-picker__field"
          @update:value="v => (contactId = v)"
        />
      </NFormItem>

      <NFormItem label="联系人角色：" required>
        <NRadioGroup :value="role" @update:value="v => (role = v as OppContactRole)">
          <NSpace :size="16">
            <NRadio v-for="item in ROLE_OPTIONS" :key="item.value" :value="item.value">{{ item.label }}</NRadio>
          </NSpace>
        </NRadioGroup>
      </NFormItem>
    </NForm>

    <NText depth="3" class="crm-opp-contact-picker__hint">{{ REPLACE_HINT }}</NText>

    <NAlert
      v-if="role === 'secondary'"
      type="warning"
      :bordered="false"
      size="small"
      class="crm-opp-contact-picker__gap"
    >
      商机表只有一个 contactId 字段，没有「次要联系人」列（进度总表 BP-09），
      选「次要联系人」时本次只落主要联系人，次要联系人待后端补列后生效。
    </NAlert>

    <NSpace class="crm-opp-contact-picker__create">
      <NButton text type="primary" @click="emit('create-contact')">新增客户联系人</NButton>
    </NSpace>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="props.submitting" :disabled="!contactId" @click="handleConfirm">确定</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.crm-opp-contact-picker__field {
  width: 100%;
}

.crm-opp-contact-picker__hint {
  font-size: 12px;
}

.crm-opp-contact-picker__gap {
  margin-top: 8px;
}

.crm-opp-contact-picker__create {
  margin-top: 8px;
}
</style>
