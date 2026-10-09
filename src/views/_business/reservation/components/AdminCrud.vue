<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 后台配置页通用 CRUD：列表 + 新增/编辑抽屉 + 删除确认。
 * 大部分配置页（场景/资源/SLA/资产/配件等）结构一致，抽出后单页配置化，避免 19 个页面复制粘贴。
 *
 * 依赖：NaiveUI（自动按需导入）
 * 约束：列与表单字段全部由父页面声明；分页走 PageListResult 外壳。
 */
import { h, onMounted, reactive, ref } from 'vue';
import { NButton, NPopconfirm, useDialog } from 'naive-ui';
import type { DataTableColumns, FormInst } from 'naive-ui';
import { usePortalText } from '@/hooks/reservation';

const props = defineProps<{
  /** 列表请求：返回 PageListResult */
  // 20261007-chenweihua: 回调用宽类型，避免每个调用页重复范型声明
  fetchPage: (params: Record<string, unknown>) => Promise<any>;
  onSave: (data: Record<string, unknown>) => Promise<any>;
  onRemove: (id: string) => Promise<any>;
  /** 表格列（NaiveUI 列声明，渲染保持轻） */
  columns: DataTableColumns<Record<string, unknown>>;
  /** 抽屉表单字段 */
  fields: Api.Reservation.CrudField[];
  /** 行操作列之外的固定宽度提示（可选） */
  rowKey?: string;
}>();

const { t } = usePortalText();

const dialog = useDialog();
const rows = ref<Record<string, unknown>[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = 10;
const loading = ref(false);

/**
 * 20261007-chenweihua：字段标签中文化映射表。
 *
 * 19 个配置页的 `fields` / `columns` 都直接写英文列名（label: 'name'、title: 'kind'），
 * 逐页翻译要改 19 个文件、且新增字段时极易漏译；在这一层统一映射，
 * 加字段只需在这张表补一行。映射键统一小写（字段名本身也都是小写）。
 *
 * 找不到的键原样返回 —— 后续新增字段忘了补表，不会显示成空白，
 * 只是保持英文，比渲染成 undefined 好排查。
 */
const LABEL_ZH: Record<string, string> = {
  // 通用字段
  name: '名称',
  remark: '备注',
  summary: '说明',
  status: '状态',
  type: '类型',
  kind: '分类',
  value: '取值',
  key: '键',
  label: '显示名',
  color: '颜色',
  order: '排序',
  // 资源/ 服务
  resourceType: '资源类型',
  resourceKind: '资源分类',
  serviceId: '服务',
  bizForm: '业务形态',
  sceneId: '场景',
  catalogId: '目录',
  // 规则 / 策略
  prio: '优先级',
  priority: '优先级',
  condition: '触发条件',
  slaId: 'SLA 策略',
  dispatchRuleId: '派单规则',
  strategy: '策略',
  // 资产
  assetNo: '资产编号',
  categoryPath: '分类路径',
  model: '型号',
  location: '位置',
  deptName: '部门',
  ownerName: '负责人',
  maintExpireAt: '维保到期',
  // 表单
  formId: '表单',
  // 时段
  slotRuleId: '时段规则',
  week: '周次',
  start: '开始',
  end: '结束',
  dateFrom: '起始日期',
  dateTo: '结束日期',
  // 巡检 / 故障 / 配件
  planName: '巡检计划',
  faultCode: '故障分类',
  partName: '配件',
  quantity: '数量',
  unit: '单位',
  price: '单价',
  serviceArea: '服务范围',
  lat: '纬度',
  lng: '经度',
  radius: '半径'
};

/** 标签中文化：查不到映射时退回原文，不让它渲染成空白 */
function zh(label: string) {
  return LABEL_ZH[label.toLowerCase()] ?? label;
}

const showDrawer = ref(false);
const formRef = ref<FormInst | null>(null);
const model = reactive<Record<string, any>>({});
const editingId = ref('');

/**
 * 列尾追加操作列（编辑/删除）。
 * 列 title 也过一遍 zh()：各页声明的是 title: 'kind' 这类英文列名，
 * 不映射的话表格头就是英文而抽屉表单是中文，同一个字段两种语言。
 */
const tableColumns = ref<DataTableColumns<Record<string, unknown>>>([
  // 列 title 也过一遍 zh()：各页声明的是 title: 'kind' 这类英文列名，
  // 不映射的话表格头就是英文而抽屉表单是中文，同一个字段两种语言。
  // c 是 DataTableColumns 的 union 元素，直接读 .title 会触发联合类型收窄失败，故局部 cast。
  ...props.columns.map((c: any) => (c.title ? { ...c, title: zh(String(c.title)) } : c)),
  {
    title: '',
    key: '__ops',
    width: 120,
    render(row) {
      return [
        h(
          NButton,
          { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openEdit(row) },
          { default: () => t('action', 'edit') }
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => remove(row) },
          {
            trigger: () =>
              h(NButton, { size: 'tiny', quaternary: true, type: 'error' }, { default: () => t('action', 'delete') }),
            default: () => t('action', 'confirm_delete')
          }
        )
      ];
    }
  }
]);

