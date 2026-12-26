<script setup lang="ts">
/**
 * 表单列表页面 - Vue3版本
 *
 * 从j前端(旧tr)迁移并适配到Vue3 + Naive UI
 * 功能：表单列表展示、搜索、新建、编辑、删除、设计表单等
 *
 * @迁移日期 2026-05-28
 * @适配说明 已从Ant Design Vue + Options API迁移到Naive UI + Composition API
 */
import { computed, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NFormItem,
  NIcon,
  NInput,
  NPopconfirm,
  NSpace,
  NTabPane,
  NTabs,
  NTag,
  NTreeSelect,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, PaginationProps } from 'naive-ui';
import { deleteFormDesign, getFormDesignPage } from '@/service/api/formDesign/formDesign';
import { fetchGetAppClassifyTreeByBusinessType } from '@/service/api/app-classify';
import type { FormDesignQuery, FormDesignVo } from '@/service/api/formDesign';
import { useAiPageBridge } from '@/views/_business/ai/embed/pageBridge';
import CreateFormModal from './createForm.vue';

defineOptions({ name: 'FormDesignList' });

const PlusIcon = () => h('span', { class: 'i-ant-design-plus-outlined' });

// 消息实例
const message = useMessage();
const dialog = useDialog();

// 表格引用
const tableRef = ref<any>(null);

// 加载状态
const loading = ref(false);

// 表格数据
const tableData = ref<FormDesignVo[]>([]);

// 树形数据
const treeData = ref<any[]>([]);

// 查询参数
const queryParam = reactive<FormDesignQuery>({
  pageNo: 1,
  pageSize: 30,
  formName: '',
  description: '',
  formGroup: undefined
});

// 分页配置
const pagination: PaginationProps = reactive({
  page: 1,
  pageSize: 30,
  showSizePicker: true,
  pageSizes: [10, 20, 30, 50, 100],
  showQuickJumper: true,
  onChange: (page: number) => {
    pagination.page = page;
    queryParam.pageNo = page;
    loadData();
  },
  onUpdatePageSize: (pageSize: number) => {
    pagination.pageSize = pageSize;
    pagination.page = 1;
    queryParam.pageSize = pageSize;
    queryParam.pageNo = 1;
    loadData();
  }
});

// 创建/编辑弹窗
const createModalVisible = ref(false);
const editingForm = ref<FormDesignVo | null>(null);

// 表格列定义
const columns: DataTableColumns<FormDesignVo> = [
  {
    // naive-ui 列类型无 'index'（旧 element 写法），保留原值与运行时行为，仅做类型断言
    type: 'index' as any,
    width: 60,
    title: '#',
    fixed: 'left'
  },
  {
    title: '表单ID',
    key: 'id',
    width: 100,
    fixed: 'left',
    render: row => {
      const id = row.id ?? row.formId;
      return id != null && id !== '' ? String(id) : '-';
    }
  },
  {
    title: '表单分类',
    key: 'formGroupName',
    width: 140,
    ellipsis: { tooltip: true },
    render: row => {
      // 这里"无意义"地读取 formGroupMap.value，
      // 是为了让该 render 函数订阅这个 computed 依赖，
      // 当分类树加载完成（treeData.value 变化）时，
      // 表格这一列会自动重新渲染，从而把 ID 翻译成名称。
      formGroupMap.value;

      // 1. 后端列表接口直接返回了 formGroupName 字段（最优，直接显示）
      if ((row as any).formGroupName) return (row as any).formGroupName;

      // 2. 后端没返回名称，但返回了分类 ID，从分类树中按 ID 查找名称。
      //    兼容多种后端字段命名：formGroup / formGroupId / groupId / classifyId
      const id = (row as any).formGroup ?? (row as any).formGroupId ?? (row as any).groupId ?? (row as any).classifyId;
      if (id == null || id === '') return '-';

      // 3. formGroup 可能是超长数字（> 9007199254740991），JSON 解析时会精度丢失，
      //    所以两边都用 String 做转换来对齐。同时在列表里查不到时，不显示裸 ID，
      //    因为数字已经是错的，显示给用户也没意义。
      const name = getFormGroupNameById(id);
      return name || '-';
    }
  },
  {
    title: '表单名称',
    key: 'formName',
    width: 180,
    ellipsis: { tooltip: true },
    render: row => row.formName || row.name || '-'
  },
  {
    title: '表单版本',
    key: 'formVersion',
    width: 80,
    render: row => `V${row.formVersion || row.version || 1}`
  },
  {
    title: '描述',
    key: 'description',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '更新时间',
    key: 'updateTime',
    width: 180
  },
  {
    title: '操作',
    key: 'actions',
    width: 240,
    fixed: 'right',
    render: row => {
      return h(NSpace, { size: 'small' }, () => [
        h(
          NButton,
          {
            size: 'small',
            text: true,
            type: 'primary',
            onClick: () => handleEdit(row)
          },
          { default: () => '编辑' }
        ),
        h(
          NButton,
          {
            size: 'small',
            text: true,
            type: 'error',
            onClick: () => handleDelete(row)
          },
          { default: () => '删除' }
        ),
        h(
          NButton,
          {
            size: 'small',
            text: true,
            onClick: () => handleFormDesign(row)
          },
          { default: () => '设计表单' }
        )
      ]);
    }
  }
];

