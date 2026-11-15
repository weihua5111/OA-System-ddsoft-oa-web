<script setup lang="ts">
/**
 * 指标在线动态监测 — 新建工单（FR-TICKET-01）
 * 依赖：../../data/service、../../constants
 * 被依赖：ticket/TicketList.vue
 * 说明：标题默认由「指标名＋处置类型」拼出，用户可改；改指标/类型会重新拼，
 *       与原型 syncTitle 行为一致。
 */
import { computed, reactive, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { FormInst, FormRules } from 'naive-ui';
import type { IndicatorRow, LampKey, Org } from '@/types/api/indicator';
import { DS } from '../../data/service';
import { TICKET_TYPES } from '../../constants';

const props = defineProps<{ show: boolean; indicators: IndicatorRow[]; units: Org[] }>();

const emit = defineEmits<{ 'update:show': [value: boolean]; saved: [] }>();

const message = useMessage();
const formRef = ref<FormInst | null>(null);
const saving = ref(false);
const modalStyle = { width: '620px', maxHeight: '85vh' };

const form = reactive({
  type: TICKET_TYPES[0],
  indicatorId: '',
  unitId: '',
  level: 'warn' as LampKey,
  title: ''
});

const typeOptions = TICKET_TYPES.map(t => ({ label: t, value: t }));
const indicatorOptions = computed(() => props.indicators.map(i => ({ label: i.name, value: i.id })));
const unitOptions = computed(() => props.units.map(u => ({ label: u.name, value: u.id })));
const levelOptions = [
  { label: '预警（红）', value: 'warn' },
  { label: '关注（黄）', value: 'watch' }
];

const rules: FormRules = {
  type: { required: true, message: '请选择工单类型', trigger: ['change', 'blur'] },
  indicatorId: { required: true, message: '请选择关联指标', trigger: ['change', 'blur'] },
  unitId: { required: true, message: '请选择责任单位', trigger: ['change', 'blur'] },
  title: { required: true, message: '请填写工单标题', trigger: ['input', 'blur'] }
};

function syncTitle() {
  const ind = props.indicators.find(i => i.id === form.indicatorId);
  form.title = `${ind?.name ?? ''}${form.type.includes('质量') ? '数据质量处置' : '预警处置'}`;
}

watch(
  () => props.show,
  open => {
    if (!open) return;
    form.type = TICKET_TYPES[0];
    form.indicatorId = props.indicators[0]?.id ?? '';
    form.unitId = props.units[0]?.id ?? '';
    form.level = 'warn';
    syncTitle();
  }
);

function setIndicator(value: string) {
  form.indicatorId = value;
  syncTitle();
}

function setType(value: string) {
  form.type = value;
  syncTitle();
}

function close() {
  emit('update:show', false);
}

function submit() {
  formRef.value?.validate(async errors => {
    if (errors) return;
    const ind = props.indicators.find(i => i.id === form.indicatorId);
    const unit = props.units.find(u => u.id === form.unitId);
    saving.value = true;
    try {
      const r = await DS.mutate('ticketCreate', {
        data: {
          type: form.type,
          indicatorId: form.indicatorId,
          indicatorName: ind?.name ?? form.indicatorId,
          unitId: form.unitId,
          unitName: unit?.name ?? form.unitId,
          title: form.title.trim(),
          initiator: '张明',
          level: form.level
        }
      });
      message.success(`工单 ${r.id} 已发起，等待主管审批`);
      emit('saved');
      close();
    } catch (err) {
      message.error(err instanceof Error ? err.message : '工单发起失败');
    } finally {
      saving.value = false;
    }
  });
}
</script>

<template>
  <NModal :show="show" preset="card" title="新建工单" :style="modalStyle" @update:show="emit('update:show', $event)">
    <NForm ref="formRef" :model="form" :rules="rules" label-placement="top" size="small">
      <NGrid :cols="2" :x-gap="12">
        <NFormItemGi label="工单类型" path="type">
          <NSelect :value="form.type" :options="typeOptions" @update:value="setType" />
        </NFormItemGi>
        <NFormItemGi label="关联指标" path="indicatorId">
          <NSelect :value="form.indicatorId" :options="indicatorOptions" filterable @update:value="setIndicator" />
        </NFormItemGi>
        <NFormItemGi label="责任单位" path="unitId">
          <NSelect :value="form.unitId" :options="unitOptions" @update:value="v => (form.unitId = v)" />
        </NFormItemGi>
        <NFormItemGi label="预警级别" path="level">
          <NSelect :value="form.level" :options="levelOptions" @update:value="v => (form.level = v)" />
        </NFormItemGi>
        <NFormItemGi label="工单标题" path="title" :span="2">
          <NInput :value="form.title" placeholder="默认：指标名＋处置" @update:value="v => (form.title = v)" />
        </NFormItemGi>
      </NGrid>
    </NForm>

    <template #footer>
      <div class="im-tcreate__footer">
        <NButton @click="close">取消</NButton>
        <NButton type="primary" :loading="saving" @click="submit">发起工单</NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.im-tcreate__footer {
  display: flex;
  flex-direction: row;
  justify-content: flex-end;
  gap: 8px;
}
</style>
