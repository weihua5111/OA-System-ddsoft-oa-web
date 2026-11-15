<script setup lang="ts">
// 20261115-chenweihua：样品验证动作弹窗（送检/重新送检、启动验收、出具结论、取消）。
// 依赖：demo/sample（门禁与口径全在数据层）；被依赖：samples.vue。
// 约束：写操作只调动作函数；校验失败点名原因且弹窗不关，成功才关；结论弹窗按合格/不合格切换必填项。
import { computed, ref } from 'vue';
import {
  type SampleCategory,
  type SampleCheck,
  canSubmitSample,
  cancelSample,
  concludeSample,
  partnerName,
  sampleCategoryLabel,
  startTesting,
  submitSample
} from '../demo/sample';
import { db } from '../demo/store';

defineOptions({ name: 'PvSampleModals' });

const modalStyle = { width: '560px' };

// ---------------------------------------------------------------- 送检 / 重新送检
const submitShow = ref(false);
const submitForm = ref({
  partnerId: null as string | null,
  name: '',
  category: 'material' as SampleCategory,
  spec: '',
  quantity: 1 as number | null,
  processNote: '',
  submittedBy: '',
  prevId: undefined as string | undefined
});
const prevRound = ref(0);
const partnerOptions = computed(() =>
  db.partners.filter(p => canSubmitSample(p.id)).map(p => ({ label: `${p.shortName}（${p.id}）`, value: p.id }))
);
const categoryOptions = Object.entries(sampleCategoryLabel).map(([value, label]) => ({ label, value }));
function openSubmit(prev?: SampleCheck): void {
  submitForm.value = prev
    ? {
        partnerId: prev.partnerId,
        name: prev.name,
        category: prev.category,
        spec: prev.spec,
        quantity: prev.quantity,
        processNote: '',
        submittedBy: prev.submittedBy,
        prevId: prev.id
      }
    : {
        partnerId: null,
        name: '',
        category: 'material',
        spec: '',
        quantity: 1,
        processNote: '',
        submittedBy: '',
        prevId: undefined
      };
  prevRound.value = prev?.round ?? 0;
  submitShow.value = true;
}
function doSubmit(): void {
  const f = submitForm.value;
  const ok = submitSample({
    partnerId: f.partnerId ?? '',
    name: f.name,
    category: f.category,
    spec: f.spec,
    quantity: f.quantity ?? 0,
    processNote: f.processNote,
    submittedBy: f.submittedBy,
    prevId: f.prevId
  });
  if (ok) submitShow.value = false;
}

// ---------------------------------------------------------------- 启动验收
const startTarget = ref<SampleCheck | null>(null);
const startForm = ref({ inspector: '' });
function openStart(s: SampleCheck): void {
  startTarget.value = s;
  startForm.value = { inspector: '' };
}
function doStart(): void {
  if (!startTarget.value) return;
  const ok = startTesting({ id: startTarget.value.id, inspector: startForm.value.inspector });
  if (ok) startTarget.value = null;
}

// ---------------------------------------------------------------- 出具结论
const concludeTarget = ref<SampleCheck | null>(null);
const concludeForm = ref({
  inspector: '',
  pass: true,
  reportUrl: '',
  failReason: '',
  score: null as number | null,
  note: ''
});
function openConclude(s: SampleCheck): void {
  concludeTarget.value = s;
  concludeForm.value = {
    inspector: s.inspector ?? '',
    pass: true,
    reportUrl: '',
    failReason: '',
    score: null,
    note: ''
  };
}
function doConclude(): void {
  if (!concludeTarget.value) return;
  const f = concludeForm.value;
  const ok = concludeSample({
    id: concludeTarget.value.id,
    inspector: f.inspector,
    pass: f.pass,
    reportUrl: f.reportUrl,
    failReason: f.failReason,
    score: f.score,
    note: f.note
  });
  if (ok) concludeTarget.value = null;
}

// ---------------------------------------------------------------- 取消
const cancelTarget = ref<SampleCheck | null>(null);
const cancelForm = ref({ operator: '', reason: '' });
function openCancel(s: SampleCheck): void {
  cancelTarget.value = s;
  cancelForm.value = { operator: '', reason: '' };
}
function doCancel(): void {
  if (!cancelTarget.value) return;
  const ok = cancelSample({
    id: cancelTarget.value.id,
    operator: cancelForm.value.operator,
    reason: cancelForm.value.reason
  });
  if (ok) cancelTarget.value = null;
}

defineExpose({ openSubmit, openStart, openConclude, openCancel });
</script>