// 加载数据
async function loadData() {
  loading.value = true;
  try {
    const res: any = await getFormDesignPage(queryParam);
    // 兼容不同的返回结构
    const list = res.data?.data || res.data?.records || res.data?.list || res.data || [];
    const total = res.data?.totalCount || res.data?.total || 0;
    const pageNo = res.data?.pageNo || 1;
    const pageSize = Number(res.data?.pageSize) || 30;
    tableData.value = list;
    pagination.page = pageNo;
    pagination.pageSize = pageSize;
    (pagination as any).itemCount = total;
  } catch (error) {
    message.error('加载表单列表失败');
  } finally {
    loading.value = false;
  }
}

// 加载分类树
// 重要：必须与 createForm.vue 加载分类的接口保持一致（fetchGetAppClassifyTreeByBusinessType('form')），
// 否则保存的 formGroup 在这里查不到对应名称（两套分类系统不互通）。
async function loadTreeData() {
  try {
    const res: any = await fetchGetAppClassifyTreeByBusinessType('form');
    // 项目里 request 包装层已经做了 transform（提取 data 字段），
    // 所以 res 通常就是数组。但有些接口未走 transform，这里做兼容。
    const data = Array.isArray(res) ? res : res.data || res.rows || res || [];
    treeData.value = convertTreeData(Array.isArray(data) ? data : []);
  } catch {
    console.error('加载分类树失败');
  }
}

// 将后端返回的原始树节点转换为 naive-ui tree-select / n-data-table 需要的格式
// 兼容多种后端字段命名（id / classifyId / value），并把 key 统一转字符串，
// 这样在回显时不会因为数字 vs 字符串类型不匹配导致找不到节点。
function convertTreeData(data: any[]): any[] {
  return data.map(item => {
    // 兼容：id（formDesign/group） / classifyId（appClassify） / value
    const rawKey = item.id ?? item.classifyId ?? item.value;
    // label 兼容多种字段：appClassify 的 classifyName 在最前面
    return {
      key: rawKey != null ? String(rawKey) : rawKey,
      label: item.classifyName || item.groupName || item.name || item.label || '',
      children: item.children && item.children.length > 0 ? convertTreeData(item.children) : undefined
    };
  });
}

// 在分类树中递归查找指定 ID 对应的分类名称
// （保留作为备用方案，目前主要使用下面的 formGroupMap 映射）
function findFormGroupName(nodes: any[], id: string | number): string {
  if (!nodes || !id) return '';
  const targetId = String(id);
  for (const node of nodes) {
    if (String(node.key) === targetId) return node.label;
    if (node.children && node.children.length) {
      const found = findFormGroupName(node.children, id);
      if (found) return found;
    }
  }
  return '';
}

