<script setup lang="tsx">
import { onMounted, ref, shallowRef } from 'vue';
import { NButton, NDivider } from 'naive-ui';
import { jsonClone } from '@sa/utils';
import { fetchBatchDeleteDept, fetchGetDeptList } from '@/service/api/system/dept';
import { useAppStore } from '@/store/modules/app';
import { useAuth } from '@/hooks/business/auth';
import { treeTransform, useNaiveTreeTable, useTableOperate } from '@/hooks/common/table';
import { useDict } from '@/hooks/business/dict';
import { type RevoGridModule, ensureRevoGrid } from '@/utils/revogrid';
import DictTag from '@/components/custom/dict-tag.vue';
import { $t } from '@/locales';
import ButtonIcon from '@/components/custom/button-icon.vue';
import DeptOperateDrawer from './modules/dept-operate-drawer.vue';
import DeptFilters from './modules/dept-filters.vue';
import DeptImportModal from './modules/DeptImportModal.vue';
import DeptRevoTable from './modules/dept-revo-table.vue';

defineOptions({
  name: 'DeptList'
});

useDict('sys_normal_disable');

const appStore = useAppStore();
const { hasAuth } = useAuth();

const searchParams = ref<Api.System.DeptSearchParams>({
  deptName: null,
  status: null,
  params: {}
});

// Import modal
const importModalVisible = ref(false);

function openImportModal() {
  importModalVisible.value = true;
}

function handleImportSuccess() {
  getData();
}

const {
  columns,
  columnChecks,
  data,
  rows,
  getData,
  loading,
  expandedRowKeys,
  isCollapse,
  expandAll,
  collapseAll,
  scrollX
} = useNaiveTreeTable({
  keyField: 'deptId',
  // 【2026-08-09 调试日志】打印从后端拿到的完整列表
  api: async () => {
    const res = await fetchGetDeptList(searchParams.value);
    if (res.data) {
      console.log('[DEPT-DEBUG][list api] 后端返回部门数 =', res.data.length);
      res.data.forEach((d: any) =>
        console.log(
          `[DEPT-DEBUG][list api]   id=${d.deptId} name=${d.deptName} parent=${d.parentId} ancestors=${d.ancestors} delFlag=${d.delFlag} status=${d.status}`
        )
      );
    }
    return res;
  },
  transform: response => treeTransform(response, { idField: 'deptId' }),
  columns: () => [
    {
      key: 'deptName',
      title: $t('page.system.dept.deptName'),
      align: 'center',
      width: 230,
      ellipsis: true
    },
    {
      key: 'deptCategory',
      title: $t('page.system.dept.deptCategory'),
      align: 'center',
      minWidth: 120
    },
    {
      key: 'orderNum',
      title: $t('page.system.dept.sort'),
      align: 'center',
      minWidth: 60
    },
    {
      key: 'status',
      title: $t('page.system.dept.status'),
      align: 'center',
      minWidth: 120,
      render(row) {
        return <DictTag size="small" value={row.status} dictCode="sys_normal_disable" />;
      }
    },
    {
      key: 'createTime',
      title: $t('page.system.dept.createTime'),
      align: 'center',
      minWidth: 180,
      // 【2026-08-09 修复】后端返回 ISO 字符串 "2026-03-23T23:45:35.012Z"，
      // Naive UI NDataTable 默认按字符串渲染，UI 上很丑且不易读。
      // 这里 format 成 "YYYY-MM-DD HH:mm:ss"。
      render: (row: any) => {
        const raw = row.createTime;
        if (!raw) return '';
        const d = new Date(raw);
        if (Number.isNaN(d.getTime())) return String(raw);
        const pad = (n: number) => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
      }
    },
    {
      key: 'operate',
      title: $t('common.operate'),
      align: 'center',
      width: 150,
      render: row => {
        const addBtn = () => {
          return (
            <ButtonIcon
              text
              type="primary"
              icon="material-symbols:add-2-rounded"
              tooltipContent={$t('common.add')}
              onClick={() => addInRow(row)}
            />
          );
        };

        const editBtn = () => {
          return (
            <ButtonIcon
              text
              type="primary"
              icon="material-symbols:drive-file-rename-outline-outline"
              tooltipContent={$t('common.edit')}
              onClick={() => edit(row.deptId)}
            />
          );
        };

        const deleteBtn = () => {
          return (
            <ButtonIcon
              text
              type="error"
              icon="material-symbols:delete-outline"
              tooltipContent={$t('common.delete')}
              popconfirmContent={$t('common.confirmDelete')}
              onPositiveClick={() => handleDelete(row.deptId)}
            />
          );
        };

        const buttons = [];
        if (hasAuth('system:dept:add')) buttons.push(addBtn());
        if (hasAuth('system:dept:edit')) buttons.push(editBtn());
        if (hasAuth('system:dept:remove')) buttons.push(deleteBtn());

        return (
          <div class="flex-center gap-8px">
            {buttons.map((btn, index) => (
              <>
                {index !== 0 && <NDivider vertical />}
                {btn}
              </>
            ))}
          </div>
        );
      }
    }
  ]
});

const { drawerVisible, operateType, editingData, handleAdd, handleEdit, onDeleted } = useTableOperate(
  rows,
  'deptId',
  getData
);

/**
 * 【RevoGrid 集成】表格渲染引擎的模块句柄。
 *
 * 加载策略（性能零浪费）：
 * - 登录后由 utils/preload.ts 的空闲暖机任务提前下载好入口 chunk（闲时、只此一次）；
 * - 本页 onMounted 调用 ensureRevoGrid()：已暖好则秒回缓存 Promise，未暖好才现场下载；
 * - 下载完成前 / 下载失败（如离线）时走 v-else 的原 NDataTable 降级路径，页面功能不受影响。
 * 用 shallowRef：模块对象只需整体替换，深层属性无响应式需求，避免 Vue 深度 proxy 开销。
 */