<template>
  <div>
    <NModal
      :show="submitShow"
      preset="card"
      :title="prevRound ? `重新送检 · 第 ${prevRound + 1} 轮` : '登记送检'"
      :style="modalStyle"
      @update:show="(v: boolean) => (submitShow = v)"
    >
      <NAlert v-if="prevRound" type="warning" :bordered="false" class="round-alert">
        上一轮（第 {{ prevRound }} 轮）验收不合格，本次为整改后重新送检；请更新工艺说明，轮次与历史结论完整留痕。
      </NAlert>
      <NForm label-placement="left" label-width="96">
        <NFormItem label="送检伙伴">
          <NSelect
            :value="submitForm.partnerId"
            :options="partnerOptions"
            placeholder="仅供应商角色伙伴（黑名单/已退出不可送检）"
            filterable
            :disabled="Boolean(prevRound)"
            @update:value="(v: string | null) => (submitForm.partnerId = v)"
          />
        </NFormItem>
        <NFormItem label="样品名称">
          <NInput
            :value="submitForm.name"
            placeholder="必填：如 精密轴承钢环"
            @update:value="(v: string) => (submitForm.name = v)"
          />
        </NFormItem>
        <NFormItem label="样品类别">
          <NSelect
            :value="submitForm.category"
            :options="categoryOptions"
            @update:value="(v: SampleCategory) => (submitForm.category = v)"
          />
        </NFormItem>
        <NFormItem label="规格型号">
          <NInput
            :value="submitForm.spec"
            placeholder="必填：材质 / 型号 / 关键尺寸"
            @update:value="(v: string) => (submitForm.spec = v)"
          />
        </NFormItem>
        <NFormItem label="送检数量">
          <NInputNumber
            :value="submitForm.quantity"
            :min="1"
            :precision="0"
            @update:value="(v: number | null) => (submitForm.quantity = v)"
          />
        </NFormItem>
        <NFormItem label="工艺说明">
          <NInput
            :value="submitForm.processNote"
            type="textarea"
            :rows="3"
            placeholder="必填：材质 / 工艺路线 / 关键参数（重新送检须说明整改点）"
            @update:value="(v: string) => (submitForm.processNote = v)"
          />
        </NFormItem>
        <NFormItem label="送检人">
          <NInput
            :value="submitForm.submittedBy"
            placeholder="必填（验收人不得与之相同）"
            @update:value="(v: string) => (submitForm.submittedBy = v)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="submitShow = false">取消</NButton>
          <NButton type="primary" @click="doSubmit">登记送检</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal
      :show="Boolean(startTarget)"
      preset="card"
      :title="`启动验收 · ${startTarget?.sampleNo ?? ''}`"
      :style="modalStyle"
      @update:show="(v: boolean) => !v && (startTarget = null)"
    >
      <template v-if="startTarget">
        <NAlert type="info" :bordered="false" class="round-alert">
          {{ partnerName(startTarget.partnerId) }} · {{ startTarget.name }}（{{ startTarget.spec }}）· 第
          {{ startTarget.round }} 轮 · 送检人 {{ startTarget.submittedBy }}
        </NAlert>
        <NForm label-placement="left" label-width="96">
          <NFormItem label="验收人">
            <NInput
              :value="startForm.inspector"
              placeholder="不得与送检人相同（不相容职务分离）"
              @update:value="(v: string) => (startForm.inspector = v)"
            />
          </NFormItem>
        </NForm>
      </template>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="startTarget = null">取消</NButton>
          <NButton type="primary" @click="doStart">启动验收</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal
      :show="Boolean(concludeTarget)"
      preset="card"
      :title="`验收结论 · ${concludeTarget?.sampleNo ?? ''}`"
      :style="modalStyle"
      @update:show="(v: boolean) => !v && (concludeTarget = null)"
    >
      <template v-if="concludeTarget">
        <NAlert type="info" :bordered="false" class="round-alert">
          {{ partnerName(concludeTarget.partnerId) }} · {{ concludeTarget.name }} · 第 {{ concludeTarget.round }} 轮 ·
          工艺：{{ concludeTarget.processNote }}
        </NAlert>
        <NForm label-placement="left" label-width="96">
          <NFormItem label="验收结论">
            <NRadioGroup :value="concludeForm.pass" @update:value="(v: boolean) => (concludeForm.pass = v)">
              <NRadio :value="true">合格</NRadio>
              <NRadio :value="false">不合格</NRadio>
            </NRadioGroup>
          </NFormItem>
          <NFormItem label="验收人">
            <NInput
              :value="concludeForm.inspector"
              placeholder="不得与送检人相同"
              @update:value="(v: string) => (concludeForm.inspector = v)"
            />
          </NFormItem>
          <NFormItem label="报告附件">
            <NInput
              :value="concludeForm.reportUrl"
              placeholder="必填：报告文件名（演示层占位，后端接 OSS）"
              @update:value="(v: string) => (concludeForm.reportUrl = v)"
            />
          </NFormItem>
          <NFormItem v-if="!concludeForm.pass" label="不合格原因">
            <NInput
              :value="concludeForm.failReason"
              type="textarea"
              :rows="2"
              placeholder="必填：实测值 vs 标准 / 失效模式"
              @update:value="(v: string) => (concludeForm.failReason = v)"
            />
          </NFormItem>
          <NFormItem label="验证评分">
            <NInputNumber
              :value="concludeForm.score"
              :min="0"
              :max="100"
              :precision="0"
              placeholder="选填 0–100"
              @update:value="(v: number | null) => (concludeForm.score = v)"
            />
          </NFormItem>
          <NFormItem label="验收意见">
            <NInput
              :value="concludeForm.note"
              type="textarea"
              :rows="2"
              placeholder="选填：整改要求 / 批次建议"
              @update:value="(v: string) => (concludeForm.note = v)"
            />
          </NFormItem>
        </NForm>
      </template>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="concludeTarget = null">取消</NButton>
          <NButton type="primary" @click="doConclude">出具结论</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal
      :show="Boolean(cancelTarget)"
      preset="card"
      :title="`取消送检 · ${cancelTarget?.sampleNo ?? ''}`"
      :style="modalStyle"
      @update:show="(v: boolean) => !v && (cancelTarget = null)"
    >
      <NForm label-placement="left" label-width="96">
        <NFormItem label="操作人">
          <NInput
            :value="cancelForm.operator"
            placeholder="必填"
            @update:value="(v: string) => (cancelForm.operator = v)"
          />
        </NFormItem>
        <NFormItem label="取消原因">
          <NInput
            :value="cancelForm.reason"
            type="textarea"
            :rows="3"
            placeholder="必填，留痕可追溯"
            @update:value="(v: string) => (cancelForm.reason = v)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="cancelTarget = null">返回</NButton>
          <NButton type="warning" @click="doCancel">确认取消</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.round-alert {
  margin-bottom: 12px;
}
</style>
