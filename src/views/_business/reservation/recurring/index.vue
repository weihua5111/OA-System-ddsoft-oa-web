<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 周期预约提交页 /reservation/recurring：选周期规则 → 预览将生成的日期 → 确认。
 * 后端负责展开（daily/weekly/spec_week + repeat_count + week_days），前端只做规则选择与预览提交。
 *
 * 20261228-chenweihua 重做：服务锁定/选择、周期模式卡片、星期多选 chips、开始/结束日期
 * （结束日期仅折算期数，不新增后端未知字段）、实时期数预览、结果卡与规则说明。
 */
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton } from 'naive-ui';
import { fetchServiceCatalog, submitRecurringOrder } from '@/service/api/reservation';
import { addDays, localDateStr, usePortalText } from '@/hooks/reservation';
import RsvPageHead from '../components/RsvPageHead.vue';
import RsvIcon from '../components/RsvIcon.vue';
import RecurringForm from './RecurringForm.vue';
import RecurringPreview from './RecurringPreview.vue';
import RecurringRules from './RecurringRules.vue';
import RecurringSubmitCard from './RecurringSubmitCard.vue';
import RecurringResult from './RecurringResult.vue';

type Mode = 'daily' | 'weekly' | 'spec_week';

const MAX_COUNT = 24;

const route = useRoute();
const router = useRouter();
const { t } = usePortalText();

const queryServiceId = (route.query.serviceId as string) ?? '';
const locked = Boolean(queryServiceId);
const serviceId = ref(queryServiceId);
const serviceOptions = ref<Array<{ label: string; value: string }>>([]);
const loadingServices = ref(false);
const servicesFailed = ref(false);

const mode = ref<Mode>('weekly');
const startDate = ref(localDateStr());
const endDate = ref('');
const repeatCount = ref(4);
const weekDays = ref<number[]>([1]);
const submitting = ref(false);
const errorTip = ref('');
const result = ref<Api.Reservation.RecurringSubmitResult | null>(null);

const lockedName = computed(() => {
  const hit = serviceOptions.value.find(o => o.value === serviceId.value);
  if (hit) return hit.label;
  return locked && serviceId.value ? `服务 #${serviceId.value}` : '';
});

/** 按本地零点解析 YYYY-MM-DD；空串/非法串返回 null（`new Date('2026-10-07')` 会按 UTC 错位） */
function parseLocalDate(s: string): Date | null {
  const parts = s.split('-');
  if (parts.length !== 3) return null;
  const y = Number(parts[0]);
  const m = Number(parts[1]);
  const d = Number(parts[2]);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return null;
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
  return dt;
}

/** 前端预览展开（仅展示用，与后端展开算法同口径，最终以后端返回为准） */
const previewDates = computed(() => {
  const out: string[] = [];
  const start = parseLocalDate(startDate.value);
  if (!start) return out;
  const count = Math.max(1, Math.min(MAX_COUNT, Number(repeatCount.value) || 1));
  if (mode.value === 'daily') {
    for (let i = 0; i < count; i += 1) out.push(localDateStr(addDays(start, i)));
    return out;
  }
  const days = [...weekDays.value].sort((a, b) => a - b);
  if (!days.length) return out;
  // weekly / spec_week：按选中的星期逐周推进，w 上限防空集合死循环
  for (let w = 0; out.length < count && w < count * 2; w += 1) {
    for (const d of days) {
      const cur = addDays(start, w * 7 + ((d - start.getDay() + 7) % 7));
      if (cur >= start && out.length < count) out.push(localDateStr(cur));
    }
  }
  return out;
});
const previewEnd = computed(() => previewDates.value[previewDates.value.length - 1] ?? '');

/** 按模式/星期统计开始日期到结束日期内的期数（上限 MAX_COUNT） */
function countUntil(end: Date, start: Date): number {
  let n = 0;
  if (mode.value === 'daily') {
    for (let i = 0; i < MAX_COUNT; i += 1) {
      if (addDays(start, i) <= end) n += 1;
    }
    return n;
  }
  const days = [...weekDays.value].sort((a, b) => a - b);
  for (let w = 0; w < MAX_COUNT * 2 && n < MAX_COUNT; w += 1) {
    for (const d of days) {
      const cur = addDays(start, w * 7 + ((d - start.getDay() + 7) % 7));
      if (cur >= start && cur <= end && n < MAX_COUNT) n += 1;
    }
  }
  return n;
}

/** 结束日期只用于折算期数（后端入参没有 endDate，不额外下发未知字段） */
function syncCountFromEnd() {
  const start = parseLocalDate(startDate.value);
  const end = parseLocalDate(endDate.value);
  if (!start || !end || end < start) return;
  const n = countUntil(end, start);
  if (n >= 1) repeatCount.value = Math.min(MAX_COUNT, n);
}

async function loadServices() {
  loadingServices.value = true;
  servicesFailed.value = false;
  try {
    const res = await fetchServiceCatalog({ pageNum: 1, pageSize: 100 });
    serviceOptions.value = (res?.data?.rows ?? []).map(s => ({ label: s.name, value: String(s.id) }));
  } catch (e) {
    // 20261228-chenweihua：服务目录失败不白屏，提示后允许重试/返回广场
    // eslint-disable-next-line no-console
    console.error('[recurring] load services failed:', e);
    servicesFailed.value = true;
    serviceOptions.value = [];
  } finally {
    loadingServices.value = false;
  }
}

