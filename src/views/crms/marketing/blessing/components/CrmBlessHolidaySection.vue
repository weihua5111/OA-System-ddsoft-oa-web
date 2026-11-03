<script setup lang="ts">
/**
 * 节假日自动祝福 —— 「节假日设置」表格与「新增节假日」弹窗
 *
 * 20261029-chenweihua：原型《节假日自动祝福功能设置》在「客户属性」与「客户联系人」之间
 * 多这一段：* 节假日设置：→ 新增节假日 → 表格（节日名称 / 日期 / 短信祝福 / 邮件祝福 / 操作）
 * → 已设置节假日记录 N 条 + 分页器。
 *
 * <p>新增节日的弹窗里，日期分公历 / 农历两套（农历是正月…腊月 + 初一…三十两级下拉），
 * 短信祝福 / 邮件祝福各自一段，底下是「当短信祝福和邮件祝福全局设置关闭后，单独设置将失效」。
 *
 * <p><b>20261102-chenweihua：已接后端（BP-07）</b>，
 * 表格从 /crm/blessing-holiday/page 取，新增 / 修改 / 删除都真落库。
 *
 * <p><b>日期展示文案由服务端生成</b>：本组件只提交 dateType + dateMonth + dateDay，
 * 不提交 dateText —— 前端拼的文案与服务端拼的文案一旦分叉，
 * 表格上就会出现「农历 正月初一」配着公历 10 月 01 日。
 */
