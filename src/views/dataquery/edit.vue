<script setup lang="ts">
// 20261116-chenweihua：数据查询系统 新增/编辑页（对应截图 1 的两列表单）。
// 依赖：@/service/api/dataquery、@/service/api/system/personal-setting（统一附件上传，logo 用）。
// 约束：
//   1. 「表头行 / 开始行」只在**换了新表格**时可改 —— 数据库里存的是解析后的行数据，
//      只改配置不换文件会让「表头行」变成一句与数据无关的空话（后端 update 也按此约定忽略它）。
//   2. 选列一律用下拉多选（带列字母），不让人手填列名；表头重名时靠字母区分。
//   3. 上传后先预解析（不落库），拿到列名与行数再做选择，最后保存时才写库。
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NAlert,
  NButton,
  NDataTable,
  NDatePicker,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  NTag,
  NUpload
} from 'naive-ui';
import { fetchDataQueryDetail, fetchDataQueryPreview, saveDataQuery, updateDataQuery } from '@/service/api/dataquery';
import { uploadFile } from '@/service/api/system/personal-setting';
import type { DataQueryColumn } from '@/types/api/dataquery';

const route = useRoute();
const router = useRouter();

const editId = computed(() => (route.query.id ? String(route.query.id) : ''));
const isEdit = computed(() => Boolean(editId.value));

