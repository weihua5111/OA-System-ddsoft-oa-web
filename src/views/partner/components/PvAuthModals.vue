<script setup lang="ts">
// 20261114-chenweihua：授权四类弹窗（新建授权 / 申请续期 / 暂停 / 终止），页面通过 expose 打开。
// 依赖：demo/authorization（动作函数与字典）、demo/store（db 伙伴主档）。被依赖：authorization.vue。
// 约束：校验全部在数据层动作里，弹窗只在成功时关闭；暂停/终止原因必填；续期审批通过才回写有效期。
import { computed, reactive, ref } from 'vue';
import {
  type AuthGrade,
  type Authorization,
  PRODUCT_LINES,
  REGIONS,
  applyRenewal,
  authGradeLabel,
  createAuthorization,
  partnerName,
  suspendAuthorization,
  terminateAuthorization
} from '../demo/authorization';
import { db } from '../demo/store';
// 20261226-chenweihua：弹窗内规则说明收成弹窗标题旁问号悬停提示
import PvHelpTip from './PvHelpTip.vue';

type Mode = 'create' | 'renew' | 'suspend' | 'terminate';

const show = ref(false);
const mode = ref<Mode>('create');
const form = reactive<Record<string, string | number>>({});
const regions = ref<string[]>([]);
const lines = ref<string[]>([]);
const target = ref<Authorization | null>(null);

const titles: Record<Mode, string> = {
  create: '新建授权',
  renew: '申请续期',
  suspend: '暂停授权',
  terminate: '终止授权'
};

// 20261114-chenweihua：只列合格伙伴——主档状态不允许的伙伴在数据层也会拦，这里先收敛选项避免无效提交
const partnerOptions = computed(() =>
  db.partners.filter(p => p.status === 'qualified').map(p => ({ label: p.shortName, value: p.id }))
);
const gradeOptions = Object.entries(authGradeLabel).map(([value, label]) => ({ label, value }));
const regionOptions = REGIONS.map(r => ({ label: r, value: r }));
const lineOptions = PRODUCT_LINES.map(l => ({ label: l, value: l }));

const targetLine = computed(() =>
  target.value ? `${target.value.authNo} · ${partnerName(target.value.partnerId)}` : ''
);

function resetForm(): void {
  Object.keys(form).forEach(k => Reflect.deleteProperty(form, k));
  regions.value = [];
  lines.value = [];
  target.value = null;
}

function openCreate(): void {
  mode.value = 'create';
  resetForm();
  Object.assign(form, { partnerId: '', grade: 'dealer', validFrom: '', validTo: '', creditLimit: 100 });
  show.value = true;
}

function openRenew(a: Authorization): void {
  mode.value = 'renew';
  resetForm();
  target.value = a;
  Object.assign(form, { newValidTo: '', reason: '' });
  show.value = true;
}

function openSuspend(a: Authorization): void {
  mode.value = 'suspend';
  resetForm();
  target.value = a;
  form.reason = '';
  show.value = true;
}

function openTerminate(a: Authorization): void {
  mode.value = 'terminate';
  resetForm();
  target.value = a;
  form.reason = '';
  show.value = true;
}

// 20261114-chenweihua：四类提交各拆一个函数，合在一个 submit 里分支复杂度超 lint 上限
async function submitCreate(): Promise<boolean> {
  return createAuthorization({
    partnerId: String(form.partnerId ?? ''),
    grade: String(form.grade ?? 'dealer') as AuthGrade,
    regions: regions.value,
    lines: lines.value,
    validFrom: String(form.validFrom ?? ''),
    validTo: String(form.validTo ?? ''),
    creditLimit: Number(form.creditLimit ?? 0)
  });
}

async function submitRenew(): Promise<boolean> {
  if (!target.value) return false;
  return applyRenewal(target.value.id, {
    newValidTo: String(form.newValidTo ?? ''),
    reason: String(form.reason ?? '')
  });
}

async function submitSuspend(): Promise<boolean> {
  if (!target.value) return false;
  return suspendAuthorization(target.value.id, String(form.reason ?? ''));
}

async function submitTerminate(): Promise<boolean> {
  if (!target.value) return false;
  return terminateAuthorization(target.value.id, String(form.reason ?? ''));
}

async function submit(): Promise<void> {
  const handlers: Record<Mode, () => Promise<boolean>> = {
    create: submitCreate,
    renew: submitRenew,
    suspend: submitSuspend,
    terminate: submitTerminate
  };
  if (await handlers[mode.value]()) show.value = false;
}

function onDate(key: string, v: number | string | null): void {
  form[key] = v === null ? '' : String(v);
}

const modalStyle = { width: '620px' };