function pickService(id: string | null | undefined) {
  serviceId.value = id ?? '';
}

function setMode(m: Mode) {
  mode.value = m;
  if (endDate.value) syncCountFromEnd();
}

/** 周几标签切换：集合增删（值域 1~6/0，与后端 weekDays 一致） */
function toggleDay(d: number) {
  weekDays.value = weekDays.value.includes(d) ? weekDays.value.filter(x => x !== d) : [...weekDays.value, d];
  if (endDate.value) syncCountFromEnd();
}

/** NDatePicker 清空时会回传 null，这里统一回落空串 */
function onStartDate(v: string | null) {
  startDate.value = v ?? '';
  if (endDate.value) syncCountFromEnd();
}

function onEndDate(v: string | null) {
  endDate.value = v ?? '';
  if (endDate.value) syncCountFromEnd();
}

function onCountChange(v: number | null) {
  repeatCount.value = Math.max(1, Math.min(MAX_COUNT, Number(v) || 1));
  endDate.value = '';
}

async function submit() {
  if (submitting.value) return;
  submitting.value = true;
  errorTip.value = '';
  try {
    const res = await submitRecurringOrder({
      serviceId: serviceId.value,
      mode: mode.value,
      startDate: startDate.value,
      repeatCount: repeatCount.value,
      weekDays: weekDays.value
    });
    // 20261228-chenweihua：业务失败返回 { error } 不抛异常，不能提示成功或进入结果卡
    if (res.error) {
      const msg = (res.error as Error).message || '提交失败';
      errorTip.value = msg;
      window.$message?.error(msg);
      return;
    }
    const data = res.data;
    const childOrderIds: string[] = data?.childOrderIds ?? [];
    const skipped: Api.Reservation.RecurringSubmitResult['skipped'] = data?.skipped ?? [];
    if (skipped.length > 0) {
      // 被跳过的期次必须让用户看到，否则约了一半还以为是全成功
      const detail = skipped.map(s => `${s.date}（${s.reason}）`).join('；');
      window.$message?.warning(
        t('nav', 'msg_recurring_partial')
          .replace('{ok}', String(childOrderIds.length))
          .replace('{skip}', String(skipped.length))
          .replace('{detail}', detail)
      );
    } else {
      window.$message?.success(t('nav', 'msg_recurring_success').replace('{count}', String(childOrderIds.length)));
    }
    result.value = { parentOrderId: data?.parentOrderId ?? '', childOrderIds, skipped };
  } catch (e) {
    // 20261008-审计修复：biz 500 会被 flatRequest re-throw，补 catch 防 Uncaught
    // eslint-disable-next-line no-console
    console.error('[recurring] submit failed:', e);
    const msg = String((e as { message?: string } | undefined)?.message ?? '') || '提交失败';
    errorTip.value = msg;
    window.$message?.error(msg);
  } finally {
    submitting.value = false;
  }
}

function goMy() {
  router.push('/reservation/my');
}

function goPlaza() {
  router.push('/reservation');
}

function goAgain() {
  result.value = null;
  errorTip.value = '';
}

onMounted(() => {
  loadServices();
});
</script>

<template>
  <div class="rsv-page rec">
    <RsvPageHead title="周期预约" subtitle="按天或按周批量生成多期预约单" eyebrow="预约大厅" icon="repeat">
      <template #actions>
        <NButton secondary @click="goPlaza">
          <template #icon>
            <RsvIcon name="grid" :size="15" />
          </template>
          返回广场
        </NButton>
      </template>
    </RsvPageHead>

    <!-- 提交结果卡 -->
    <RecurringResult v-if="result" :result="result" @my="goMy" @again="goAgain" @plaza="goPlaza" />

    <div v-else class="rsv-grid--sidebar">
      <div class="rec-main">
        <RecurringForm
          :locked="locked"
          :service-id="serviceId"
          :locked-name="lockedName"
          :service-options="serviceOptions"
          :loading-services="loadingServices"
          :services-failed="servicesFailed"
          :mode="mode"
          :week-days="weekDays"
          :start-date="startDate"
          :end-date="endDate"
          :repeat-count="repeatCount"
          :max-count="MAX_COUNT"
          @update:service-id="pickService"
          @select-mode="setMode"
          @toggle-day="toggleDay"
          @update:start-date="onStartDate"
          @update:end-date="onEndDate"
          @update:repeat-count="onCountChange"
        />

        <!-- 预览 -->
        <RecurringPreview :start-date="startDate" :preview-end="previewEnd" :preview-dates="previewDates" />
      </div>

      <aside class="rec-side">
        <RecurringSubmitCard
          :error-tip="errorTip"
          :submitting="submitting"
          :count="previewDates.length"
          @submit="submit"
        />
        <RecurringRules :max-count="MAX_COUNT" />
      </aside>
    </div>
  </div>
</template>

<style scoped>
.rec-main {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
.rec-side {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}
</style>
