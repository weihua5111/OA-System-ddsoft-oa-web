<script setup lang="ts">
// 20261115-chenweihua：伙伴「新建/编辑」表单弹窗（从 list.vue 抽出）。
// 为什么要抽：list.vue 一度 840 行，超出「新增 .vue ≤500 行」硬规则；
// 表单字段与列表渲染无关，单独成组件后两处职责各自独立。
import { computed, reactive, watch } from 'vue';
import {
  type Partner,
  type PartnerRole,
  type PartnerStatus,
  type RoleType,
  addPartner,
  db,
  pushToast,
  updatePartner
} from '../demo/store';
import { roleLabel, statusLabel } from '../demo/theme';

const props = defineProps<{
  show: boolean;
  partner: Partner | null;
}>();

const emit = defineEmits<{ 'update:show': [value: boolean] }>();

// 20261115-chenweihua：弹框尺寸保持脚本常量（naive-ui 弹框 teleport 到 body，scoped 类够不到），
// 模板里写静态 style 会被 vue/no-static-inline-styles 拦下。
const modalStyle = { width: '1080px' };

defineOptions({ name: 'PvPartnerFormModal' });

const roleOptions = (Object.keys(roleLabel) as RoleType[]).map(k => ({ label: roleLabel[k], value: k }));
const statusOptions = (Object.keys(statusLabel) as PartnerStatus[]).map(k => ({ label: statusLabel[k], value: k }));
const tagOptions = computed(() => db.tags.map(t => ({ label: t.name, value: t.id })));

const form = reactive({
  name: '',
  shortName: '',
  creditCode: '',
  legalPerson: '',
  industry: '智能制造',
  scale: '中型',
  province: '',
  city: '',
  status: 'potential' as PartnerStatus,
  ownerName: '当前用户',
  deptName: '采购部',
  annualAmount: 0,
  roles: [] as RoleType[],
  tagIds: [] as string[]
});

/** 新建时的表单默认值 */
function emptyForm(): typeof form {
  return {
    name: '',
    shortName: '',
    creditCode: '',
    legalPerson: '',
    industry: '智能制造',
    scale: '中型',
    province: '',
    city: '',
    status: 'potential' as PartnerStatus,
    ownerName: '当前用户',
    deptName: '采购部',
    annualAmount: 0,
    roles: ['supplier'] as RoleType[],
    tagIds: [] as string[]
  };
}

/** 编辑时用原伙伴档案回填；没有档案就是新建，走默认值 */
function fillForm(p: Partner | null): void {
  Object.assign(form, emptyForm());
  if (!p) return;
  Object.assign(form, {
    name: p.name,
    shortName: p.shortName,
    creditCode: p.creditCode,
    legalPerson: p.legalPerson,
    industry: p.industry,
    scale: p.scale,
    province: p.province,
    city: p.city,
    status: p.status,
    ownerName: p.ownerName,
    deptName: p.deptName,
    annualAmount: p.annualAmount,
    roles: p.roles.map(r => r.type),
    tagIds: [...p.tagIds]
  });
}

/** 编辑时用原角色对象回填等级与状态，避免把已有评级重置成 C */
function rolesOfPartner(p: Partner | null): PartnerRole[] {
  return form.roles.map(t => {
    const prev = p?.roles.find(r => r.type === t);
    return {
      type: t,
      grade: prev?.grade ?? ('C' as const),
      status: prev?.status ?? ('active' as const),
      qualifiedDate: prev?.qualifiedDate ?? new Date().toISOString().slice(0, 10)
    };
  });
}

watch(
  () => [props.show, props.partner] as const,
  ([show, p]) => {
    if (show) fillForm(p);
  },
  { immediate: true }
);

async function submitForm(): Promise<void> {
  if (!form.name.trim()) {
    pushToast('warning', '请填写企业名称');
    return;
  }
  const roles = rolesOfPartner(props.partner);
  if (props.partner) {
    await updatePartner(props.partner.id, { ...form, roles, tagIds: [...form.tagIds] });
  } else {
    await addPartner({ ...form, roles, tagIds: [...form.tagIds] });
  }
  emit('update:show', false);
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :title="partner ? '编辑伙伴' : '新建伙伴'"
    :style="modalStyle"
    :mask-closable="false"
    @update:show="(v: boolean) => emit('update:show', v)"
  >
    <NForm label-placement="left" label-width="90" size="small">
      <NGrid :cols="3" :x-gap="14">
        <NGi>
          <NFormItem label="企业名称">
            <NInput :value="form.name" placeholder="全称" @update:value="(v: unknown) => (form.name = v as string)" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="简称">
            <NInput :value="form.shortName" @update:value="(v: unknown) => (form.shortName = v as string)" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="信用代码">
            <NInput :value="form.creditCode" @update:value="(v: unknown) => (form.creditCode = v as string)" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="法人">
            <NInput :value="form.legalPerson" @update:value="(v: unknown) => (form.legalPerson = v as string)" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="行业">
            <NInput :value="form.industry" @update:value="(v: unknown) => (form.industry = v as string)" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="规模">
            <NSelect
              :value="form.scale"
              :options="['大型', '中型', '小型', '微型'].map(s => ({ label: s, value: s }))"
              @update:value="(v: unknown) => (form.scale = v as string)"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="省份">
            <NInput :value="form.province" @update:value="(v: unknown) => (form.province = v as string)" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="城市">
            <NInput :value="form.city" @update:value="(v: unknown) => (form.city = v as string)" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="角色">
            <NSelect
              :value="form.roles"
              multiple
              :options="roleOptions"
              @update:value="(v: unknown) => (form.roles = v as RoleType[])"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="状态">
            <NSelect
              :value="form.status"
              :options="statusOptions"
              @update:value="(v: unknown) => (form.status = v as PartnerStatus)"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="负责人">
            <NInput :value="form.ownerName" @update:value="(v: unknown) => (form.ownerName = v as string)" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="年度额(万)">
            <NInputNumber
              :value="form.annualAmount"
              :min="0"
              class="amount-input"
              @update:value="(v: unknown) => (form.annualAmount = v as number)"
            />
          </NFormItem>
        </NGi>
        <NGi :span="3">
          <NFormItem label="标签">
            <NSelect
              :value="form.tagIds"
              multiple
              :options="tagOptions"
              @update:value="(v: unknown) => (form.tagIds = v as string[])"
            />
          </NFormItem>
        </NGi>
      </NGrid>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" @click="submitForm">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
/* 20261115-chenweihua：金额输入框铺满整格，原来写在模板静态 style 上会被 vue/no-static-inline-styles 拦下。 */
.amount-input {
  width: 100%;
}
</style>