defineExpose({ openCreate, openRenew, openSuspend, openTerminate });
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :title="titles[mode]"
    :style="modalStyle"
    :mask-closable="false"
    @update:show="(v: boolean) => (show = v)"
  >
    <!-- 20261226-chenweihua：规则说明由弹窗底部整块文字收成弹窗标题旁问号悬停提示，不再占版面 -->
    <template #header-extra>
      <PvHelpTip v-if="mode === 'create'">
        与生效授权的区域/产品线重叠会被拦截；额度必须大于 0，失效日必须晚于生效日。
      </PvHelpTip>
      <PvHelpTip v-else-if="mode === 'renew' && target">
        提交后进入待审批，审批通过才会延长有效期；暂停/终止中的授权不能申请续期。
      </PvHelpTip>
      <PvHelpTip v-else-if="mode === 'suspend' && target">
        暂停期间下单将被拦截；解除暂停时若授权已过期，会转入「已过期」并要求走续期。
      </PvHelpTip>
      <PvHelpTip v-else-if="mode === 'terminate' && target">
        终止后合作结束、不可续期；历史订单保留留痕，未结清额度仍占用直至结清。
      </PvHelpTip>
    </template>
    <NForm label-placement="left" label-width="92" size="small">
      <template v-if="mode === 'create'">
        <NFormItem label="伙伴">
          <NSelect
            :value="String(form.partnerId ?? '') || null"
            :options="partnerOptions"
            filterable
            placeholder="仅合格状态的伙伴可授权"
            @update:value="(v: string | null) => (form.partnerId = v ?? '')"
          />
        </NFormItem>
        <NFormItem label="授权等级">
          <NSelect
            :value="String(form.grade ?? 'dealer')"
            :options="gradeOptions"
            @update:value="(v: string) => (form.grade = v)"
          />
        </NFormItem>
        <NFormItem label="授权区域">
          <NSelect
            :value="regions"
            multiple
            :options="regionOptions"
            placeholder="可多选"
            @update:value="(v: unknown) => (regions = v as string[])"
          />
        </NFormItem>
        <NFormItem label="产品线">
          <NSelect
            :value="lines"
            multiple
            :options="lineOptions"
            placeholder="可多选，与价盘品类同词汇"
            @update:value="(v: unknown) => (lines = v as string[])"
          />
        </NFormItem>
        <NFormItem label="生效日">
          <NDatePicker
            class="pv-num"
            type="date"
            value-format="yyyy-MM-dd"
            :formatted-value="String(form.validFrom ?? '') || null"
            @update:formatted-value="(v: number | string | null) => onDate('validFrom', v)"
          />
        </NFormItem>
        <NFormItem label="失效日">
          <NDatePicker
            class="pv-num"
            type="date"
            value-format="yyyy-MM-dd"
            :formatted-value="String(form.validTo ?? '') || null"
            @update:formatted-value="(v: number | string | null) => onDate('validTo', v)"
          />
        </NFormItem>
        <NFormItem label="额度(万元)">
          <NInputNumber
            :value="Number(form.creditLimit ?? 0)"
            :min="0"
            class="pv-num"
            @update:value="(v: number | null) => (form.creditLimit = v ?? 0)"
          />
        </NFormItem>
      </template>

      <template v-else-if="mode === 'renew' && target">
        <NFormItem label="授权">
          <span class="pv-static">{{ targetLine }}</span>
        </NFormItem>
        <NFormItem label="当前失效日">
          <span class="pv-static">{{ target.validTo }}</span>
        </NFormItem>
        <NFormItem label="新失效日">
          <NDatePicker
            class="pv-num"
            type="date"
            value-format="yyyy-MM-dd"
            :formatted-value="String(form.newValidTo ?? '') || null"
            @update:formatted-value="(v: number | string | null) => onDate('newValidTo', v)"
          />
        </NFormItem>
        <NFormItem label="续期原因">
          <NInput
            :value="String(form.reason ?? '')"
            type="textarea"
            :rows="2"
            placeholder="审批依据，必填"
            @update:value="(v: string) => (form.reason = v)"
          />
        </NFormItem>
      </template>

      <template v-else-if="mode === 'suspend' && target">
        <NFormItem label="授权">
          <span class="pv-static">{{ targetLine }}</span>
        </NFormItem>
        <NFormItem label="暂停原因">
          <NInput
            :value="String(form.reason ?? '')"
            type="textarea"
            :rows="2"
            placeholder="如回款逾期、重大投诉，必填"
            @update:value="(v: string) => (form.reason = v)"
          />
        </NFormItem>
      </template>

      <template v-else-if="mode === 'terminate' && target">
        <NFormItem label="授权">
          <span class="pv-static">{{ targetLine }}</span>
        </NFormItem>
        <NFormItem label="终止原因">
          <NInput
            :value="String(form.reason ?? '')"
            type="textarea"
            :rows="2"
            placeholder="退出必须留痕，必填"
            @update:value="(v: string) => (form.reason = v)"
          />
        </NFormItem>
      </template>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="show = false">取消</NButton>
        <NButton type="primary" @click="submit">确定</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.pv-num {
  width: 100%;
}
.pv-static {
  font-size: 13px;
  color: var(--pv-text);
}
</style>
