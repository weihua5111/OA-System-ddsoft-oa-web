<script setup lang="ts">
// 20261226：需求追溯 FE-W11-03（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：W11 日历与节假日。年度日历网格（周末 / 节假日 / 工作日高亮），节假日列表新增编辑，
// 审计工作时点设置与年度筛选。
import { computed, defineOptions, onMounted, reactive, ref } from 'vue';
import { NButton, NDatePicker, NInput, NModal, NPopconfirm, NSelect, NSpin, NSwitch, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { cfgOpsApi } from '../api/cfg-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { c12Advice, downloadCsv, fileStamp, pushTrace } from '../demo/ext/depth-C12';
import type { DepthTrace } from '../demo/ext/depth-C12';
import type { Holiday, Milestone } from '../demo/ext/cfg-ops';

defineOptions({ name: 'AuditConfigCalendar' });

const loading = ref(false);
const err = ref('');
const currentYear = new Date().getFullYear();
const year = ref(currentYear);
const yearOptions = [currentYear - 1, currentYear, currentYear + 1].map(y => ({
  label: `${y} 年`,
  value: y
}));
const holidays = ref<Holiday[]>([]);
const milestones = ref<Milestone[]>([]);
const traces = ref<DepthTrace[]>([]);
function addTrace(action: string, note?: string): void {
  pushTrace(traces.value, action, { note });
}

const holidayModal = reactive({ show: false, id: '', saving: false, form: { name: '', start: '', end: '' } });
const milestoneModal = reactive({
  show: false,
  id: '',
  saving: false,
  form: { name: '', date: '', description: '', enabled: true }
});

const holidayMap = computed(() => {
  const m = new Map<string, Holiday>();
  const fmt = (dt: Date): string =>
    `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  holidays.value.forEach(h => {
    const s = new Date(`${h.start}T00:00:00`);
    const e = new Date(`${h.end}T00:00:00`);
    let cur = new Date(s);
    while (cur <= e) {
      m.set(fmt(cur), h);
      cur = new Date(cur.getTime() + 86400000);
    }
  });
  return m;
});

interface DayCell {
  day: number;
  iso: string;
  weekday: number;
  inMonth: boolean;
  holiday?: Holiday;
}

interface MonthBlock {
  month: number;
  cells: DayCell[];
}

const months = computed<MonthBlock[]>(() => {
  const out: MonthBlock[] = [];
  for (let m = 0; m < 12; m += 1) {
    const first = new Date(year.value, m, 1);
    const offset = (first.getDay() + 6) % 7;
    const daysInMonth = new Date(year.value, m + 1, 0).getDate();
    const cells: DayCell[] = [];
    for (let i = 0; i < offset; i += 1) cells.push({ day: 0, iso: '', weekday: i, inMonth: false });
    for (let d = 1; d <= daysInMonth; d += 1) {
      const iso = `${year.value}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const date = new Date(`${iso}T00:00:00`);
      cells.push({ day: d, iso, weekday: date.getDay(), inMonth: true, holiday: holidayMap.value.get(iso) });
    }
    out.push({ month: m + 1, cells });
  }
  return out;
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [h, ms] = await Promise.all([cfgOpsApi.calendar.holidays(), cfgOpsApi.calendar.milestones()]);
    holidays.value = h;
    milestones.value = ms;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function cellClass(c: DayCell): string {
  if (!c.inMonth) return 'cell empty';
  const weekend = c.weekday === 0 || c.weekday === 6;
  if (c.holiday) return 'cell holiday';
  return weekend ? 'cell weekend' : 'cell workday';
}

function openHoliday(h?: Holiday): void {
  holidayModal.id = h?.id || '';
  holidayModal.form = { name: h?.name || '', start: h?.start || '', end: h?.end || '' };
  holidayModal.show = true;
}

async function submitHoliday(): Promise<void> {
  if (!holidayModal.form.name.trim()) {
    toastError('请填写节假日名称');
    return;
  }
  if (!holidayModal.form.start || !holidayModal.form.end) {
    toastError('请选择起止日期');
    return;
  }
  if (holidayModal.form.end < holidayModal.form.start) {
    toastError('结束日期不能早于开始日期');
    return;
  }
  holidayModal.saving = true;
  try {
    await cfgOpsApi.calendar.holidaySave(holidayModal.form);
    addTrace(holidayModal.id ? '编辑节假日' : '新增节假日', holidayModal.form.name.trim());
    toastOk('节假日已保存');
    holidayModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    holidayModal.saving = false;
  }
}

async function toggleMilestone(ms: Milestone): Promise<void> {
  try {
    await cfgOpsApi.calendar.milestoneToggle(ms.id);
    addTrace(ms.enabled ? '停用审计时点' : '启用审计时点', ms.name);
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function removeHoliday(h: Holiday): Promise<void> {
  try {
    await cfgOpsApi.calendar.holidayRemove(h.id);
    addTrace('删除节假日', `${h.name}（${h.start} 至 ${h.end}）`);
    toastOk('节假日已删除');
    await load();
  } catch (e) {
    toastError(e);
  }
}

function openMilestone(ms?: Milestone): void {
  milestoneModal.id = ms?.id || '';
  milestoneModal.form = {
    name: ms?.name || '',
    date: ms?.date || '',
    description: ms?.description || '',
    enabled: ms?.enabled ?? true
  };
  milestoneModal.show = true;
}

async function submitMilestone(): Promise<void> {
  const f = milestoneModal.form;
  if (!f.name.trim()) {
    toastError('请填写时点名称');
    return;
  }
  if (!f.date) {
    toastError('请选择时点日期');
    return;
  }
  milestoneModal.saving = true;
  try {
    await cfgOpsApi.calendar.milestoneSave({ id: milestoneModal.id || undefined, ...f });
    addTrace(milestoneModal.id ? '编辑审计时点' : '新增审计时点', f.name);
    toastOk('审计时点已保存（前端演示内存态，刷新复位）');
    milestoneModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    milestoneModal.saving = false;
  }
}

async function removeMilestone(ms: Milestone): Promise<void> {
  try {
    await cfgOpsApi.calendar.milestoneRemove(ms.id);
    addTrace('删除审计时点', ms.name);
    toastOk('时点已删除');
    await load();
  } catch (e) {
    toastError(e);
  }
}

function exportHolidays(): void {
  if (!holidays.value.length) {
    toastError('暂无节假日可导出');
    return;
  }
  downloadCsv(
    `节假日清单-${year.value}-${fileStamp()}.csv`,
    ['节假日名称', '开始日期', '结束日期', '天数'],
    holidays.value.map(h => [h.name, h.start, h.end, h.days])
  );
  toastOk(`已导出 ${holidays.value.length} 条节假日（CSV）`);
}
</script>

<template>
  <AuditPage
    title="日历与节假日"
    desc="年度工作日 / 周末 / 节假日口径，以及手册定稿、风险本地化等审计关键时点设置（演示写操作仅保存在当前页面内存，刷新复位）"
  >
    <AiAdvice :advice="c12Advice('config/calendar')" page-key="config/calendar" />
    <template #actions>
      <NSelect v-model:value="year" size="small" style="width: 120px" :options="yearOptions" />
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportHolidays">导出节假日 CSV</NButton>
    </template>

    <div v-if="err" class="err">
      加载失败：{{ err }}
      <NButton size="tiny" type="primary" @click="load">重试</NButton>
    </div>

    <NSpin :show="loading">
      <div class="layout">
        <PanelCard :title="`${year} 年日历`" extra="红=节假日 蓝=周末 深=工作日">
          <div class="months">
            <div v-for="m in months" :key="m.month" class="month">
              <div class="month-title">{{ m.month }} 月</div>
              <div class="week-head">
                <span v-for="w in ['一', '二', '三', '四', '五', '六', '日']" :key="w" class="w">{{ w }}</span>
              </div>
              <div class="grid">
                <div v-for="(c, i) in m.cells" :key="i" :class="cellClass(c)">
                  <template v-if="c.inMonth">
                    <span class="d">{{ c.day }}</span>
                    <span v-if="c.holiday" class="h-name">{{ c.holiday.name }}</span>
                  </template>
                </div>
              </div>
            </div>
          </div>
        </PanelCard>

        <section class="right-col">
          <PanelCard title="节假日列表">
            <template #extra>
              <NButton size="tiny" type="primary" @click="openHoliday()">新增节假日</NButton>
            </template>
            <div class="holiday-list">
              <div v-for="h in holidays" :key="h.id" class="holiday-row" @click="openHoliday(h)">
                <div class="h-info">
                  <div class="h-name">{{ h.name }}</div>
                  <div class="h-range">{{ h.start }} 至 {{ h.end }}</div>
                </div>
                <div class="h-ops" @click.stop>
                  <NTag size="tiny" :bordered="false" type="warning">{{ h.days }} 天</NTag>
                  <NButton text type="primary" size="tiny" @click="openHoliday(h)">编辑</NButton>
                  <NPopconfirm @positive-click="removeHoliday(h)">
                    <template #trigger>
                      <NButton text type="error" size="tiny">删除</NButton>
                    </template>
                    确认删除节假日「{{ h.name }}」？
                  </NPopconfirm>
                </div>
              </div>
              <NEmpty v-if="!holidays.length" description="暂无节假日，点击右上角新增" size="small" />
            </div>
          </PanelCard>

          <PanelCard title="审计工作时点">
            <template #extra>
              <NButton size="tiny" type="primary" @click="openMilestone()">新增时点</NButton>
            </template>
            <div class="ms-list">
              <div v-for="ms in milestones" :key="ms.id" class="ms-row">
                <div class="ms-main">
                  <div class="ms-name">{{ ms.name }}</div>
                  <div class="ms-desc">{{ ms.description || '暂无说明' }}</div>
                  <div class="ms-date">{{ ms.date }}</div>
                </div>
                <div class="ms-ops" @click.stop>
                  <NSwitch :value="ms.enabled" size="small" @update:value="toggleMilestone(ms)" />
                  <NButton text type="primary" size="tiny" @click="openMilestone(ms)">编辑</NButton>
                  <NPopconfirm @positive-click="removeMilestone(ms)">
                    <template #trigger>
                      <NButton text type="error" size="tiny">删除</NButton>
                    </template>
                    确认删除审计时点「{{ ms.name }}」？
                  </NPopconfirm>
                </div>
              </div>
              <NEmpty v-if="!milestones.length" description="暂无时点设置，点击右上角新增" size="small" />
            </div>
          </PanelCard>

          <PanelCard title="本次会话操作轨迹">
            <div v-if="!traces.length" class="trace-empty">
              暂无写操作记录；节假日与时点的增删改、启停、导出后在此留痕（仅本次会话）。
            </div>
            <ul v-else class="trace-list">
              <li v-for="(t, i) in traces" :key="i">
                <span class="trace-at">{{ t.at }}</span>
                <span class="trace-action">{{ t.action }}</span>
                <span v-if="t.note" class="trace-note">{{ t.note }}</span>
                <span class="trace-op">{{ t.operator }}</span>
              </li>
            </ul>
          </PanelCard>
        </section>
      </div>
    </NSpin>

    <NModal v-model:show="holidayModal.show" preset="card" title="节假日维护" style="width: 440px">
      <div class="form">
        <div class="f-row">
          <label>
            名称
            <i>*</i>
          </label>
          <NInput v-model:value="holidayModal.form.name" size="small" maxlength="32" />
        </div>
        <div class="f-row">
          <label>开始日期</label>
          <NDatePicker
            v-model:formatted-value="holidayModal.form.start"
            type="date"
            value-format="yyyy-MM-dd"
            size="small"
            placeholder="选择开始日期"
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>结束日期</label>
          <NDatePicker
            v-model:formatted-value="holidayModal.form.end"
            type="date"
            value-format="yyyy-MM-dd"
            size="small"
            placeholder="选择结束日期"
            style="width: 100%"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" :disabled="holidayModal.saving" @click="holidayModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="holidayModal.saving" @click="submitHoliday">保存</NButton>
        </div>
      </template>
    </NModal>

    <NModal
      v-model:show="milestoneModal.show"
      preset="card"
      :title="milestoneModal.id ? '编辑审计时点' : '新增审计时点'"
      style="width: 480px"
    >
      <div class="form">
        <div class="f-row">
          <label>
            时点名称
            <i>*</i>
          </label>
          <NInput v-model:value="milestoneModal.form.name" size="small" maxlength="64" placeholder="如：审计报告定稿" />
        </div>
        <div class="f-row">
          <label>
            日期
            <i>*</i>
          </label>
          <NDatePicker
            v-model:formatted-value="milestoneModal.form.date"
            type="date"
            size="small"
            value-format="yyyy-MM-dd"
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>说明</label>
          <NInput
            v-model:value="milestoneModal.form.description"
            type="textarea"
            :rows="3"
            size="small"
            maxlength="200"
          />
        </div>
        <div class="f-row">
          <label>启用</label>
          <NSwitch v-model:value="milestoneModal.form.enabled" size="small" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" :disabled="milestoneModal.saving" @click="milestoneModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="milestoneModal.saving" @click="submitMilestone">保存</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.right-col {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
/* 20261227-chenweihua：列内卡片平分列高，撑满整列避免底部留空 */
.right-col > .pc {
  flex: 1 1 0;
}
.months {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 16px;
}
.month {
  min-width: 0;
}
.month-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  margin-bottom: 8px;
}
.week-head,
.grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 4px;
}
.week-head {
  margin-bottom: 4px;
}
.w {
  text-align: center;
  font-size: 11px;
  color: var(--pv-muted);
}
.cell {
  min-height: 46px;
  padding: 4px;
  border-radius: var(--pv-radius-sm);
  border: 1px solid var(--pv-border-soft);
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 12px;
}
.cell.empty {
  border-color: transparent;
}
.cell.workday {
  background: var(--pv-surface);
  color: var(--pv-text);
}
.cell.weekend {
  background: var(--pv-primary-softer);
  color: var(--pv-text-2);
}
.cell.holiday {
  background: rgb(var(--pv-warning-color) / 0.12);
  color: var(--pv-text);
}
.d {
  font-variant-numeric: tabular-nums;
}
.h-name {
  font-size: 11px;
  line-height: 1.2;
  color: var(--pv-muted);
  overflow: hidden;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
.holiday-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.holiday-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-surface);
  color: var(--pv-text-2);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.h-name {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
}
.h-range {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.mt {
  margin-top: 12px;
}
.ms-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.ms-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.ms-row:last-child {
  border-bottom: 0;
  padding-bottom: 0;
}
.ms-main {
  min-width: 0;
}
.ms-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.ms-desc {
  margin-top: 2px;
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.5;
}
.ms-date {
  margin-top: 4px;
  font-size: 11px;
  color: var(--pv-muted);
}
.empty {
  padding: 20px;
  text-align: center;
  color: var(--pv-muted);
  font-size: 12px;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.f-row {
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.f-row label {
  color: var(--pv-text-2);
}
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.holiday-row {
  cursor: pointer;
}
.h-info {
  min-width: 0;
}
.h-ops,
.ms-ops {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 0 0 auto;
}
.trace-empty {
  font-size: 12px;
  color: var(--pv-muted);
}
.trace-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.trace-list li {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 12px;
  padding: 6px 8px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
}
.trace-at {
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.trace-action {
  font-weight: 600;
  color: var(--pv-text);
}
.trace-note {
  color: var(--pv-text-2);
}
.trace-op {
  margin-left: auto;
  color: var(--pv-muted);
}
</style>
