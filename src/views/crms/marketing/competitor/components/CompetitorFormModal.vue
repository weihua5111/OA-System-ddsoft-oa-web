<script setup lang="ts">
/**
 * 竞争对手新增 / 编辑弹窗
 *
 * 20261026-chenweihua：优势、劣势、策略三段文字是这张表的核心内容，
 * 但不是必填 —— 刚录入一条竞争对手时往往只知道名字和行业，
 * 逼着人当场编一段策略只会得到一堆占位文字。
 */
import { computed, reactive, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { CrmCompetitor, CrmCompetitorCmd } from '@/types/api/crms';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';

interface Props {
  /** 编辑时的原始记录；为 null 表示新增 */
  competitor: CrmCompetitor | null;
  /** 人员下拉选项 */
  userOptions: CrmPickerOption[];
  /** 提交中 */
  submitting: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  submit: [payload: CrmCompetitorCmd];
}>();

const show = defineModel<boolean>('show', { required: true });

const message = useMessage();

const form = reactive({
  competitorName: '',
  website: '',
  industry: '',
  scale: '',
  province: '',
  city: '',
  companyIntro: '',
  advantage: '',
  disadvantage: '',
  strategy: '',
  ownerId: null as string | null,
  remark: ''
});

const isEdit = computed(() => props.competitor !== null);

/** 竞争对手档案字段 */
function fillCompetitorProfile(source: CrmCompetitor | null): void {
  form.competitorName = source?.competitorName ?? '';
  form.website = source?.website ?? '';
  form.industry = source?.industry ?? '';
  form.scale = source?.scale ?? '';
  form.province = source?.province ?? '';
  form.city = source?.city ?? '';
}

/** 竞争分析字段 */
function fillCompetitorAnalysis(source: CrmCompetitor | null): void {
  form.companyIntro = source?.companyIntro ?? '';
  form.advantage = source?.advantage ?? '';
  form.disadvantage = source?.disadvantage ?? '';
  form.strategy = source?.strategy ?? '';
  form.ownerId = source?.ownerId ?? null;
  form.remark = source?.remark ?? '';
}

/** 打开时按原始记录回填；新增时用空表单 */
watch(
  () => [show.value, props.competitor] as const,
  () => {
    if (!show.value) return;
    fillCompetitorProfile(props.competitor);
    fillCompetitorAnalysis(props.competitor);
  },
  { immediate: true }
);

function handleSubmit(): void {
  const competitorName = form.competitorName.trim();
  if (!competitorName) {
    message.warning('请填写竞争对手名称');
    return;
  }
  const owner = props.userOptions.find(item => item.value === form.ownerId);
  const payload: CrmCompetitorCmd = {
    competitorName,
    website: form.website.trim() || undefined,
    industry: form.industry.trim() || undefined,
    scale: form.scale.trim() || undefined,
    province: form.province.trim() || undefined,
    city: form.city.trim() || undefined,
    companyIntro: form.companyIntro.trim() || undefined,
    advantage: form.advantage.trim() || undefined,
    disadvantage: form.disadvantage.trim() || undefined,
    strategy: form.strategy.trim() || undefined,
    ownerId: form.ownerId ?? undefined,
    ownerName: owner?.name ?? owner?.label,
    deptId: owner?.deptId ?? undefined,
    remark: form.remark.trim() || undefined
  };
  if (props.competitor) payload.id = props.competitor.id;
  emit('submit', payload);
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="{ width: '1120px', maxHeight: '85vh' }"
    class="competitor-form"
    :title="isEdit ? '编辑竞争对手' : '新增竞争对手'"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <NForm class="crm-form-grid" label-placement="left" label-width="88" size="small">
      <NFormItem label="名称" required>
        <NInput
          :value="form.competitorName"
          placeholder="竞争对手全称"
          @update:value="v => (form.competitorName = v)"
        />
      </NFormItem>
      <NFormItem label="官网">
        <NInput :value="form.website" placeholder="https://" @update:value="v => (form.website = v)" />
      </NFormItem>
      <NFormItem label="行业">
        <NInput :value="form.industry" placeholder="如：智能制造" @update:value="v => (form.industry = v)" />
      </NFormItem>
      <NFormItem label="规模">
        <NInput :value="form.scale" placeholder="如：500 人以上" @update:value="v => (form.scale = v)" />
      </NFormItem>
      <NFormItem label="省份">
        <NInput :value="form.province" placeholder="如：广东省" @update:value="v => (form.province = v)" />
      </NFormItem>
      <NFormItem label="城市">
        <NInput :value="form.city" placeholder="如：深圳市" @update:value="v => (form.city = v)" />
      </NFormItem>
      <NFormItem label="公司介绍">
        <NInput
          :value="form.companyIntro"
          type="textarea"
          :rows="3"
          placeholder="主营业务与定位"
          @update:value="v => (form.companyIntro = v)"
        />
      </NFormItem>
      <NFormItem label="核心优势">
        <NInput
          :value="form.advantage"
          type="textarea"
          :rows="3"
          placeholder="对手比我们强的地方"
          @update:value="v => (form.advantage = v)"
        />
      </NFormItem>
      <NFormItem label="劣势短板">
        <NInput
          :value="form.disadvantage"
          type="textarea"
          :rows="3"
          placeholder="对手的短板"
          @update:value="v => (form.disadvantage = v)"
        />
      </NFormItem>
      <NFormItem label="应对策略">
        <NInput
          :value="form.strategy"
          type="textarea"
          :rows="3"
          placeholder="我方的应对动作"
          @update:value="v => (form.strategy = v)"
        />
      </NFormItem>
      <NFormItem label="负责人">
        <NSelect
          :value="form.ownerId"
          :options="userOptions"
          filterable
          clearable
          placeholder="选择负责人"
          class="competitor-form__field"
          @update:value="v => (form.ownerId = v)"
        />
      </NFormItem>
      <NFormItem label="备注">
        <NInput
          :value="form.remark"
          type="textarea"
          :rows="2"
          placeholder="选填"
          @update:value="v => (form.remark = v)"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="show = false">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.competitor-form {
  width: 1120px;
}

.competitor-form__field {
  width: 100%;
}
</style>