/**
 * 把分类树扁平化为 id→label 映射，便于表格列直接 O(1) 查找。
 * 之所以用 computed：
 *   1. treeData 变化时自动重算（异步加载树后立即生效）
 *   2. 渲染列里读取 formGroupMap.value 会建立响应式订阅，
 *      树加载完成时表格这一列会自动重渲染（n-data-table 不会自己重渲染 render 函数）
 */
const formGroupMap = computed<Record<string, string>>(() => {
  const map: Record<string, string> = {};
  const walk = (nodes: any[]) => {
    if (!nodes) return;
    for (const node of nodes) {
      // key 已经是 String 类型（convertTreeData 里统一过），但这里再保险一次
      if (node.key != null) map[String(node.key)] = node.label || '';
      if (node.children && node.children.length) walk(node.children);
    }
  };
  walk(treeData.value);
  return map;
});

/** 根据分类 ID 从映射中取名称，未找到返回空字符串 */
function getFormGroupNameById(id: string | number | undefined | null): string {
  if (id == null || id === '') return '';
  return formGroupMap.value[String(id)] || '';
}

// 搜索
function handleSearch() {
  pagination.page = 1;
  queryParam.pageNo = 1;
  loadData();
}

// 重置
function handleReset() {
  queryParam.formName = '';
  queryParam.description = '';
  queryParam.formGroup = undefined;
  pagination.page = 1;
  queryParam.pageNo = 1;
  loadData();
}

// 新建
function handleCreate() {
  editingForm.value = null;
  createModalVisible.value = true;
}

// 编辑
function handleEdit(row: FormDesignVo) {
  editingForm.value = { ...row };
  createModalVisible.value = true;
}

// 删除
function handleDelete(row: FormDesignVo) {
  // 20261201-chenweihua：后端按 formId 接收；VO 里可能残留 id，优先取 formId 避免传错 ID
  const currentFormId = row.formId ?? row.id;
  if (currentFormId == null || currentFormId === '') {
    message.error('表单ID为空，无法删除');
    return;
  }
  dialog.warning({
    title: '警告',
    content: '删除表单，将会删除所有与表单有关的数据，确定要删除吗？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        const res: any = await deleteFormDesign({ formId: currentFormId });
        // 20261201-chenweihua：请求层会解包 R.data：R<Void> 回传整个 R（带 code），
        // R<Boolean> 回传布尔值；只读 res.code 会把解包后的成功结果误判成删除失败。
        const ok =
          res && typeof res === 'object' && 'code' in res
            ? [200, '200', 0, '0'].includes(res.code)
            : res !== false && res !== null && res !== undefined;
        if (ok) {
          message.success('删除成功');
          loadData();
        } else {
          message.error(res?.msg || res?.message || '删除失败');
        }
      } catch (error: any) {
        message.error(error?.message || '删除失败');
      }
    }
  });
}

// 设计表单（跳转到表单设计器）
function handleFormDesign(row: FormDesignVo) {
  const currentFormId = row.id || row.formId;
  const currentFormName = row.formName || row.name || '未命名表单';
  window.open(`/form-create/designer?formId=${currentFormId}&formName=${currentFormName}`);
}

// 成功回调
function handleSuccess() {
  createModalVisible.value = false;
  loadData();
}

// 生命周期
onMounted(() => {
  loadData();
  loadTreeData();
});

/** 页面动作桥（W0-09）：按 id/formName 在当前页表单行中定位表单 */
function findFormRow(args: Record<string, unknown>): FormDesignVo {
  const id = typeof args.id === 'string' ? args.id.trim() : '';
  const name = typeof args.name === 'string' ? args.name.trim() : '';
  const target = tableData.value.find((row: FormDesignVo) => {
    const rowId = String(row.formId ?? row.id ?? '');
    const rowName = row.formName || row.name || '';
    return (id && rowId === id) || (name && rowName === name);
  });
  if (!target) throw new Error('当前页未找到该表单，请先查询或翻页');
  return target;
}

function formLabel(row: FormDesignVo): string {
  return row.formName || row.name || String(row.formId ?? row.id ?? '未命名表单');
}