const rgModule = shallowRef<RevoGridModule | null>(null);
onMounted(async () => {
  rgModule.value = await ensureRevoGrid().catch(() => null);
});

/** DeptRevoTable 实例句柄：只用到子组件暴露的 CSV 导出方法（RevoGrid 内置 ExportFilePlugin）。 */
const deptTableRef = ref<{ exportCsv: (filename: string) => Promise<void> } | null>(null);

/**
 * 导出按钮：调用 RevoGrid 自带导出，生成 CSV（全量部门行 + 当前显隐列，剔除纯 UI 的操作列）。
 * 仅在 RevoGrid 就绪时可用（降级 NDataTable 路径不展示该按钮，见 :show-export）。
 * 文件导入无内置能力，仍走自建 DeptImportModal（后端接口）。
 */
function handleExportCsv() {
  deptTableRef.value?.exportCsv(`${$t('page.system.dept.title')}_${Date.now()}`);
}

async function handleDelete(deptId: CommonType.IdType) {
  // request
  const { error } = await fetchBatchDeleteDept([deptId]);
  if (error) return;
  onDeleted();
}

function edit(deptId: CommonType.IdType) {
  handleEdit(deptId);
}

function addInRow(row: Api.System.Dept) {
  editingData.value = jsonClone(row);
  handleAdd();
}
</script>

<template>
  <div class="min-h-500px flex-col-stretch gap-16px overflow-hidden lt-sm:overflow-auto">
    <!--
      20261016：参考 /system/role 的处理——搜索条件不再是表格上方一张独立的大卡片，
      而是嵌入列表卡片头部左侧（标题 → 筛选行紧随其后），右侧 #header-extra 仍是操作按钮组。
      外层 flex-nowrap + min-w-0：标题/筛选/操作按钮强制同一行，空间不足时筛选区可横向收缩。
    -->
    <NCard :bordered="false" size="small" class="card-wrapper sm:flex-1-hidden">
      <template #header>
        <div class="min-w-0 flex flex-nowrap items-center gap-x-12px">
          <span class="whitespace-nowrap text-16px font-medium">{{ $t('page.system.dept.title') }}</span>
          <DeptFilters v-model="searchParams" @search="getData" @reset="getData" />
        </div>
      </template>
      <template #header-extra>
        <!-- 本卡片头部场景：右侧操作按钮组禁止内部折行，保证与标题/筛选/搜索同一行 -->
        <div class="header-ops-nowrap">
          <TableHeaderOperation
            v-model:columns="columnChecks"
            :loading="loading"
            :show-add="hasAuth('system:dept:add')"
            :show-delete="false"
            :show-export="!!rgModule"
            @add="handleAdd"
            @refresh="getData"
            @export="handleExportCsv"
          >
            <template #prefix>
              <NButton v-if="!isCollapse" :disabled="!data.length" size="small" @click="expandAll">
                <template #icon>
                  <NIcon aria-hidden="true"><i class="i-quill-expand" /></NIcon>
                </template>
                {{ $t('page.system.dept.expandAll') }}
              </NButton>
              <NButton v-if="isCollapse" :disabled="!data.length" size="small" @click="collapseAll">
                <template #icon>
                  <NIcon aria-hidden="true"><i class="i-quill-collapse" /></NIcon>
                </template>
                {{ $t('page.system.dept.collapseAll') }}
              </NButton>
            </template>
            <template #suffix>
              <NButton v-if="hasAuth('system:dept:import')" size="small" @click="openImportModal">
                <template #icon>
                  <NIcon aria-hidden="true"><i class="i-material-symbols-upload" /></NIcon>
                </template>
                {{ $t('common.import') }}
              </NButton>
            </template>
          </TableHeaderOperation>
        </div>
      </template>
      <!-- RevoGrid 就绪后用 RevoGrid 渲染部门树（行为与下方降级表格完全一致） -->
      <DeptRevoTable
        v-if="rgModule"
        ref="deptTableRef"
        v-model:expanded-row-keys="expandedRowKeys"
        :rg="rgModule"
        :columns="columns"
        :data="data"
        :loading="loading"
      />
      <!-- 降级路径：模块未加载完成或加载失败时，仍用原 NDataTable，保证页面功能不受影响 -->
      <NDataTable
        v-else
        v-model:expanded-row-keys="expandedRowKeys"
        :columns="columns"
        :data="data"
        size="small"
        :flex-height="!appStore.isMobile"
        :scroll-x="scrollX"
        :loading="loading"
        :row-key="row => row.deptId"
        class="sm:h-full"
      />
      <DeptOperateDrawer
        v-model:visible="drawerVisible"
        :operate-type="operateType"
        :row-data="editingData"
        @submitted="getData"
      />
      <DeptImportModal v-model:visible="importModalVisible" @submitted="handleImportSuccess" />
    </NCard>
  </div>
</template>

<style scoped>
/* 右侧操作按钮组(TableHeaderOperation 内部是 NSpace，默认 flex-wrap:wrap)
   在头部空间紧张时会内部折行成两排，破坏「标题/筛选/搜索/操作按钮同一行」。
   这里仅对本页面的按钮组强制单行；整行超宽时由页面自身的横向滚动兜底。 */
.header-ops-nowrap :deep(.n-space) {
  flex-wrap: nowrap;
}
</style>