async function load() {
  loading.value = true;
  try {
    const res = await props.fetchPage({ pageNum: pageNum.value, pageSize });
    rows.value = res.data?.rows ?? [];
    total.value = res.data?.total ?? 0;
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[AdminCrud] load failed:', e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

function defaultFor(f: Api.Reservation.CrudField) {
  if (f.type === 'switch') return false;
  if (f.type === 'number') return 0;
  return '';
}

function openCreate() {
  editingId.value = '';
  props.fields.forEach(f => {
    model[f.key] = defaultFor(f);
  });
  showDrawer.value = true;
}

function openEdit(row: Record<string, unknown>) {
  editingId.value = String(row.id ?? '');
  props.fields.forEach(f => {
    model[f.key] = row[f.key] ?? (f.type === 'switch' ? false : '');
  });
  showDrawer.value = true;
}

async function submit() {
  try {
    await formRef.value?.validate();
    const payload = { ...model };
    if (editingId.value) payload.id = editingId.value;
    const res = await props.onSave(payload);
    if (!res.error) {
      showDrawer.value = false;
      load();
    }
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[AdminCrud] save failed:', e);
  }
}

async function remove(row: Record<string, unknown>) {
  try {
    const res = await props.onRemove(String(row.id));
    if (!res.error) {
      dialog.success({
        title: t('action', 'delete_success'),
        content: t('action', 'record_deleted'),
        positiveText: t('action', 'got_it')
      });
      load();
    }
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[AdminCrud] remove failed:', e);
  }
}

defineExpose({ reload: load });

onMounted(load);
</script>

<template>
  <div class="crud">
    <div class="crud__toolbar">
      <NButton type="primary" size="small" @click="openCreate">{{ t('action', 'add') }}</NButton>
    </div>
    <NDataTable
      :columns="tableColumns"
      :data="rows"
      :loading="loading"
      :row-key="(r: Record<string, unknown>) => String(r[rowKey ?? 'id'])"
      size="small"
      :bordered="false"
    />
    <div class="crud__pager">
      <NPagination
        :page="pageNum"
        :page-size="pageSize"
        :item-count="total"
        @update:page="
          (p: number) => {
            pageNum = p;
            load();
          }
        "
      />
    </div>

    <NDrawer :show="showDrawer" :width="420" @update:show="(v: boolean) => (showDrawer = v)">
      <NDrawerContent closable>
        <NForm ref="formRef" :model="model" label-placement="top" size="small">
          <!-- eslint-disable-next-line vue/no-v-for-template-key -->
          <!--
 20261009-audit：每个字段按类型渲染 NFormItem 内的不同控件，是多根结构。
               Vue3 要求 key 落在 <template>，eslint 要求落在真实元素，二者不可兼得；
               额外包一层元素会改变 NForm 的表单项间距，故就地抑制。 
-->
          <!--
 20261009-audit：每个字段按类型渲染 NFormItem 内不同的控件，是多根结构。
               Vue3 要求 key 落在 <template>，eslint 要求落在真实元素，二者不可兼得；
               额外包一层元素会改变 NForm 的表单项间距，故整块抑制。 
-->
          <!-- eslint-disable vue/no-v-for-template-key -->
          <template v-for="f in fields" :key="f.key">
            <NFormItem :label="zh(f.label)" :path="f.key">
              <NSwitch
                v-if="f.type === 'switch'"
                :value="model[f.key]"
                @update:value="(v: boolean) => (model[f.key] = v)"
              />
              <NInputNumber
                v-else-if="f.type === 'number'"
                :value="model[f.key]"
                style="width: 100%"
                @update:value="(v: number | null) => (model[f.key] = v)"
              />
              <NSelect
                v-else-if="f.type === 'select'"
                :value="model[f.key]"
                :options="f.options ?? []"
                @update:value="(v: string | null) => (model[f.key] = v)"
              />
              <NInput
                v-else-if="f.type === 'textarea'"
                :value="model[f.key]"
                type="textarea"
                :rows="4"
                @update:value="(v: string) => (model[f.key] = v)"
              />
              <NInput v-else :value="model[f.key]" @update:value="(v: string) => (model[f.key] = v)" />
            </NFormItem>
          </template>
        </NForm>
        <template #footer>
          <NButton type="primary" @click="submit">{{ t('action', 'save') }}</NButton>
        </template>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped>
.crud__toolbar {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 12px;
}
.crud__pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
.crud-link {
  border: none;
  background: transparent;
  color: var(--rsv-primary, #0ea5e9);
  cursor: pointer;
  font-size: 13px;
  padding: 0 6px;
}
.crud-link--danger {
  color: #dc2626;
}
</style>

<style>
/* 操作列按钮在 data-table 渲染函数内，非 scoped 可达 */
.crud-link {
  border: none;
  background: transparent;
  /* 20261007-chenweihua（P4 审计修复）：原为裸 #0ea5e9，换肤后不跟随门户主色 */
  color: var(--rsv-primary, #0ea5e9);
  cursor: pointer;
  font-size: 13px;
  padding: 0 6px;
}
.crud-link--danger {
  color: #dc2626;
}
</style>
