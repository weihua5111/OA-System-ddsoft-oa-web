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
import { usePortalText } from '@/hooks/reservation';

const router = useRouter();
const { t } = usePortalText();

const serviceId = ref('');
const mode = ref<'daily' | 'weekly' | 'spec_week'>('weekly');
const startDate = ref(new Date().toISOString().slice(0, 10));
const repeatCount = ref(4);
const weekDays = ref<number[]>([1]);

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
  const start = new Date(startDate.value);
  if (mode.value === 'daily') {
    for (let i = 0; i < repeatCount.value; i += 1) {
      out.push(new Date(start.getTime() + i * 86400000).toISOString().slice(0, 10));
    }
  } else {
    // weekly / spec_week：按选中的星期逐周推进
    for (let w = 0; out.length < repeatCount.value && w < repeatCount.value * 2; w += 1) {
      for (const d of [...weekDays.value].sort()) {
        const cur = new Date(start);
        cur.setDate(cur.getDate() + w * 7 + ((d - cur.getDay() + 7) % 7));
        if (cur >= start && out.length < repeatCount.value) out.push(cur.toISOString().slice(0, 10));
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
    await submitRecurringOrder({
      serviceId: serviceId.value,
      mode: mode.value,
      startDate: startDate.value,
      repeatCount: repeatCount.value,
      weekDays: weekDays.value
    });
    router.push('/reservation/my');
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="rsv-rec">
    <NCard size="small" class="rsv-rec__panel">
      <div class="rsv-rec__field">
        <NText depth="3" size="small" class="rsv-rec__label">serviceId</NText>
        <NInput :value="serviceId" @update:value="(v: any) => (serviceId = v)" />
      </div>
      <div class="rsv-rec__field">
        <NText depth="3" size="small" class="rsv-rec__label">mode</NText>
        <NSelect :value="mode" :options="modeOptions" @update:value="(v: any) => (mode = v)" />
      </div>
      <div class="rsv-rec__field">
        <NText depth="3" size="small" class="rsv-rec__label">start</NText>
        <NInput :value="startDate" type="text" @update:value="(v: any) => (startDate = v)" />
      </div>
      <div class="rsv-rec__field">
        <NText depth="3" size="small" class="rsv-rec__label">count</NText>
        <NInputNumber
          :value="repeatCount"
          :min="1"
          :max="52"
          class="rsv-rec__count"
          @update:value="(v: any) => (repeatCount = v)"
        />
      </div>
      <div v-if="mode !== 'daily'" class="rsv-rec__field">
        <NText depth="3" size="small" class="rsv-rec__label">week</NText>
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

    <NCard size="small" class="rsv-rec__preview" title="preview">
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