/** 后端整数出参是字符串，落到 NInputNumber / 数值比较前统一归一，避免字符串参与运算 */
function toNumber(value: any, fallback: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

const loading = ref(false);
const saving = ref(false);
const parsing = ref(false);

const form = reactive({
  sysName: '',
  logoUrl: '',
  promptText: '',
  headerRow: 1,
  startRow: 2,
  resultColumns: [] as number[],
  queryColumns: [] as number[],
  queryLimit: 0,
  anonymous: true,
  version: 1
});
const deadlineTs = ref<number | null>(null);
const pendingFile = ref<File | null>(null);
const existingFileName = ref('');
const existingRowCount = ref(0);

const columns = ref<DataQueryColumn[]>([]);
const totalRows = ref(0);
const samples = ref<string[][]>([]);

const hasNewFile = computed(() => Boolean(pendingFile.value));
/** 表头行/开始行只在「新建」或「换了新表格」时可编辑 */
const canEditTableShape = computed(() => !isEdit.value || hasNewFile.value);

const columnOptions = computed(() =>
  columns.value.map(column => ({ label: `${column.name}（${column.letter}）`, value: column.idx }))
);

const sampleColumns = computed(() =>
  columns.value.map(column => ({
    key: String(column.idx),
    title: `${column.name}(${column.letter})`,
    minWidth: 120,
    ellipsis: { tooltip: true }
  }))
);
const sampleData = computed(() =>
  samples.value.map((line, index) => {
    const row: Record<string, string> = { __key: String(index) };
    columns.value.forEach((column, position) => {
      row[String(column.idx)] = line[position] ?? '';
    });
    return row;
  })
);

onMounted(async () => {
  if (!isEdit.value) return;
  loading.value = true;
  try {
    const detail = await fetchDataQueryDetail(editId.value);
    form.sysName = detail.sysName || '';
    form.logoUrl = detail.logoUrl || '';
    form.promptText = detail.promptText || '';
    // 后端整数出参在全局 JSON 策略下是字符串（Number → String 只作用于包装类型），
    // 直接喂 NInputNumber 会出现「数字框里显示字符串」甚至比较/自增异常，统一 Number 归一。
    form.headerRow = toNumber(detail.headerRow, 1);
    form.startRow = toNumber(detail.startRow, 2);
    form.queryLimit = toNumber(detail.queryLimit, 0);
    form.anonymous = detail.anonymous !== false;
    form.version = toNumber(detail.version, 1);
    form.resultColumns = detail.resultColumns.map(item => toNumber(item.idx, -1)).filter(idx => idx >= 0);
    form.queryColumns = detail.queryColumns.map(item => toNumber(item.idx, -1)).filter(idx => idx >= 0);
    columns.value = (detail.columnNames || []).map((item: DataQueryColumn) => ({
      ...item,
      idx: toNumber(item.idx, -1)
    }));
    totalRows.value = toNumber(detail.dataRowCount, 0);
    existingFileName.value = detail.fileName || '';
    existingRowCount.value = totalRows.value;
    if (detail.deadline) {
      const parsed = new Date(String(detail.deadline).replace(' ', 'T')).getTime();
      deadlineTs.value = Number.isNaN(parsed) ? null : parsed;
    }
  } catch (error: any) {
    window.$message?.error(error?.message || '加载配置失败');
  } finally {
    loading.value = false;
  }
});

function onFileChange(options: { fileList: any[] }) {
  const last = options.fileList[options.fileList.length - 1];
  pendingFile.value = last?.file ?? null;
  if (pendingFile.value) {
    void parseTable();
  }
}

let parseTimer: ReturnType<typeof setTimeout> | null = null;
watch(
  () => [form.headerRow, form.startRow],
  () => {
    if (!pendingFile.value) return;
    if (parseTimer) clearTimeout(parseTimer);
    parseTimer = setTimeout(() => void parseTable(), 400);
  }
);

/** 预解析：拿列名、数据行数、前 3 行样例（不落库） */
async function parseTable() {
  if (!pendingFile.value) return;
  if (!form.headerRow || !form.startRow || form.startRow <= form.headerRow) {
    window.$message?.warning('开始行必须大于表头行');
    return;
  }
  parsing.value = true;
  try {
    const preview = await fetchDataQueryPreview(pendingFile.value, form.headerRow, form.startRow);
    columns.value = preview.columns || [];
    totalRows.value = preview.totalRows || 0;
    samples.value = preview.sampleRows || [];
    // 换表后旧列可能已不存在，剔除无效选择，避免保存时后端报「所选列不存在」
    const validIdx = new Set(columns.value.map(item => item.idx));
    form.resultColumns = form.resultColumns.filter(idx => validIdx.has(idx));
    form.queryColumns = form.queryColumns.filter(idx => validIdx.has(idx));
    if (!form.resultColumns.length) {
      form.resultColumns = columns.value.slice(0, Math.min(5, columns.value.length)).map(item => item.idx);
    }
    window.$message?.success(`解析成功：${columns.value.length} 列，${preview.totalRows} 行数据`);
  } catch (error: any) {
    columns.value = [];
    samples.value = [];
    totalRows.value = 0;
    window.$message?.error(error?.message || '表格解析失败');
  } finally {
    parsing.value = false;
  }
}

async function onLogoChange(options: { fileList: any[] }) {
  const last = options.fileList[options.fileList.length - 1];
  const file = last?.file as File | undefined;
  if (!file) return;
  if (!/^image\//.test(file.type)) {
    window.$message?.error('logo 需要是图片文件');
    return;
  }
  if (file.size > 2 * 1024 * 1024) {
    window.$message?.error('logo 不能超过 2MB');
    return;
  }
  try {
    // 统一附件服务：type 决定落盘目录，只有 WebMvcConfig 已注册的模块目录才能被静态访问，
    // 因此这里复用通用 filemanager 模块（返回 fileHref 形如 /filemanager/2026-11/xxx.png）。
    // 返回结构兼容「对象 / 数组 / 包一层 data」三种历史形态（见 personal-setting.ts 的 UploadFileResponse）。
    const uploaded: any = await uploadFile(file, 'filemanager');
    const raw = Array.isArray(uploaded) ? uploaded[0] : (uploaded?.data ?? uploaded);
    const fileHref: string = raw?.fileHref || '';
    if (!fileHref) throw new Error('附件服务未返回文件地址');
    form.logoUrl = fileHref.startsWith('/') ? fileHref : `/${fileHref}`;
    window.$message?.success('logo 上传成功');
  } catch (error: any) {
    window.$message?.error(error?.message || 'logo 上传失败');
  }
}

function formatDateTime(ts: number) {
  const date = new Date(ts);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function buildConfig() {
  return {
    id: editId.value || undefined,
    sysName: form.sysName.trim(),
    logoUrl: form.logoUrl || undefined,
    promptText: form.promptText || undefined,
    headerRow: form.headerRow,
    startRow: form.startRow,
    resultColumns: [...form.resultColumns],
    queryColumns: [...form.queryColumns],
    queryLimit: form.queryLimit ?? 0,
    deadline: deadlineTs.value ? formatDateTime(deadlineTs.value) : undefined,
    anonymous: form.anonymous,
    version: form.version
  };
}

function validate() {
  if (!form.sysName.trim()) return '请填写系统名称';
  if (form.sysName.trim().length > 50) return '系统名称不能超过 50 个字符';
  if (!form.resultColumns.length) return '请至少选择一个结果列';
  if (!form.queryColumns.length) return '请至少选择一个查询列';
  if (!isEdit.value && !pendingFile.value) return '请上传电子表格';
  if (form.queryLimit != null && form.queryLimit < 0) return '查询次数不能为负数（0 表示不限）';
  return '';
}

async function submit() {
  const error = validate();
  if (error) {
    window.$message?.warning(error);
    return;
  }
  saving.value = true;
  try {
    const config = buildConfig();
    if (isEdit.value) {
      await updateDataQuery(pendingFile.value, config);
      window.$message?.success('保存成功');
    } else {
      await saveDataQuery(pendingFile.value as File, config);
      window.$message?.success('创建成功');
    }
    router.push('/data-query/list');
  } catch (error: any) {
    window.$message?.error(error?.message || '保存失败');
  } finally {
    saving.value = false;
  }
}

function back() {
  router.push('/data-query/list');
}
</script>

<template>
  <div class="dq-page">
    <div class="dq-page__head">
      <div>
        <h2 class="dq-page__title">{{ isEdit ? '编辑数据查询系统' : '新建数据查询系统' }}</h2>
        <p class="dq-page__tip">表格解析后只入库「结果列 + 查询列」所需的数据；原始文件不留档，换表请重新上传。</p>
      </div>
      <NSpace>
        <NButton @click="back">返回</NButton>
        <NButton type="primary" :loading="saving" @click="submit">保存</NButton>
      </NSpace>
    </div>

    <NSpin :show="loading">
      <div class="dq-grid">
        <div class="dq-card">
          <h3 class="dq-card__title">基本信息</h3>
          <NForm label-placement="left" label-width="92" :show-feedback="false" size="small">
            <NFormItem label="系统名称" required>
              <NInput v-model:value="form.sysName" placeholder="请输入" :maxlength="50" show-count />
            </NFormItem>
            <NFormItem label="logo">
              <NSpace align="center" :size="12">
                <div class="dq-logo">
                  <img v-if="form.logoUrl" :src="form.logoUrl" alt="logo" />
                  <span v-else>无</span>
                </div>
                <NUpload accept="image/*" :show-file-list="false" :default-upload="false" @change="onLogoChange">
                  <NButton size="small">上传 logo</NButton>
                </NUpload>
                <NButton v-if="form.logoUrl" size="small" quaternary type="error" @click="form.logoUrl = ''">
                  移除
                </NButton>
              </NSpace>
            </NFormItem>
            <NFormItem label="上传表格" required>
              <NSpace vertical :size="8" style="width: 100%">
                <NUpload
                  accept=".xlsx,.xls,.csv"
                  :show-file-list="false"
                  :default-upload="false"
                  @change="onFileChange"
                >
                  <NButton size="small">选择文件</NButton>
                </NUpload>
                <div class="dq-file">
                  <NTag v-if="pendingFile" size="small" type="success" :bordered="false">{{ pendingFile.name }}</NTag>
                  <NTag v-else-if="existingFileName" size="small" :bordered="false">
                    当前表格：{{ existingFileName }}
                  </NTag>
                  <span v-else class="dq-muted">支持 xlsx / xls / csv，取第一个 sheet，最多 1 万行数据</span>
                </div>
                <NSpace align="center" :size="8">
                  <NButton size="tiny" :disabled="!pendingFile" :loading="parsing" @click="parseTable">
                    重新解析
                  </NButton>
                  <span v-if="totalRows" class="dq-muted">
                    解析结果：{{ columns.length }} 列 / {{ totalRows }} 行数据
                  </span>
                </NSpace>
              </NSpace>
            </NFormItem>
            <NFormItem label="提示文字">
              <NInput
                v-model:value="form.promptText"
                type="textarea"
                :autosize="{ minRows: 2, maxRows: 4 }"
                :maxlength="500"
                show-count
                placeholder="显示在公开查询页标题下方，可写查询说明、注意事项"
              />
            </NFormItem>
          </NForm>
        </div>

        <div class="dq-card">
          <h3 class="dq-card__title">表格配置</h3>
          <NForm label-placement="left" label-width="92" :show-feedback="false" size="small">
            <NFormItem label="表头行">
              <NInputNumber
                v-model:value="form.headerRow"
                :min="1"
                :disabled="!canEditTableShape"
                style="width: 100%"
                placeholder="请输入"
              />
            </NFormItem>
            <NFormItem label="开始行">
              <NInputNumber
                v-model:value="form.startRow"
                :min="2"
                :disabled="!canEditTableShape"
                style="width: 100%"
                placeholder="请输入"
              />
            </NFormItem>
            <NAlert v-if="isEdit && !hasNewFile" type="info" :bordered="false" class="dq-hint">
              表头行 / 开始行只在「更换新表格」时可改；只改配置请保持原表格。
            </NAlert>
            <NFormItem label="结果列">
              <NSelect
                v-model:value="form.resultColumns"
                multiple
                filterable
                :options="columnOptions"
                :max-tag-count="4"
                placeholder="选择要在查询结果中显示的列"
              />
            </NFormItem>
            <NFormItem label="查询列">
              <NSelect
                v-model:value="form.queryColumns"
                multiple
                filterable
                :options="columnOptions"
                :max-tag-count="4"
                placeholder="选择作为查询条件的列（每个都必须填写）"
              />
            </NFormItem>
            <NFormItem label="查询次数">
              <NInputNumber
                v-model:value="form.queryLimit"
                :min="0"
                :precision="0"
                style="width: 100%"
                placeholder="请输入，0 表示不限"
              />
            </NFormItem>
            <NFormItem label="截止时间">
              <NSpace align="center" :size="8" style="width: 100%">
                <NDatePicker
                  v-model:value="deadlineTs"
                  type="datetime"
                  clearable
                  style="flex: 1"
                  placeholder="不填表示不限"
                />
                <span v-if="deadlineTs" class="dq-muted">此时间后不可查询</span>
              </NSpace>
            </NFormItem>
            <NFormItem label="匿名查询">
              <NSpace align="center" :size="10">
                <NSwitch v-model:value="form.anonymous" />
                <span class="dq-muted">{{ form.anonymous ? '免登录凭链接访问' : '仅登录用户可访问' }}</span>
              </NSpace>
            </NFormItem>
          </NForm>
        </div>
      </div>

      <div v-if="samples.length" class="dq-card dq-sample">
        <h3 class="dq-card__title">数据预览（前 {{ samples.length }} 行）</h3>
        <NDataTable
          :columns="sampleColumns"
          :data="sampleData"
          :row-key="(row: any) => row.__key"
          :bordered="false"
          :pagination="false"
          size="small"
          :scroll-x="Math.max(columns.length * 140, 600)"
        />
      </div>
    </NSpin>
  </div>
</template>

<style scoped>
.dq-page {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  min-height: 100%;
  box-sizing: border-box;
}

.dq-page__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.dq-page__title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: var(--text-color, #1f2d3d);
}

.dq-page__tip {
  margin: 6px 0 0;
  font-size: 12px;
  color: var(--text-color-3, #8a94a6);
}

.dq-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

@media (max-width: 1100px) {
  .dq-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

.dq-card {
  padding: 16px;
  border-radius: var(--app-radius, 6px);
  background: var(--container-bg-color, #fff);
  border: 1px solid var(--border-color, #eef0f3);
}

.dq-card__title {
  margin: 0 0 14px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-color, #1f2d3d);
}

.dq-hint {
  margin-bottom: 12px;
}

.dq-logo {
  width: 44px;
  height: 44px;
  border-radius: 6px;
  border: 1px dashed var(--border-color, #dcdfe6);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  font-size: 12px;
  color: var(--text-color-3, #8a94a6);
}

.dq-logo img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.dq-file {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.dq-muted {
  font-size: 12px;
  color: var(--text-color-3, #8a94a6);
}

.dq-sample {
  margin-top: 12px;
}
</style>