useAiPageBridge({
  context: () => ({
    page: '表单列表',
    keyword: queryParam.formName || '',
    description: queryParam.description || '',
    formGroup: queryParam.formGroup || null,
    pageNo: queryParam.pageNo,
    pageSize: queryParam.pageSize,
    rowCount: tableData.value.length
  }),
  actions: [
    {
      code: 'form.search',
      name: '查询表单',
      description:
        '按表单名称、描述、分类查询表单列表，参数：{"formName":"表单名称"}，{"description":"描述"}，{"formGroup":"分类ID"}，留空表示清除',
      confirmText: '确认按该条件查询表单？',
      run: async args => {
        if (typeof args.formName === 'string') queryParam.formName = args.formName.trim();
        if (typeof args.description === 'string') queryParam.description = args.description.trim();
        if (typeof args.formGroup === 'string') {
          const group = args.formGroup.trim();
          if (group && !formGroupMap.value[group]) throw new Error(`未知的表单分类：${args.formGroup}`);
          queryParam.formGroup = group || undefined;
        }
        pagination.page = 1;
        queryParam.pageNo = 1;
        await loadData();
        return `已查询，当前页 ${tableData.value.length} 条表单`;
      }
    },
    {
      code: 'form.reset',
      name: '重置表单筛选',
      description: '清空表单名称、描述与分类筛选并重新加载列表，参数：{}',
      confirmText: '确认重置表单筛选条件？',
      run: async () => {
        queryParam.formName = '';
        queryParam.description = '';
        queryParam.formGroup = undefined;
        pagination.page = 1;
        queryParam.pageNo = 1;
        await loadData();
        return `已重置筛选条件，当前页 ${tableData.value.length} 条表单`;
      }
    },
    {
      code: 'form.refresh',
      name: '刷新表单列表',
      description: '按当前筛选条件重新加载表单列表，参数：{}',
      confirmText: '确认刷新表单列表？',
      run: async () => {
        await loadData();
        return `已刷新，当前页 ${tableData.value.length} 条表单`;
      }
    },
    {
      code: 'form.create',
      name: '打开新建表单',
      description: '打开新建表单弹窗，参数：{}',
      confirmText: '确认打开新建表单弹窗？',
      run: () => {
        handleCreate();
        return '已打开新建表单弹窗';
      }
    },
    {
      code: 'form.open_edit',
      name: '编辑表单',
      description: '按表单 ID 或表单名称打开编辑弹窗，参数：{"id":"表单ID"} 或 {"name":"表单名称"}',
      confirmText: '确认打开该表单的编辑弹窗？',
      run: args => {
        const target = findFormRow(args);
        handleEdit(target);
        return `已打开「${formLabel(target)}」编辑弹窗`;
      }
    },
    {
      code: 'form.open_design',
      name: '打开表单设计器',
      description: '按表单 ID 或表单名称在新窗口打开表单设计器，参数：{"id":"表单ID"} 或 {"name":"表单名称"}',
      confirmText: '确认在新窗口打开该表单设计器？',
      run: args => {
        const target = findFormRow(args);
        handleFormDesign(target);
        return `已在新窗口打开「${formLabel(target)}」表单设计器`;
      }
    }
  ]
});
</script>

