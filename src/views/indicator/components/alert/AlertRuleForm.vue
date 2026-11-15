<script setup lang="ts">
/**
 * 指标在线动态监测 — 预警规则新增/编辑表单（FR-ALERT-02~04）
 * 依赖：../../data/service、../../utils
 * 被依赖：alert/AlertRules.vue
 * 约束：唯一性（指标＋口径＋场景＋层级＋生效时间＋周期）由数据层校验，
 *       此处只做必填与取值范围校验，冲突原文透出，不在前端复制一份判重逻辑。
 */
import { computed, reactive, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { FormInst, FormRules } from 'naive-ui';
import type { AlertRule, IndicatorRow, RuleTemplate } from '@/types/api/indicator';
import { DS } from '../../data/service';
import { fmtDate, parseDate } from '../../utils';

const props = defineProps<{
  show: boolean;
  rule: AlertRule | null;
  indicators: IndicatorRow[];
  templates: RuleTemplate[];
}>();

const emit = defineEmits<{ 'update:show': [value: boolean]; saved: [] }>();

const message = useMessage();
const formRef = ref<FormInst | null>(null);
const saving = ref(false);
const modalStyle = { width: '700px', maxHeight: '85vh' };

const SCENES = ['经营业绩考核', '计划预算监控', '运营监控'];
const LEVELS = ['网/省/地', '网/省', '网/省/地/县', '网'];
const CYCLES = ['月', '季', '年', '日'];

const DEFAULT_FORM = {
  indicatorId: '',
  caliber: '默认口径',
  scene: SCENES[0],
  level: LEVELS[0],
  effective: '2026-01-01',
  cycle: '月',
  templateId: 1,
  monitorItem: '累计值',
  levels: 4,
  good: 1.5,
  normal: 0.5,
  watch: -0.5,
  warn: -1.5
};

const form = reactive({ ...DEFAULT_FORM });

const indicatorOptions = computed(() => props.indicators.map(i => ({ label: `${i.name}（${i.code}）`, value: i.id })));

const caliberOptions = computed(() => {
  const ind = props.indicators.find(i => i.id === form.indicatorId);
  return (ind?.calibers.length ? ind.calibers.map(c => c.name) : ['默认口径']).map(n => ({ label: n, value: n }));
});

const templateOptions = computed(() => props.templates.map(t => ({ label: `[${t.type}] ${t.name}`, value: t.id })));

const sceneOptions = SCENES.map(s => ({ label: s, value: s }));
const levelOptions = LEVELS.map(s => ({ label: s, value: s }));
const cycleOptions = CYCLES.map(s => ({ label: s, value: s }));
const itemOptions = ['累计值', '当期值'].map(s => ({ label: s, value: s }));

const effectiveTs = computed(() => parseDate(form.effective));

const rules: FormRules = {
  indicatorId: { required: true, message: '请选择监测指标', trigger: ['change', 'blur'] },
  caliber: { required: true, message: '请选择统计口径', trigger: ['change', 'blur'] },
  effective: { required: true, message: '请选择生效时间', trigger: ['change', 'blur'] },
  levels: { required: true, type: 'number', min: 2, max: 4, message: '预警等级须为 2~4 个', trigger: ['input', 'blur'] }
};

function seedForm(r: AlertRule | null) {
  Object.assign(form, DEFAULT_FORM, { indicatorId: props.indicators[0]?.id ?? '' });
  if (!r) return;
  const t = r.thresholds;
  Object.assign(form, {
    indicatorId: r.indicatorId,
    caliber: r.caliber,
    scene: r.scene,
    level: r.level,
    effective: r.effective,
    cycle: r.cycle,
    templateId: r.templateId,
    monitorItem: r.monitorItem,
    levels: r.levels,
    good: t.good,
    normal: t.normal,
    watch: t.watch,
    warn: t.warn
  });
}

watch(
  () => props.show,
  open => {
    if (open) seedForm(props.rule);
  }
);

function setIndicator(value: string) {
  form.indicatorId = value;
  if (!caliberOptions.value.some(o => o.value === form.caliber)) {
    form.caliber = caliberOptions.value[0]?.value ?? '默认口径';
  }
}

function setEffective(ts: number | null) {
  form.effective = ts === null ? '' : fmtDate(ts);
}

function close() {
  emit('update:show', false);
}

function submit() {
  formRef.value?.validate(async errors => {
    if (errors) return;
    saving.value = true;
    try {
      const payload: AlertRule = {
        id: props.rule?.id ?? '',
        indicatorId: form.indicatorId,
        indicatorName: props.rule?.indicatorName ?? '',
        caliber: form.caliber,
        scene: form.scene,
        level: form.level,
        cycle: form.cycle,
        effective: form.effective,
        valid: props.rule?.valid ?? '长期有效',
        templateId: form.templateId,
        templateName: props.rule?.templateName ?? '',
        enabled: props.rule?.enabled ?? true,
        monitorItem: form.monitorItem,
        levels: form.levels,
        thresholds: { good: form.good, normal: form.normal, watch: form.watch, warn: form.warn }
      };
      await DS.mutate('alertRuleSave', { rule: payload });
      message.success(props.rule ? '规则已更新' : '规则创建成功');
      emit('saved');
      close();
    } catch (err) {
      message.error(err instanceof Error ? err.message : '保存失败', { duration: 6000 });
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
    :title="rule ? `编辑预警规则 · ${rule.id}` : '新增预警规则'"
    :style="modalStyle"
    @update:show="emit('update:show', $event)"
  >
    <NForm ref="formRef" :model="form" :rules="rules" label-placement="top" size="small">
      <NGrid :cols="2" :x-gap="12">
        <NFormItemGi label="监测指标" path="indicatorId">
          <NSelect :value="form.indicatorId" :options="indicatorOptions" filterable @update:value="setIndicator" />
        </NFormItemGi>
        <NFormItemGi label="统计口径" path="caliber">
          <NSelect :value="form.caliber" :options="caliberOptions" @update:value="v => (form.caliber = v)" />
        </NFormItemGi>
        <NFormItemGi label="适用场景" path="scene">
          <NSelect :value="form.scene" :options="sceneOptions" @update:value="v => (form.scene = v)" />
        </NFormItemGi>
        <NFormItemGi label="监测层级" path="level">
          <NSelect :value="form.level" :options="levelOptions" @update:value="v => (form.level = v)" />
        </NFormItemGi>
        <NFormItemGi label="生效时间" path="effective">
          <NDatePicker :value="effectiveTs" type="date" class="im-rform__full" @update:value="setEffective" />
        </NFormItemGi>
        <NFormItemGi label="监测周期" path="cycle">
          <NSelect :value="form.cycle" :options="cycleOptions" @update:value="v => (form.cycle = v)" />
        </NFormItemGi>
        <NFormItemGi label="规则模板（14 类）" path="templateId" :span="2">
          <NSelect :value="form.templateId" :options="templateOptions" @update:value="v => (form.templateId = v)" />
        </NFormItemGi>
        <NFormItemGi label="监测项" path="monitorItem">
          <NSelect :value="form.monitorItem" :options="itemOptions" @update:value="v => (form.monitorItem = v)" />
        </NFormItemGi>
        <NFormItemGi label="预警等级数（2~4）" path="levels">
          <NInputNumber
            :value="form.levels"
            :min="2"
            :max="4"
            class="im-rform__full"
            @update:value="v => (form.levels = v ?? 4)"
          />
        </NFormItemGi>
      </NGrid>

      <NDivider title-placement="left">阈值设置（偏差 %，按等级）</NDivider>
      <NGrid :cols="4" :x-gap="12">
        <NFormItemGi label="完成较好 ≥">
          <NInputNumber :value="form.good" class="im-rform__full" @update:value="v => (form.good = v ?? 0)" />
        </NFormItemGi>
        <NFormItemGi label="正常 ≥">
          <NInputNumber :value="form.normal" class="im-rform__full" @update:value="v => (form.normal = v ?? 0)" />
        </NFormItemGi>
        <NFormItemGi label="关注 ≥">
          <NInputNumber :value="form.watch" class="im-rform__full" @update:value="v => (form.watch = v ?? 0)" />
        </NFormItemGi>
        <NFormItemGi label="预警 <">
          <NInputNumber :value="form.warn" class="im-rform__full" @update:value="v => (form.warn = v ?? 0)" />
        </NFormItemGi>
      </NGrid>
      <p class="im-rform__note">
        负向指标自动按方向取反；唯一性约束：指标＋口径＋适用场景＋监测层级＋生效时间＋监测周期。
      </p>
    </NForm>

    <template #footer>
      <div class="im-rform__footer">
        <NButton @click="close">取消</NButton>
        <NButton type="primary" :loading="saving" @click="submit">保存规则</NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.im-rform__full {
  width: 100%;
}

.im-rform__note {
  margin: 0;
  font-size: 11px;
  line-height: 1.6;
  color: rgb(var(--base-text-color) / 0.55);
}

.im-rform__footer {
  display: flex;
  flex-direction: row;
  justify-content: flex-end;
  gap: 8px;
}
</style>
