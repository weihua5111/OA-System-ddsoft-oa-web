<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 周期预约提交页 /reservation/recurring：选周期规则 → 预览将生成的日期 → 确认。
 * 后端负责展开（daily/weekly/spec_week + repeat_count + week_days），前端只做规则选择与预览提交。
 * UI：NaiveUI（NForm/NInput/NSelect/NDatePicker/NInputNumber/NButton/NTag）
 */
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { submitRecurringOrder } from '@/service/api/reservation';
import { addDays, localDateStr, usePortalText } from '@/hooks/reservation';

const router = useRouter();
const { t } = usePortalText();

const serviceId = ref('');
const mode = ref<'daily' | 'weekly' | 'spec_week'>('weekly');
const startDate = ref(localDateStr());
const repeatCount = ref(4);
const weekDays = ref<number[]>([1]);

/**
 * 20261007-chenweihua（P4 审计修复）：`new Date('2026-10-07')` 按 **UTC** 解析，
 * 在 UTC+8 下得到的是本地 08:00 那一刻，getDay()/setDate() 与比较混用 UTC/本地会错位；
 * 且默认值 `new Date().toISOString().slice(0,10)` 在早上 8 点前给出「昨天」。
 * 这里统一改为「按本地零点构造 + 本地格式化」，与后端展开结果保持一致。
 */
function parseLocalDate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

const dayOptions = [
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
  { value: 0, label: 'Sun' }
];

const modeOptions = [
  { value: 'daily', label: 'daily' },
  { value: 'weekly', label: 'weekly' },
  { value: 'spec_week', label: 'spec_week' }
];

/** 前端预览展开日期（仅展示用，最终以后端展开结果为准） */
const previewDates = computed(() => {
  const out: string[] = [];
  const start = parseLocalDate(startDate.value);
  if (mode.value === 'daily') {
    for (let i = 0; i < repeatCount.value; i += 1) {
      out.push(localDateStr(addDays(start, i)));
    }
  } else {
    // weekly / spec_week：按选中的星期逐周推进
    for (let w = 0; out.length < repeatCount.value && w < repeatCount.value * 2; w += 1) {
      for (const d of [...weekDays.value].sort()) {
        const cur = addDays(start, w * 7 + ((d - start.getDay() + 7) % 7));
        if (cur >= start && out.length < repeatCount.value) out.push(localDateStr(cur));
      }
    }
  }
  return out;
});

const submitting = ref(false);

/** 周几标签切换：集合增删 */
function toggleDay(d: number) {
  if (weekDays.value.includes(d)) {
    weekDays.value = weekDays.value.filter(x => x !== d);
  } else {
    weekDays.value = [...weekDays.value, d];
  }
}

async function submit() {
  if (submitting.value) return;
  submitting.value = true;
  try {
    const result = await submitRecurringOrder({
      serviceId: serviceId.value,
      mode: mode.value,
      startDate: startDate.value,
      repeatCount: repeatCount.value,
      weekDays: weekDays.value
    });
    // request<T> 返回扁平结构 {data, error}，业务数据在 data
    const childOrderIds: string[] = result.data?.childOrderIds ?? [];
    const skipped: Api.Reservation.RecurringSubmitResult['skipped'] = result.data?.skipped ?? [];
    if (skipped.length > 0) {
      // P3-4：被跳过的期次必须让用户看到，否则约了一半还以为是全成功；
      // 文案经 usePortalText 取（COMMON_COPY 兜底），占位符由本地插值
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
    router.push('/reservation/my');
  } catch (e) {
    // 20261008-审计修复：biz 500 会被 flatRequest re-throw，补 catch 防 Uncaught
    // eslint-disable-next-line no-console
    console.error('[recurring] submit failed:', e);
    window.$message?.error(String((e as { message?: string })?.message ?? '提交失败'));
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="rsv-rec">
    <NCard size="small" class="rsv-rec__panel">
      <div class="rsv-rec__field">
        <NText depth="3" size="small" class="rsv-rec__label">{{ t('nav', 'f_service') }}</NText>
        <NInput :value="serviceId" @update:value="(v: any) => (serviceId = v)" />
      </div>
      <div class="rsv-rec__field">
        <NText depth="3" size="small" class="rsv-rec__label">{{ t('nav', 'f_mode') }}</NText>
        <NSelect :value="mode" :options="modeOptions" @update:value="(v: any) => (mode = v)" />
      </div>
      <div class="rsv-rec__field">
        <NText depth="3" size="small" class="rsv-rec__label">{{ t('nav', 'f_start') }}</NText>
        <NInput :value="startDate" type="text" @update:value="(v: any) => (startDate = v)" />
      </div>
      <div class="rsv-rec__field">
        <NText depth="3" size="small" class="rsv-rec__label">{{ t('nav', 'f_count') }}</NText>
        <NInputNumber
          :value="repeatCount"
          :min="1"
          :max="52"
          class="rsv-rec__count"
          @update:value="(v: any) => (repeatCount = v)"
        />
      </div>
      <div v-if="mode !== 'daily'" class="rsv-rec__field">
        <NText depth="3" size="small" class="rsv-rec__label">{{ t('nav', 'f_weekdays') }}</NText>
        <NSpace size="small">
          <NButton
            v-for="d in dayOptions"
            :key="d.value"
            size="tiny"
            :secondary="!weekDays.includes(d.value)"
            :type="weekDays.includes(d.value) ? 'primary' : 'default'"
            @click="toggleDay(d.value)"
          >
            {{ d.label }}
          </NButton>
        </NSpace>
      </div>
    </NCard>

    <NCard size="small" class="rsv-rec__preview" :title="t('nav', 'f_preview')">
      <NSpace size="small">
        <NTag v-for="d in previewDates" :key="d" size="small" :bordered="false">{{ d }}</NTag>
      </NSpace>
    </NCard>

    <div class="rsv-rec__footer">
      <NButton type="primary" :disabled="submitting" @click="submit">{{ t('action', 'submit') }}</NButton>
    </div>
  </div>
</template>

<style scoped>
.rsv-rec__panel {
  max-width: 520px;
}
.rsv-rec__field {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 12px;
}
.rsv-rec__field:last-child {
  margin-bottom: 0;
}
.rsv-rec__label {
  width: 90px;
  flex-shrink: 0;
}
.rsv-rec__field > :not(.rsv-rec__label) {
  flex: 1;
}
.rsv-rec__count {
  width: 100%;
}
.rsv-rec__preview {
  margin-top: 16px;
  max-width: 720px;
}
.rsv-rec__footer {
  margin-top: 18px;
  display: flex;
  justify-content: flex-end;
  max-width: 520px;
}
</style>
