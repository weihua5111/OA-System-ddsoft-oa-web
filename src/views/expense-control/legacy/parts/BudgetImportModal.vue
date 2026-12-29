<script setup lang="ts">
// 20261229-chenweihua：预算批量导入弹窗（CSV 模板 → 解析校验 → 逐行保存，错误行逐条提示不静默跳过）。
import { computed, ref, watch } from 'vue';
import { NAlert, NButton, NModal, NSpace } from 'naive-ui';
import type { BudgetSaveParams, DeptOption, ExpenseSubject } from '@/types/api/expense-control';
import { errorMessageOf, expenseDataSource } from '../../adapter';
import { downloadCsv, parseCsv, readFileAsText } from '../../components/csv';
import { round2 } from '../../ai-native/semantic';

const props = defineProps<{
  show: boolean;
  periodId: string;
  periodName: string;
  depts: DeptOption[];
  subjects: ExpenseSubject[];
}>();
const emit = defineEmits<{ 'update:show': [value: boolean]; imported: [] }>();

const importing = ref(false);
const summary = ref('');
const errors = ref<string[]>([]);
const fileName = ref('');

const templateColumns = [
  { key: 'deptCode', label: '部门编码' },
  { key: 'subjectCode', label: '科目编码' },
  { key: 'budgetAmount', label: '年度预算' },
  ...Array.from({ length: 12 }, (_, index) => ({ key: `m${index + 1}`, label: `${index + 1}月` }))
];
const templateRow: Record<string, string> = {
  deptCode: 'D140',
  subjectCode: '201',
  budgetAmount: '120000',
  ...Object.fromEntries(Array.from({ length: 12 }, (_, index) => [`m${index + 1}`, '10000']))
};

const targetLabel = computed(() => `导入目标期间：${props.periodName || '未选择'}`);

watch(
  () => props.show,
  visible => {
    if (!visible) return;
    summary.value = '';
    errors.value = [];
    fileName.value = '';
  }
);

function downloadTemplate(): void {
  downloadCsv(`预算编制导入模板-${props.periodName || '期间'}.csv`, templateColumns, [templateRow]);
}

const fileInput = ref<HTMLInputElement | null>(null);
function pickFile(): void {
  fileInput.value?.click();
}

type RowCheck = { ok: true; payload: BudgetSaveParams } | { ok: false; message: string };

function checkRow(
  cells: string[],
  deptByCode: Map<string, DeptOption>,
  subjectByCode: Map<string, ExpenseSubject>
): RowCheck {
  const deptCode = (cells[0] || '').trim();
  const subjectCode = (cells[1] || '').trim();
  const annual = round2(Number(cells[2] || 0));
  const dept = deptByCode.get(deptCode);
  const subject = subjectByCode.get(subjectCode);
  if (!dept) return { ok: false, message: `部门编码「${deptCode}」不存在。` };
  if (dept.parentId === null) return { ok: false, message: `部门「${dept.name}」为汇总根节点，不能直接编制预算。` };
  if (!subject) return { ok: false, message: `科目编码「${subjectCode}」不存在。` };
  const monthly = Array.from({ length: 12 }, (_, index) => round2(Number(cells[3 + index] ?? 0)));
  const numericBad = monthly.some(v => !Number.isFinite(v) || v < 0) || !Number.isFinite(annual) || annual < 0;
  if (numericBad) return { ok: false, message: '年度预算与月度金额必须为非负数字。' };
  const sum = round2(monthly.reduce((acc, v) => acc + v, 0));
  if (Math.abs(sum - annual) > 0.009) {
    return { ok: false, message: `月度合计 ${sum.toFixed(2)} 与年度预算 ${annual.toFixed(2)} 不一致。` };
  }
  return {
    ok: true,
    payload: { periodId: props.periodId, deptId: dept.id, subjectId: subject.id, budgetAmount: annual, monthly }
  };
}