<template>
  <NCard :bordered="false" class="form-list-container" content-style="padding: 0;">
    <!-- 搜索区域 -->
    <div class="search-wrapper">
      <NSpace :size="20" align="center" wrap>
        <!-- 表单名称搜索 -->
        <NSpace :size="6" align="center">
          <span class="form-label">表单名称</span>
          <NInput
            v-model:value="queryParam.formName"
            placeholder="输入表单名称"
            clearable
            style="width: 200px"
            @keyup.enter="handleSearch"
          />
        </NSpace>

        <!-- 表单描述搜索 -->
        <NSpace :size="6" align="center">
          <span class="form-label">表单描述</span>
          <NInput
            v-model:value="queryParam.description"
            placeholder="输入表单描述"
            clearable
            style="width: 200px"
            @keyup.enter="handleSearch"
          />
        </NSpace>

        <!-- 表单分类筛选 -->
        <NSpace :size="6" align="center">
          <span class="form-label">表单分类</span>
          <NTreeSelect
            v-model:value="queryParam.formGroup"
            :options="treeData"
            placeholder="选择表单分类"
            clearable
            style="width: 200px"
            :show-path="true"
            :cascade="false"
            check-strategy="child"
            virtual-scroll
          />
        </NSpace>

        <!-- 操作按钮 -->
        <NSpace :size="12">
          <NButton type="primary" @click="handleSearch">查询</NButton>
          <NButton @click="handleReset">重置</NButton>
          <NButton type="primary" @click="handleCreate">
            <template #icon>
              <NIcon aria-hidden="true"><PlusIcon /></NIcon>
            </template>
            新建
          </NButton>
        </NSpace>
      </NSpace>
    </div>

    <!-- 表格区域 -->
    <NDataTable
      ref="tableRef"
      :columns="columns"
      :data="tableData"
      :loading="loading"
      :pagination="pagination"
      :row-key="(row: any) => row.id as string | number"
      :scroll-x="1120"
      striped
    />

    <!-- 创建表单弹窗 -->
    <CreateFormModal v-model:visible="createModalVisible" :form-data="editingForm as any" @success="handleSuccess" />
  </NCard>
</template>

<style scoped>
.form-list-container {
  /* 20260902：圆角跟随全局主题 --app-radius（不在此硬编码 12px），
     overflow:hidden 配合 global.css 页面级卡片裁切规则，保证四角正确圆角。
     scoped 内 !important 作为兜底避免被其他规则覆盖。 */
  border-radius: var(--app-radius, var(--n-border-radius, 8px)) !important;
  overflow: hidden !important;

  /*
   * 20261022-chenweihua-暗色主题令牌
   *
   * 搜索区原先写死 #fafafa 白底、标签用 var(--n-text-color, #333)：
   *   - #fafafa 在暗色下是一整条刺眼白带，NInput/NButton 默认透明底，
   *     看起来就是「白底上的白字输入框」；
   *   - --n-text-color 是 naive-ui 注入在组件内部的变量，跨组件用不可靠，
   *     这里改用自己的令牌。
   * 浅色取值与原字面量逐字一致 ⇒ 浅色主题零回归。
   */
  /* 20261207：列表卡片内容区与搜索区统一显式白底。
     页面启用自定义背景时，global.css 会把 n-card 背景置为透明，卡片直接露出底图；
     搜索区原来用 #fafafa 又会在卡片上形成一道灰带。两处都不再依赖继承/半灰色。 */
  --fd-card-bg: #ffffff;
  --fd-line: #f0f0f0;
  --fd-label: #333333;
}

/*
 * 暗色覆盖用 html.dark .form-list-container（不写 :global）：
 * Vue 编译 scoped 样式时 :global() 是「整条选择器替换」，写成 :global(html.dark) .xxx
 * 会被编译成裸 html.dark（后半段整段丢弃），暗色值就挂到了 <html> 上。
 */
html.dark .form-list-container {
  --fd-card-bg: #1f1f1f;
  --fd-line: rgba(255, 255, 255, 0.08);
  --fd-label: #a3a3a3;
}

/* n-card-content 是 naive-ui 内部节点（content-style 只给了 padding:0），需 :deep 才能命中 */
.form-list-container :deep(.n-card-content) {
  background-color: var(--fd-card-bg);
}

.search-wrapper {
  padding: 16px;
  background-color: var(--fd-card-bg);
  border-bottom: 1px solid var(--fd-line);
}

/* 20261207：表格外框不再单独圆角——圆角由 .form-list-container（overflow:hidden）统一裁切，
   否则表格底部两个内圆角会在卡片里多出一道弧线。 */
.form-list-container :deep(.n-data-table-wrapper) {
  border-radius: 0;
}

.form-label {
  /* 与 n-input 视觉中线对齐: 字号/行高统一, 加 nowrap 避免折行 */
  font-size: 14px;
  line-height: 32px;
  color: var(--fd-label);
  white-space: nowrap;
}
</style>
