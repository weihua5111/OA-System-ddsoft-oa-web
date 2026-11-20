<script setup lang="ts">
// 20261116-chenweihua：数据查询系统 新增/编辑页（对应截图 1 的两列表单）。
// 依赖：@/service/api/dataquery、@/service/api/system/personal-setting（统一附件上传，logo 用）。
// 约束：
//   1. 「表头行 / 开始行」随时可改：换新表时按新文件解析；未换文件但改口径时，
//      按后端留存的原表格重新解析并重建行数据（不能只改配置，否则行数据与口径自相矛盾）。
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
import {
  downloadDataQuerySource,
  fetchDataQueryDetail,
  fetchDataQueryPreview,
  fetchDataQuerySourcePreview,
  saveDataQuery,
  updateDataQuery
} from '@/service/api/dataquery';
import { uploadFile } from '@/service/api/system/personal-setting';
import type { DataQueryColumn, DataQueryPreview } from '@/types/api/dataquery';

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
const hasSourceFile = ref(false);

const columns = ref<DataQueryColumn[]>([]);
const totalRows = ref(0);
const samples = ref<string[][]>([]);

const hasNewFile = computed(() => Boolean(pendingFile.value));
/** 最近一次成功解析所用的表头行/开始行：既用于挡掉初次加载触发的无谓重解析，也用于拦截「改了口径但解析还没回来就保存」 */
const lastParsedShape = reactive({ headerRow: 1, startRow: 2 });
const shapeDirty = computed(
  () => form.headerRow !== lastParsedShape.headerRow || form.startRow !== lastParsedShape.startRow
);
const originalShape = reactive({ headerRow: 1, startRow: 2 });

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
    originalShape.headerRow = form.headerRow;
    originalShape.startRow = form.startRow;
    lastParsedShape.headerRow = form.headerRow;
    lastParsedShape.startRow = form.startRow;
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
    hasSourceFile.value = detail.hasSourceFile === true;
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
    parseTable();
  }
}

let parseTimer: ReturnType<typeof setTimeout> | null = null;
watch(
  () => [form.headerRow, form.startRow],
  () => {
    // 初次加载、或改回最近一次成功解析的口径，不需要再打一次预解析
    if (!pendingFile.value && !shapeDirty.value) {
      if (parseTimer) clearTimeout(parseTimer);
      return;
    }
    if (parseTimer) clearTimeout(parseTimer);
    parseTimer = setTimeout(() => {
      if (pendingFile.value) {
        parseTable();
      } else if (isEdit.value) {
        previewExistingShape();
      }
    }, 400);
  }
);

/** 列选择按「列名 + 同名出现次序」迁移，避免表头行变化后旧下标落到同位置的另一列 */
function remapSelection(selected: number[], previous: DataQueryColumn[], next: DataQueryColumn[]) {
  if (!previous.length) {
    return selected.filter(idx => next.some(column => column.idx === idx));
  }
  return selected
    .map(idx => {
      const old = previous.find(column => column.idx === idx);
      if (!old) return -1;
      const occurrence = previous.filter(column => column.name === old.name).findIndex(column => column.idx === idx);
      const matched = next.filter(column => column.name === old.name)[occurrence];
      return matched ? matched.idx : -1;
    })
    .filter(idx => idx >= 0);
}

/** 把一次预解析结果落到页面：列、行数、样例，并按列名迁移已选列 */
function applyPreview(preview: DataQueryPreview) {
  const previousColumns = columns.value;
  const resultColumns = remapSelection(form.resultColumns, previousColumns, preview.columns || []);
  const queryColumns = remapSelection(form.queryColumns, previousColumns, preview.columns || []);
  columns.value = preview.columns || [];
  totalRows.value = preview.totalRows || 0;
  samples.value = preview.sampleRows || [];
  form.resultColumns = resultColumns;
  form.queryColumns = queryColumns;
  if (!form.resultColumns.length) {
    form.resultColumns = columns.value.slice(0, Math.min(5, columns.value.length)).map(item => item.idx);
  }
}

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
    applyPreview(preview);
    lastParsedShape.headerRow = form.headerRow;
    lastParsedShape.startRow = form.startRow;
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

/**
 * 编辑已有系统时改表头行/开始行：按后端留存的原表格重新解析。
 * 不重新上传文件也能拿到新口径的列名与数据行数，保存时后端会用同一份原文件重建行数据。
 */