import { computed, h, onMounted, ref } from 'vue';
import type { VNodeChild } from 'vue';
import { NButton, NSpace, NSwitch, useDialog, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { crmBlessingHolidayApi } from '@/service/api/crms';
import type { CrmBlessingDateType, CrmBlessingHoliday } from '@/types/api/crms';
import { BLESS_LUNAR_DAY_OPTIONS, BLESS_LUNAR_MONTH_OPTIONS } from '../blessing';

/** 节日清单 */
const rows = ref<CrmBlessingHoliday[]>([]);
/** 节日总数 */
const total = ref(0);
/** 分页 */
const page = ref(1);
/** 每页条数 */
const pageSize = ref(10);
/** 加载中 */
const loading = ref(false);

/** 新增 / 编辑节日的弹窗开关 */
const formShow = ref(false);
/** 正在编辑的节日（null = 新增） */
const editingRow = ref<CrmBlessingHoliday | null>(null);
/** 提交中 */
const submitting = ref(false);
/** 表单值 */
const formName = ref('');
/** 日期类型：公历 / 农历 */
const calendarType = ref<CrmBlessingDateType>('lunar');
/** 公历日期（时间戳） */
const solarDate = ref<number | null>(null);
/** 农历月 */
const lunarMonth = ref('1');
/** 农历日 */
const lunarDay = ref('1');
/** 短信祝福 */
const formSms = ref('');
/** 邮件祝福 */
const formEmail = ref('');

const message = useMessage();
const dialog = useDialog();

/** 当前页显示的节日 */
const displayRows = computed(() => rows.value);

/** 记录条数文案 */
const countText = computed(() => `已设置节假日记录 ${total.value}条`);

/** 农历月文案 */
const lunarMonthLabel = computed(
  () => BLESS_LUNAR_MONTH_OPTIONS.find(item => item.value === lunarMonth.value)?.label ?? '正月'
);

/** 农历日文案 */
const lunarDayLabel = computed(
  () => BLESS_LUNAR_DAY_OPTIONS.find(item => item.value === lunarDay.value)?.label ?? '初一'
);

/** 日期文案（公历 10月01日 / 农历 正月初一）—— 只在弹窗里预览，落库的文案由服务端生成 */
const dateText = computed(() => {
  if (calendarType.value === 'lunar') return `农历 ${lunarMonthLabel.value}${lunarDayLabel.value}`;
  if (solarDate.value === null) return '';
  const date = new Date(solarDate.value);
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `公历 ${pad(date.getMonth() + 1)}月${pad(date.getDate())}日`;
});

/** 表格列 */
const columns = computed<DataTableColumns<CrmBlessingHoliday>>(() => [
  { title: '节日名称', key: 'holidayName', width: 140 },
  { title: '日期', key: 'dateText', width: 160 },
  {
    title: '短信祝福',
    key: 'smsEnabled',
    width: 110,
    render: (row: CrmBlessingHoliday) =>
      h(NSwitch, {
        size: 'small',
        value: row.smsEnabled,
        'onUpdate:value': (value: boolean) => toggle(row, 'smsEnabled', value)
      })
  },
  {
    title: '邮件祝福',
    key: 'emailEnabled',
    width: 110,
    render: (row: CrmBlessingHoliday) =>
      h(NSwitch, {
        size: 'small',
        value: row.emailEnabled,
        'onUpdate:value': (value: boolean) => toggle(row, 'emailEnabled', value)
      })
  },
  {
    title: '操作',
    key: 'action',
    width: 140,
    render: (row: CrmBlessingHoliday) => {
      const buttons: VNodeChild[] = [
        h(
          NButton,
          { size: 'small', text: true, type: 'primary', onClick: () => startEdit(row) },
          { default: () => '编辑' }
        ),
        h(NButton, { size: 'small', text: true, onClick: () => removeRow(row) }, { default: () => '删除' })
      ];
      return h(NSpace, { size: 4, wrap: false }, { default: () => buttons });
    }
  }
]);

/** 行 key */
const rowKey = (row: CrmBlessingHoliday): string => row.id;

/** 拉节日清单 */
async function loadRows(): Promise<void> {
  loading.value = true;
  try {
    const res = await crmBlessingHolidayApi.page({ pageNum: page.value, pageSize: pageSize.value });
    rows.value = res?.rows ?? [];
    total.value = Number(res?.total ?? 0);
  } catch {
    // 20261102-chenweihua：请求层已冒泡；这里保留原列表不塞空数组。
  } finally {
    loading.value = false;
  }
}

/**
 * 切换某个开关（整体回传新数组，不就地改 prop）。
 *
 * 20261102-chenweihua：开关直接落库 —— 表格上的开关如果只在页面内存里改，
 * 用户离开页面再回来，看到的又是旧值，等于骗人。
 */
async function toggle(row: CrmBlessingHoliday, key: 'smsEnabled' | 'emailEnabled', value: boolean): Promise<void> {
  const previous = rows.value;
  rows.value = rows.value.map(item => (item.id === row.id ? { ...item, [key]: value } : item));
  try {
    await crmBlessingHolidayApi.update({
      id: row.id,
      holidayName: row.holidayName,
      dateType: row.dateType,
      dateMonth: row.dateMonth,
      dateDay: row.dateDay,
      smsEnabled: key === 'smsEnabled' ? value : row.smsEnabled,
      smsContent: row.smsContent,
      emailEnabled: key === 'emailEnabled' ? value : row.emailEnabled,
      emailContent: row.emailContent,
      remark: row.remark,
      sortOrder: row.sortOrder
    });
    message.success('已保存');
  } catch {
    rows.value = previous;
    // 20261102-chenweihua：请求层已冒泡；这里把界面回滚回去。
  }
}

/** 删除节日 */
function removeRow(row: CrmBlessingHoliday): void {
  dialog.warning({
    title: '删除节假日',
    content: `确认删除节日「${row.holidayName}」？删除后该节日不再触发祝福。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await crmBlessingHolidayApi.remove(row.id);
        message.success('删除成功');
        if (rows.value.length === 1 && page.value > 1) page.value -= 1;
        await loadRows();
      } catch {
        // 20261102-chenweihua：请求层已冒泡。
      }
    }
  });
}

function startCreate(): void {
  editingRow.value = null;
  formName.value = '';
  calendarType.value = 'lunar';
  solarDate.value = null;
  lunarMonth.value = '1';
  lunarDay.value = '1';
  formSms.value = '';
  formEmail.value = '';
  formShow.value = true;
}

function startEdit(row: CrmBlessingHoliday): void {
  editingRow.value = row;
  formName.value = row.holidayName;
  calendarType.value = row.dateType;
  solarDate.value = row.dateType === 'solar' ? solarTimestamp(row.dateMonth ?? 1, row.dateDay ?? 1) : null;
  lunarMonth.value = String(row.dateMonth ?? 1);
  lunarDay.value = String(row.dateDay ?? 1);
  formSms.value = row.smsContent ?? '';
  formEmail.value = row.emailContent ?? '';
  formShow.value = true;
}

/**
 * 公历月日 → 时间戳（回显用）。
 *
 * 20261102-chenweihua：库里存的是月与日，不是日期 ——
 * 「每年 10 月 01 日」这种节日没有年份，日期选择器只能给一个具体日子，
 * 这里用当前年份补上，保存时仍然只取月与日。
 *
 * @param month 月
 * @param day 日
 */
function solarTimestamp(month: number, day: number): number {
  return new Date(new Date().getFullYear(), month - 1, day).getTime();
}

function cancelEdit(): void {
  formShow.value = false;
}

/**
 * 提交新增 / 编辑。
 *
 * 20261102-chenweihua：公历的月日从时间戳里取，农历的月日来自两个下拉；
 * 两者都不传 dateText，展示文案由服务端生成。
 */
async function submitEdit(): Promise<void> {
  const name = formName.value.trim();
  if (!name) {
    message.warning('请输入节日名称');
    return;
  }
  const month = calendarType.value === 'lunar' ? Number(lunarMonth.value) : solarMonth();
  const day = calendarType.value === 'lunar' ? Number(lunarDay.value) : solarDay();
  if (!month || !day) {
    message.warning('请选择日期');
    return;
  }
  const payload = {
    holidayName: name,
    dateType: calendarType.value,
    dateMonth: month,
    dateDay: day,
    smsEnabled: editingRow.value?.smsEnabled ?? true,
    smsContent: formSms.value,
    emailEnabled: editingRow.value?.emailEnabled ?? true,
    emailContent: formEmail.value,
    remark: editingRow.value?.remark ?? null,
    sortOrder: editingRow.value?.sortOrder ?? 0
  };
  submitting.value = true;
  try {
    if (editingRow.value) {
      await crmBlessingHolidayApi.update({ ...payload, id: editingRow.value.id });
    } else {
      await crmBlessingHolidayApi.create(payload);
    }
    formShow.value = false;
    message.success('保存成功');
    await loadRows();
  } catch {
    // 20261102-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

/** 公历月份（时间戳 → 月） */
function solarMonth(): number {
  if (solarDate.value === null) return 0;
  return new Date(solarDate.value).getMonth() + 1;
}

/** 公历日（时间戳 → 日） */
function solarDay(): number {
  if (solarDate.value === null) return 0;
  return new Date(solarDate.value).getDate();
}

function handlePageChange(next: number): void {
  page.value = next;
  loadRows().catch(() => undefined);
}

function handlePageSizeChange(next: number): void {
  pageSize.value = next;
  page.value = 1;
  loadRows().catch(() => undefined);
}

onMounted(() => loadRows().catch(() => undefined));
</script>

<template>
  <div class="crm-bless-holiday">
    <div class="crm-bless-holiday__row">
      <label class="crm-bless-holiday__label">
        <span class="crm-bless-holiday__required">*</span>
        节假日设置：
      </label>
      <NButton @click="startCreate">新增节假日</NButton>
    </div>

    <div class="crm-bless-holiday__table">
      <NDataTable
        size="small"
        :bordered="false"
        :columns="columns"
        :data="displayRows"
        :loading="loading"
        :pagination="false"
        :row-key="rowKey"
      />
      <div class="crm-bless-holiday__foot">
        <NText depth="3">{{ countText }}</NText>
        <NPagination
          :page="page"
          :page-size="pageSize"
          :item-count="total"
          :page-slot="5"
          @update:page="handlePageChange"
          @update:page-size="handlePageSizeChange"
        />
      </div>
    </div>

    <NModal
      :show="formShow"
      preset="card"
      :style="{ width: '960px', maxHeight: '85vh' }"
      class="crm-bless-holiday__modal"
      :title="editingRow ? '编辑节假日' : '新增节假日'"
      :bordered="false"
      :segmented="{ content: true }"
      @update:show="formShow = $event"
    >
      <NForm class="crm-form-grid" label-placement="left" label-width="96">
        <NFormItem label="节日名称：" required>
          <NInput :value="formName" placeholder="请输入节日名称" @update:value="v => (formName = v ?? '')" />
        </NFormItem>

        <NFormItem label="选择日期：" required>
          <NSpace :size="8" align="center" :wrap="true">
            <NRadioGroup
              :value="calendarType"
              name="bless-calendar"
              @update:value="v => (calendarType = v as CrmBlessingDateType)"
            >
              <NRadio value="solar">公历</NRadio>
              <NRadio value="lunar">农历</NRadio>
            </NRadioGroup>
            <NDatePicker
              v-if="calendarType === 'solar'"
              type="date"
              :value="solarDate"
              class="crm-bless-holiday__date"
              @update:value="v => (solarDate = v)"
            />
            <template v-else>
              <NSelect
                :value="lunarMonth"
                :options="BLESS_LUNAR_MONTH_OPTIONS"
                class="crm-bless-holiday__lunar"
                @update:value="(v: string) => (lunarMonth = v)"
              />
              <NSelect
                :value="lunarDay"
                :options="BLESS_LUNAR_DAY_OPTIONS"
                class="crm-bless-holiday__lunar"
                @update:value="(v: string) => (lunarDay = v)"
              />
            </template>
            <NText depth="3">{{ dateText }}</NText>
          </NSpace>
        </NFormItem>

        <NFormItem label="短信祝福：">
          <NInput :value="formSms" type="textarea" :rows="3" @update:value="v => (formSms = v ?? '')" />
        </NFormItem>

        <NFormItem label="邮件祝福：">
          <NInput :value="formEmail" type="textarea" :rows="3" @update:value="v => (formEmail = v ?? '')" />
        </NFormItem>

        <NAlert type="warning" :bordered="false" size="small">
          当短信祝福和邮件祝福全局设置关闭后，单独设置将失效
        </NAlert>

        <NFormItem label="特别说明：">
          <NText depth="3">修改设置第二天开始生效</NText>
        </NFormItem>
      </NForm>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="cancelEdit">取消</NButton>
          <NButton type="primary" :loading="submitting" @click="submitEdit">保存</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.crm-bless-holiday {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.crm-bless-holiday__row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.crm-bless-holiday__label {
  width: 104px;
  text-align: right;
  flex-shrink: 0;
}

.crm-bless-holiday__required {
  color: #d03050;
  margin-right: 2px;
}

.crm-bless-holiday__table {
  margin-left: 116px;
}

.crm-bless-holiday__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-top: 8px;
}

.crm-bless-holiday__modal {
  width: 960px;
}

.crm-bless-holiday__date {
  width: 200px;
}

.crm-bless-holiday__lunar {
  width: 120px;
}
</style>
