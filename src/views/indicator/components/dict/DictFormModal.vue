<script setup lang="ts">
/**
 * 指标在线动态监测 — 指标字典新增/编辑表单（FR-CRUD-01~03）
 * 依赖：../../data/service、../../constants
 * 被依赖：dict.vue
 */
import { reactive, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { FormInst, FormRules } from 'naive-ui';
import type { IndicatorDraft, IndicatorKind, IndicatorRow } from '@/types/api/indicator';
import { DOMAINS } from '../../constants';
import { DS } from '../../data/service';

const props = defineProps<{ show: boolean; row: IndicatorRow | null }>();

const emit = defineEmits<{ 'update:show': [value: boolean]; saved: [] }>();

const message = useMessage();
const formRef = ref<FormInst | null>(null);
const saving = ref(false);
const modalStyle = { width: '720px', maxHeight: '85vh' };

const DEFAULT_FORM = {
  name: '',
  code: '',
  domain: DOMAINS[0],
  unit: '亿元',
  kind: 'amount' as IndicatorKind,
  dir: 1,
  dept: '',
  cycle: '月',
  source: '接口直采',
  target: 100 as number | null,
  base: 10 as number | null,
  levels: '网/省/地',
  firstOut: '每月 5 日前',
  precision: 2,
  definition: '',
  formula: ''
};

const form = reactive({ ...DEFAULT_FORM });

const domainOptions = DOMAINS.map(d => ({ label: d, value: d }));
const kindOptions = [
  { label: '量指标', value: 'amount' },
  { label: '率指标', value: 'rate' }
];
const dirOptions = [
  { label: '正向（越大越好）', value: 1 },
  { label: '负向（越小越好）', value: -1 }
];
const cycleOptions = ['月', '季', '年', '日'].map(c => ({ label: c, value: c }));
const sourceOptions = ['接口直采', '动态获取', '人工填报', '数据采集'].map(s => ({ label: s, value: s }));
const precisionOptions = [0, 1, 2].map(p => ({ label: `${p} 位`, value: p }));

const rules: FormRules = {
  name: { required: true, message: '请填写指标名称', trigger: ['input', 'blur'] },
  code: { required: true, message: '请填写指标编码', trigger: ['input', 'blur'] },
  domain: { required: true, message: '请选择指标域', trigger: ['change', 'blur'] },
  unit: { required: true, message: '请填写计量单位', trigger: ['input', 'blur'] },
  dept: { required: true, message: '请填写管理部门', trigger: ['input', 'blur'] },
  target: {
    required: true,
    type: 'number',
    min: 0.0001,
    message: '年度目标值须为大于 0 的数字',
    trigger: ['input', 'blur']
  },
  base: { required: true, type: 'number', message: '基期值须为数字', trigger: ['input', 'blur'] }
};

function seedForm(r: IndicatorRow | null) {
  Object.assign(form, DEFAULT_FORM);
  if (!r) return;
  Object.assign(form, {
    name: r.name,
    code: r.code,
    domain: r.domain,
    unit: r.unit,
    kind: r.kind,
    dir: r.dir,
    dept: r.dept,
    cycle: r.cycle,
    source: r.source,
    target: r.target,
    base: r.base,
    levels: r.levels,
    firstOut: r.firstOut,
    precision: r.precision,
    definition: r.definition,
    formula: r.formula
  });
}

watch(
  () => props.show,
  open => {
    if (open) seedForm(props.row);
  }
);

function close() {
  emit('update:show', false);
}

function submit() {
  formRef.value?.validate(async errors => {
    if (errors) return;
    saving.value = true;
    try {
      if (props.row) {
        await DS.mutate('indicatorUpdate', {
          id: props.row.id,
          data: { ...form, target: form.target ?? 0, base: form.base ?? 10 }
        });
        message.success('指标已更新');
      } else {
        const draft: IndicatorDraft = { ...form, target: form.target ?? 0, base: form.base ?? 10 };
        await DS.mutate('indicatorCreate', { data: draft });
        message.success('指标创建成功，已生成演示序列');
      }
      emit('saved');
      close();
    } catch (err) {
      message.error(err instanceof Error ? err.message : '保存失败');
    } finally {
      saving.value = false;
    }
  });
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :title="row ? `编辑指标 · ${row.name}` : '新增指标'"
    :style="modalStyle"
    @update:show="emit('update:show', $event)"
  >
    <NForm ref="formRef" :model="form" :rules="rules" label-placement="top" size="small">
      <NGrid :cols="2" :x-gap="12">
        <NFormItemGi label="指标名称" path="name">
          <NInput :value="form.name" placeholder="如：营业收入" @update:value="v => (form.name = v)" />
        </NFormItemGi>
        <NFormItemGi label="指标编码" path="code">
          <NInput :value="form.code" placeholder="如：YW-001（唯一）" @update:value="v => (form.code = v)" />
        </NFormItemGi>
        <NFormItemGi label="指标域" path="domain">
          <NSelect :value="form.domain" :options="domainOptions" @update:value="v => (form.domain = v)" />
        </NFormItemGi>
        <NFormItemGi label="计量单位" path="unit">
          <NInput :value="form.unit" @update:value="v => (form.unit = v)" />
        </NFormItemGi>
        <NFormItemGi label="指标类型" path="kind">
          <NSelect :value="form.kind" :options="kindOptions" @update:value="v => (form.kind = v)" />
        </NFormItemGi>
        <NFormItemGi label="指标方向" path="dir">
          <NSelect :value="form.dir" :options="dirOptions" @update:value="v => (form.dir = v)" />
        </NFormItemGi>
        <NFormItemGi label="管理部门" path="dept">
          <NInput :value="form.dept" placeholder="如：财务部" @update:value="v => (form.dept = v)" />
        </NFormItemGi>
        <NFormItemGi label="监测周期" path="cycle">
          <NSelect :value="form.cycle" :options="cycleOptions" @update:value="v => (form.cycle = v)" />
        </NFormItemGi>
        <NFormItemGi label="数据来源" path="source">
          <NSelect :value="form.source" :options="sourceOptions" @update:value="v => (form.source = v)" />
        </NFormItemGi>
        <NFormItemGi label="年度目标值" path="target">
          <NInputNumber :value="form.target" class="im-dform__num" @update:value="v => (form.target = v)" />
        </NFormItemGi>
        <NFormItemGi label="基准值（演示序列）" path="base">
          <NInputNumber :value="form.base" class="im-dform__num" @update:value="v => (form.base = v)" />
        </NFormItemGi>
        <NFormItemGi label="小数精度" path="precision">
          <NSelect :value="form.precision" :options="precisionOptions" @update:value="v => (form.precision = v)" />
        </NFormItemGi>
        <NFormItemGi label="监测层级" path="levels">
          <NInput :value="form.levels" @update:value="v => (form.levels = v)" />
        </NFormItemGi>
        <NFormItemGi label="首次出数时间" path="firstOut">
          <NInput :value="form.firstOut" @update:value="v => (form.firstOut = v)" />
        </NFormItemGi>
        <NFormItemGi label="指标定义" path="definition" :span="2">
          <NInput :value="form.definition" type="textarea" :rows="2" @update:value="v => (form.definition = v)" />
        </NFormItemGi>
        <NFormItemGi label="计算公式" path="formula" :span="2">
          <NInput :value="form.formula" type="textarea" :rows="2" @update:value="v => (form.formula = v)" />
        </NFormItemGi>
      </NGrid>
    </NForm>

    <template #footer>
      <div class="im-dform__footer">
        <NButton @click="close">取消</NButton>
        <NButton type="primary" :loading="saving" @click="submit">
          {{ row ? '保存修改' : '创建指标' }}
        </NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.im-dform__num {
  width: 100%;
}

.im-dform__footer {
  display: flex;
  flex-direction: row;
  justify-content: flex-end;
  gap: 8px;
}
</style>