async function saveValidRows(valid: Array<{ lineNo: number; payload: BudgetSaveParams }>): Promise<number> {
  const results = await Promise.allSettled(valid.map(item => expenseDataSource.saveBudget(item.payload)));
  let ok = 0;
  results.forEach((res, index) => {
    if (res.status === 'fulfilled') {
      ok += 1;
      return;
    }
    const lineNo = valid[index]?.lineNo ?? 0;
    errors.value = [...errors.value, `第 ${lineNo} 行：${errorMessageOf(res.reason, '保存失败')}`];
  });
  return ok;
}

async function handleFile(file: File): Promise<void> {
  errors.value = [];
  summary.value = '';
  fileName.value = file.name;
  if (!props.periodId) {
    errors.value = ['请先在页面顶部选择预算期间。'];
    return;
  }
  importing.value = true;
  try {
    const rows = parseCsv(await readFileAsText(file));
    if (rows.length < 2) {
      errors.value = ['文件为空或只有表头，至少需要 1 行数据。'];
      return;
    }
    if (rows.length > 501) {
      errors.value = ['单次最多导入 500 行，请拆分文件后重试。'];
      return;
    }
    if (rows[0]?.[0] !== '部门编码') {
      errors.value = ['表头不符合模板：第一列应为「部门编码」，请下载模板后填写。'];
      return;
    }
    const deptByCode = new Map(props.depts.map(d => [d.code, d]));
    const subjectByCode = new Map(props.subjects.map(s => [s.code, s]));
    const valid: Array<{ lineNo: number; payload: BudgetSaveParams }> = [];
    for (let i = 1; i < rows.length; i += 1) {
      const lineNo = i + 1;
      const checked = checkRow(rows[i], deptByCode, subjectByCode);
      if (checked.ok) valid.push({ lineNo, payload: checked.payload });
      else errors.value = [...errors.value, `第 ${lineNo} 行：${checked.message}`];
    }
    const ok = await saveValidRows(valid);
    summary.value = `文件「${file.name}」处理完成：成功 ${ok} 行，失败 ${errors.value.length} 行。`;
    if (ok > 0) emit('imported');
  } catch (err) {
    errors.value = [errorMessageOf(err, '读取文件失败')];
  } finally {
    importing.value = false;
  }
}

async function onFileChange(event: Event): Promise<void> {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];
  target.value = '';
  if (file) await handleFile(file);
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    title="批量导入预算"
    style="width: 620px; max-width: 94vw"
    :mask-closable="false"
    @update:show="(v: boolean) => emit('update:show', v)"
  >
    <div class="import-body">
      <p class="tip">
        {{ targetLabel }}。模板列：部门编码、科目编码、年度预算、1 月 ~ 12 月；月度合计必须等于年度预算。
      </p>
      <NSpace>
        <NButton size="small" @click="downloadTemplate">下载导入模板</NButton>
        <NButton size="small" type="primary" :loading="importing" @click="pickFile">选择 CSV 文件并导入</NButton>
        <input ref="fileInput" type="file" accept=".csv,text/csv" style="display: none" @change="onFileChange" />
      </NSpace>
      <p v-if="fileName" class="file-name">已选择：{{ fileName }}</p>
      <NAlert v-if="summary" :type="errors.length ? 'warning' : 'success'" closable @close="summary = ''">
        {{ summary }}
      </NAlert>
      <NAlert v-if="errors.length" type="error" title="以下行未导入">
        <ul class="err-list">
          <li v-for="msg in errors" :key="msg">{{ msg }}</li>
        </ul>
      </NAlert>
      <p class="hint">已存在的「部门 + 科目 + 期间」预算行会提示重复，请到列表中直接编辑原行。</p>
    </div>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">关闭</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.import-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.tip,
.hint {
  margin: 0;
  font-size: 12px;
  color: var(--ec-text-2);
}
.hint {
  color: var(--ec-muted);
}
.file-name {
  margin: 0;
  font-size: 12px;
  color: var(--ec-muted);
}
.err-list {
  margin: 0;
  padding-left: 18px;
  font-size: 12px;
  line-height: 1.7;
}
</style>