async function previewExistingShape() {
  if (!isEdit.value) return;
  if (!form.headerRow || !form.startRow || form.startRow <= form.headerRow) {
    window.$message?.warning('开始行必须大于表头行');
    return;
  }
  if (!hasSourceFile.value) {
    window.$message?.warning('当前系统的原表格未留存，调整表头行/开始行需重新上传表格');
    return;
  }
  parsing.value = true;
  try {
    const preview = await fetchDataQuerySourcePreview(editId.value, form.headerRow, form.startRow);
    applyPreview(preview);
    lastParsedShape.headerRow = form.headerRow;
    lastParsedShape.startRow = form.startRow;
    window.$message?.success(`已按新口径重新解析：${columns.value.length} 列，${preview.totalRows} 行数据`);
  } catch (error: any) {
    window.$message?.error(error?.message || '按原表格重新解析失败');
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

/** 触发浏览器下载（走 blob，不暴露后端地址与令牌） */
function saveBlob(blob: Blob, filename: string) {
  const a = document.createElement('a');
  const href = URL.createObjectURL(blob);
  a.href = href;
  a.download = filename || 'data-query-source';
  document.body.appendChild(a);
  a.click();
  a.remove();
  // 立即 revoke 在部分浏览器会掐断正在读取的 blob，延后一拍释放
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

/** 下载上传过的原表格：待保存的新文件直接从本地 File 取，已保存的走后端留存 */
async function downloadSource() {
  const filename = pendingFile.value?.name || existingFileName.value || 'data-query-source';
  if (pendingFile.value) {
    saveBlob(pendingFile.value, filename);
    return;
  }
  if (!hasSourceFile.value) {
    window.$message?.warning('当前系统的原表格未留存，无法下载；重新上传后可下载');
    return;
  }
  try {
    const result: any = await downloadDataQuerySource(editId.value);
    const blob: Blob | undefined = result instanceof Blob ? result : result?.data;
    if (!blob) throw new Error('未获取到表格文件');
    saveBlob(blob, filename);
  } catch (error: any) {
    window.$message?.error(error?.message || '下载原表格失败');
  }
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
  if (!form.headerRow || !form.startRow || form.startRow <= form.headerRow) return '开始行必须大于表头行';
  if (!form.resultColumns.length) return '请至少选择一个结果列';
  if (!form.queryColumns.length) return '请至少选择一个查询列';
  if (!isEdit.value && !pendingFile.value) return '请上传电子表格';
  const shapeChanged = form.headerRow !== originalShape.headerRow || form.startRow !== originalShape.startRow;
  if (isEdit.value && shapeChanged && !pendingFile.value && !hasSourceFile.value) {
    return '原表格未留存，调整表头行/开始行需重新上传表格';
  }
  if (parsing.value || shapeDirty.value) {
    return '表格口径已修改，请等待重新解析成功后再保存';
  }
  if (form.queryLimit < 0) return '查询次数不能为负数（0 表示不限）';
  return '';
}

async function submit() {
  const validationError = validate();
  if (validationError) {
    window.$message?.warning(validationError);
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
      <div class="dq-page__heading">
        <h2 class="dq-page__title">{{ isEdit ? '编辑数据查询系统' : '新建数据查询系统' }}</h2>
        <p class="dq-page__tip">
          表格解析后只入库「结果列 + 查询列」所需的数据；原表格会留存，可随时下载或按新表头重新解析。
        </p>
      </div>
      <NSpace :size="12">
        <NButton @click="back">返回</NButton>
        <NButton type="primary" :loading="saving" @click="submit">保存</NButton>
      </NSpace>
    </div>

    <NSpin :show="loading">
      <div class="dq-grid">
        <section class="dq-card">
          <header class="dq-card__head">
            <h3 class="dq-card__title">基本信息</h3>
            <span class="dq-card__sub">对外展示的名称、标识与查询说明</span>
          </header>

          <NForm class="dq-form" label-placement="top" :show-feedback="false" size="medium">
            <NFormItem label="系统名称" required>
              <NInput v-model:value="form.sysName" placeholder="请输入系统名称" :maxlength="50" show-count />
            </NFormItem>

            <NFormItem label="Logo">
              <div class="dq-logo-row">
                <div class="dq-logo">
                  <img v-if="form.logoUrl" :src="form.logoUrl" alt="logo" />
                  <span v-else>无</span>
                </div>
                <div class="dq-logo-actions">
                  <div class="dq-logo-buttons">
                    <NUpload accept="image/*" :show-file-list="false" :default-upload="false" @change="onLogoChange">
                      <NButton size="small">上传 Logo</NButton>
                    </NUpload>
                    <NButton v-if="form.logoUrl" size="small" quaternary type="error" @click="form.logoUrl = ''">
                      移除
                    </NButton>
                  </div>
                  <span class="dq-field-hint">建议正方形，2MB 以内</span>
                </div>
              </div>
            </NFormItem>

            <NFormItem label="上传表格" required>
              <div class="dq-upload">
                <NUpload
                  accept=".xlsx,.xls,.csv"
                  :show-file-list="false"
                  :default-upload="false"
                  @change="onFileChange"
                >
                  <div class="dq-dropzone">
                    <span class="dq-dropzone__plus">+</span>
                    <div class="dq-dropzone__text">
                      <strong>选择电子表格</strong>
                      <span class="dq-field-hint">支持 xlsx / xls / csv，取第一个 sheet，最多 1 万行</span>
                    </div>
                  </div>
                </NUpload>

                <div class="dq-file-meta">
                  <NTag v-if="pendingFile" size="small" type="success" :bordered="false">{{ pendingFile.name }}</NTag>
                  <NTag v-else-if="existingFileName" size="small" :bordered="false">
                    当前表格：{{ existingFileName }}
                  </NTag>
                  <span v-else class="dq-field-hint">尚未选择文件</span>
                  <span v-if="parsing" class="dq-field-hint">正在解析…</span>
                  <template v-else-if="totalRows">
                    <span class="dq-file-meta__sep">·</span>
                    <span class="dq-field-hint">{{ columns.length }} 列 / {{ totalRows }} 行</span>
                    <NButton
                      text
                      type="primary"
                      size="tiny"
                      :disabled="!pendingFile && !hasSourceFile"
                      @click="pendingFile ? parseTable() : previewExistingShape()"
                    >
                      重新解析
                    </NButton>
                  </template>
                  <NButton v-if="pendingFile || hasSourceFile" text type="primary" size="tiny" @click="downloadSource">
                    下载原表格
                  </NButton>
                  <NButton v-else text size="tiny" disabled>原文件未留存</NButton>
                </div>
              </div>
            </NFormItem>

            <NFormItem label="提示文字">
              <NInput
                v-model:value="form.promptText"
                type="textarea"
                :autosize="{ minRows: 3, maxRows: 5 }"
                :maxlength="500"
                show-count
                placeholder="显示在公开查询页标题下方，可写查询说明、注意事项"
              />
            </NFormItem>
          </NForm>
        </section>

        <section class="dq-card">
          <header class="dq-card__head">
            <h3 class="dq-card__title">表格配置</h3>
            <span class="dq-card__sub">决定解析口径、可查询与可展示的列</span>
          </header>

          <NForm class="dq-form" label-placement="top" :show-feedback="false" size="medium">
            <div class="dq-field-row dq-field-row--half">
              <NFormItem label="表头行">
                <NInputNumber v-model:value="form.headerRow" :min="1" placeholder="请输入" />
              </NFormItem>
              <NFormItem label="开始行">
                <NInputNumber v-model:value="form.startRow" :min="2" placeholder="请输入" />
              </NFormItem>
            </div>

            <NAlert v-if="isEdit && !hasNewFile" type="info" :bordered="false" class="dq-hint">
              {{
                hasSourceFile
                  ? '调整表头行 / 开始行会按留存的原表格重新解析，保存后覆盖当前行数据。'
                  : '当前系统的原表格未留存；调整表头行 / 开始行需重新上传表格。'
              }}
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

            <div class="dq-field-row dq-field-row--wide">
              <NFormItem label="查询次数">
                <NInputNumber v-model:value="form.queryLimit" :min="0" :precision="0" placeholder="0 表示不限" />
              </NFormItem>
              <NFormItem label="截止时间">
                <div class="dq-deadline">
                  <NDatePicker
                    v-model:value="deadlineTs"
                    type="datetime"
                    clearable
                    style="width: 100%"
                    placeholder="不填表示不限"
                  />
                  <span class="dq-field-hint">此时间后不可查询</span>
                </div>
              </NFormItem>
            </div>

            <NFormItem label="匿名查询">
              <div class="dq-switch-row">
                <NSwitch v-model:value="form.anonymous" />
                <span class="dq-field-hint">{{ form.anonymous ? '免登录凭链接访问' : '仅登录用户可访问' }}</span>
              </div>
            </NFormItem>
          </NForm>
        </section>
      </div>

      <section v-if="samples.length" class="dq-card dq-sample">
        <header class="dq-card__head">
          <h3 class="dq-card__title">数据预览</h3>
          <span class="dq-card__sub">前 {{ samples.length }} 行，用于确认列选择是否正确</span>
        </header>
        <NDataTable
          :columns="sampleColumns"
          :data="sampleData"
          :row-key="(row: any) => row.__key"
          :bordered="false"
          :pagination="false"
          size="small"
          :scroll-x="Math.max(columns.length * 140, 600)"
        />
      </section>
    </NSpin>
  </div>
</template>

<style scoped>
.dq-page {
  display: flex;
  flex-direction: column;
  gap: 18px;
  max-width: 1440px;
  min-height: 100%;
  margin: 0 auto;
  padding: 24px;
  box-sizing: border-box;
}

.dq-page__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24px;
}

.dq-page__heading {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.dq-page__title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: var(--text-color, #1f2d3d);
}

.dq-page__tip {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-color-3, #8a94a6);
}

.dq-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
  align-items: start;
}

@media (max-width: 1100px) {
  .dq-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

.dq-card {
  padding: 24px;
  border-radius: 12px;
  background: var(--container-bg-color, #fff);
  border: 1px solid var(--border-color, #eef0f3);
  box-shadow: 0 10px 30px rgba(15, 23, 42, 0.05);
}

.dq-card__head {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 20px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--divider-color, #f0f2f5);
}

.dq-card__title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-color, #1f2d3d);
}

.dq-card__sub {
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-color-3, #8a94a6);
}

.dq-form :deep(.n-form-item) {
  margin-bottom: 20px;
}

.dq-form :deep(.n-form-item:last-child) {
  margin-bottom: 0;
}

.dq-form :deep(.n-form-item-label) {
  font-weight: 500;
}

.dq-field-row {
  display: grid;
  /* 20261117：同一行字段按内容顶部对齐。
     grid 默认 stretch 会把较矮的 NFormItem 撑到与最高的同高，
     naive-ui 表单项内部的 label 与输入区会按剩余高度分散，输入框被压低，与其他字段错位 */
  align-items: start;
  gap: 16px;
}

.dq-field-row--half {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.dq-field-row--wide {
  grid-template-columns: minmax(140px, 200px) minmax(0, 1fr);
}

.dq-logo-row {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}

.dq-logo {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  overflow: hidden;
  font-size: 12px;
  color: var(--text-color-3, #8a94a6);
  border: 1px dashed var(--border-color, #dcdfe6);
  border-radius: 8px;
}

.dq-logo img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.dq-logo-actions {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.dq-logo-buttons {
  display: flex;
  align-items: center;
  gap: 8px;
}

.dq-upload {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
}

.dq-upload :deep(.n-upload) {
  display: block;
  width: 100%;
}

.dq-upload :deep(.n-upload-trigger) {
  display: block;
  width: 100%;
}

.dq-dropzone {
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
  padding: 18px 20px;
  box-sizing: border-box;
  cursor: pointer;
  background: var(--body-color, #fafbfc);
  border: 1px dashed var(--border-color, #d8dee9);
  border-radius: 10px;
  transition:
    border-color 0.2s ease,
    background-color 0.2s ease;
}

.dq-dropzone:hover {
  background: rgba(37, 99, 235, 0.04);
  border-color: var(--primary-color, #2563eb);
}

.dq-dropzone__plus {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  font-size: 20px;
  font-weight: 600;
  color: var(--primary-color, #2563eb);
  background: rgba(37, 99, 235, 0.08);
  border-radius: 50%;
}

.dq-dropzone__text {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 14px;
  color: var(--text-color, #1f2d3d);
}

.dq-dropzone__text strong {
  font-weight: 500;
}

.dq-file-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  min-height: 24px;
}

.dq-file-meta__sep {
  font-size: 12px;
  color: var(--text-color-3, #8a94a6);
}

.dq-field-hint {
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-color-3, #8a94a6);
}

.dq-deadline {
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
}

.dq-switch-row {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 34px;
}

.dq-hint {
  margin: 0 0 20px;
}

.dq-sample {
  margin-top: 20px;
}
</style>
