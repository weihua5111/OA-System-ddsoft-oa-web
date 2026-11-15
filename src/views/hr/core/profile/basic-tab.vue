<script setup lang="ts">
// 20261115-chenweihua：档案·基本信息页签。sys_user 投影描述列表；敏感字段掩码+明文查看留痕；
// 关键字段（部门/岗位/职级/员工状态）只读并标注「由单据驱动变更」；编辑仅放行非关键字段白名单。
// 依赖：demo/store（兼岗名称投影/查看留痕）、共享组件、profile/meta。被依赖：profile.vue。
import { computed, ref, watch } from 'vue';
import type { HrEmployee } from '@/types/api/hr/core';
import HrSensitive from '../../components/hr-sensitive.vue';
import HrStatusTag from '../../components/hr-status-tag.vue';
import HrForm from '../../components/hr-form.vue';
import type { HrSection } from '../../components/hr-form.vue';
import { hdb, logChange } from '../../demo/store';
import { EDITABLE_BASIC_KEYS, EDUCATION_OPTIONS } from './meta';

const props = defineProps<{
  employee: HrEmployee;
  deptName: string;
  postName: string;
  levelName: string;
  canEdit: boolean;
}>();
const emit = defineEmits<{ (e: 'save', patch: Record<string, any>): void }>();

const SEX_LABEL: Record<string, string> = { '0': '男', '1': '女', '2': '未知' };

const keyFields = computed(() => [
  { label: '部门', text: props.deptName },
  { label: '岗位', text: props.postName },
  { label: '职级', text: props.levelName }
]);
const plainFields = computed(() => {
  const e = props.employee;
  const otherPosts = e.otherPostIds.map(id => hdb.posts.find(p => p.id === id)?.name ?? id).join('、');
  const fields = [
    { label: '工号', text: e.employeeNo },
    { label: '姓名', text: e.name },
    { label: '性别', text: SEX_LABEL[e.sex] ?? '未知' },
    { label: '入职日期', text: e.entryDate },
    { label: '转正日期', text: e.formalDate },
    { label: '试用期（月）', text: String(e.probationMonths) },
    { label: '最高学历', text: e.education },
    { label: '邮箱', text: e.email },
    { label: '出生日期', text: e.birthday },
    { label: '参加工作日期', text: e.workStartDate },
    { label: '账号状态', text: e.accountActive ? '启用' : '停用' },
    { label: '兼岗', text: otherPosts }
  ];
  if (e.empStatus === 'left' || e.empStatus === 'retired') {
    fields.push({ label: '离职日期', text: e.leaveDate }, { label: '离职原因', text: e.leaveReason });
  }
  return fields;
});

// 20261115-chenweihua：明文查看每次都须留痕（HrSensitive 授权/值变更自动复位掩码，R19）。
function logView(field: string) {
  logChange({
    entity: 'employee',
    entityId: props.employee.id,
    entityName: props.employee.name,
    field: `${field}(明文查看)`,
    before: '',
    after: ''
  });
}

const show = ref(false);
const formRef = ref<InstanceType<typeof HrForm>>();
const formModel = ref<Record<string, any>>({});
// 20261115-chenweihua：R29——授权收回兜底：编辑模态开着时编辑权被收回即关闭，
// 不留残留编辑面（与薪酬页签 watch(canSalary) 回退、R19 授权变化复位掩码同口径）。
watch(
  () => props.canEdit,
  v => {
    if (!v) show.value = false;
  }
);
const sections: HrSection[] = [
  {
    title: '可编辑字段（关键字段由单据驱动变更）',
    fields: [
      { key: 'education', label: '最高学历', type: 'select', options: EDUCATION_OPTIONS },
      { key: 'address', label: '居住地址', type: 'text' },
      { key: 'email', label: '邮箱', type: 'text' },
      { key: 'phone', label: '手机号', type: 'text' },
      { key: 'birthday', label: '出生日期', type: 'date' },
      { key: 'workStartDate', label: '参加工作日期', type: 'date' }
    ]
  }
];
function openEdit() {
  const e = props.employee as Record<string, any>;
  const model: Record<string, any> = {};
  EDITABLE_BASIC_KEYS.forEach(k => {
    model[k] = e[k] ?? '';
  });
  formModel.value = model;
  // 20261115-chenweihua：R30——编辑表单直接暴露手机号明文，与展示面「查看」同口径留痕（R19）；
  // 空值无明文可看，不写噪声留痕。
  if (e.phone) logView('phone');
  show.value = true;
}
function onShow(v: boolean) {
  if (!v) show.value = false;
}
function submit() {
  if (formRef.value && !formRef.value.validate()) return;
  emit('save', { ...formModel.value });
  show.value = false;
}
</script>

<template>
  <div class="pf-basic">
    <div v-if="canEdit" class="pf-basic__actions">
      <NButton size="small" type="primary" @click="openEdit">编辑基本信息</NButton>
      <span class="pf-basic__hint">部门/岗位/职级/员工状态须通过入职/转正/异动/离职单据变更</span>
    </div>
    <div class="pf-basic__grid">
      <div v-for="f in keyFields" :key="f.label" class="pf-field">
        <span class="pf-field__label">{{ f.label }}</span>
        <span class="pf-field__value">
          {{ f.text }}
          <NTag size="small" type="warning" :bordered="false">由单据驱动变更</NTag>
        </span>
      </div>
      <div class="pf-field">
        <span class="pf-field__label">员工状态</span>
        <span class="pf-field__value">
          <HrStatusTag :status="employee.empStatus" />
          <NTag size="small" type="warning" :bordered="false">由单据驱动变更</NTag>
        </span>
      </div>
      <div v-for="f in plainFields" :key="f.label" class="pf-field">
        <span class="pf-field__label">{{ f.label }}</span>
        <span class="pf-field__value">{{ f.text || '—' }}</span>
      </div>
      <div class="pf-field">
        <span class="pf-field__label">手机号</span>
        <span class="pf-field__value">
          <HrSensitive :value="employee.phone" kind="phone" :can-view="canEdit" @view="logView('phone')" />
        </span>
      </div>
      <div class="pf-field">
        <span class="pf-field__label">身份证号</span>
        <span class="pf-field__value">
          <HrSensitive :value="employee.idCard" kind="idCard" :can-view="canEdit" @view="logView('idCard')" />
        </span>
      </div>
      <div class="pf-field">
        <span class="pf-field__label">银行卡号</span>
        <span class="pf-field__value">
          <HrSensitive :value="employee.bankCard" kind="bank" :can-view="canEdit" @view="logView('bankCard')" />
        </span>
      </div>
    </div>
    <NModal :show="show" preset="card" title="编辑基本信息" style="width: 640px" @update:show="onShow">
      <HrForm ref="formRef" :sections="sections" :model-value="formModel" @update:model-value="v => (formModel = v)" />
      <template #footer>
        <NSpace justify="end">
          <NButton @click="show = false">取消</NButton>
          <NButton type="primary" @click="submit">保存</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.pf-basic {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.pf-basic__actions {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 10px;
}
.pf-basic__hint {
  font-size: 12px;
  opacity: 0.65;
}
.pf-basic__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 4px 20px;
}
.pf-field {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 10px;
  padding: 7px 0;
  font-size: 13px;
  border-bottom: 1px dashed var(--divider-color, #efeff5);
}
.pf-field__label {
  width: 110px;
  flex-shrink: 0;
  opacity: 0.65;
}
.pf-field__value {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 6px;
  min-width: 0;
  word-break: break-all;
}
</style>
