<script setup lang="ts">
/**
 * CRM 列表统一工具栏
 *
 * 20261026-chenweihua：原型的每个列表页工具栏都是同一套骨架 ——
 * 「添加（主按钮）/ 导入 / 导出⌄ / <领域动作> / 批量编辑 / 跟进模式 / 排序⌄ / 列表⌄」。
 * 三十来个列表页各写一遍，漏一个按钮就是「这个页面少了导入」这种不一致，
 * 所以把工具栏收敛到这一个组件，各页只提供领域动作。
 *
 * 20261026-chenweihua：「跟进模式」是客户列表原型里的开关 ——
 * 「当对列表客户写跟进时，会自动将刚刚写过跟进的客户排到最后」。
 * 它只对有跟进动作的页面有意义，所以做成可选开关而不是默认显示。
 */
import { computed, onMounted } from 'vue';
import { NButton, NSpace, NText, NTooltip } from 'naive-ui';
import type { CrmColumnDef, CrmColumnState } from '@/views/crms/utils/column';
import type { CrmExportTaskColumn } from '@/types/api/crms';
import { crmImportModuleName, crmImportUnsupportedHint, isCrmImportSupported, useCrmImportSupport } from './importWizard';
import CrmColumnSetting from './CrmColumnSetting.vue';
import CrmExportDropdown from './CrmExportDropdown.vue';
import CrmSortPopover from './CrmSortPopover.vue';
import CrmViewSwitch from './CrmViewSwitch.vue';
import type { CrmSortField, CrmSortState } from './CrmSortPopover.vue';
import type { CrmViewMode } from './CrmViewSwitch.vue';

interface Props {
  /** 模块名（后端据此选导出器） */
  module: string;
  /** 列表名（列设置本地存储 key 的一部分；同一模块多张列表时区分） */
  list?: string;
  /** 当前列表的筛选条件，原样传给后端当导出范围 */
  query?: Record<string, unknown>;
  /** 导出列（页面上当前可见的列） */
  exportColumns?: CrmExportTaskColumn[];
  /** 导出文件名前缀 */
  exportFileName?: string;
  /** 可排序字段 */
  sortFields?: CrmSortField[];
  /** 可配置列（列设置用） */
  columnDefs?: CrmColumnDef[];
  /** 默认显示的列 */
  defaultColumnKeys?: string[];
  /** 是否显示「添加」 */
  showAdd?: boolean;
  /** 是否显示「导入」 */
  showImport?: boolean;
  /**
   * 是否显示「导出」下拉。
   *
   * 20261027-chenweihua：原型的导出按钮是**下拉菜单**（下载全部 / 下载所选、
   * 当前分类 / 选中数据），触发器由页面自己画，本组件只提供默认的「导出」按钮形态。
   * 需要自定义触发器时把这里关掉，页面自己用 NDropdown + CrmExportDropdown。
   */
  showExport?: boolean;
  /** 是否显示「批量编辑」 */
  showBatchEdit?: boolean;
  /** 是否显示「跟进模式」 */
  showFollowMode?: boolean;
  /** 是否显示「排序」 */
  showSort?: boolean;
  /** 是否显示列设置 */
  showColumnSetting?: boolean;
  /**
   * 列设置面板的标题。
   *
   * 20261029-chenweihua：客户列表的原型把这个面板叫「自定义显示列项」，
   * 其他页叫「列设置」—— 同一套面板，按页面传标题。
   */
  columnSettingTitle?: string;
  /** 列设置面板里的约束说明（原文照抄） */
  columnSettingNote?: string;
  /** 列设置面板是否给每行加「正序排序 / 倒序排序」 */
  columnSettingSortable?: boolean;
  /** 是否显示列表/卡片视图切换 */
  showViewSwitch?: boolean;
  /** 批量动作是否可用（未勾选任何行时禁用） */
  batchDisabled?: boolean;
  /** 跟进模式是否开启 */
  followMode?: boolean;
  /** 排序状态（父组件持有，才能拿去做前端排序） */
  sortState?: CrmSortState;
  /** 列设置状态 */
  columnState?: CrmColumnState;
  /** 视图模式 */
  viewMode?: CrmViewMode;
}

const props = withDefaults(defineProps<Props>(), {
  list: 'list',
  showAdd: true,
  showImport: true,
  showExport: true,
  showBatchEdit: true,
  showFollowMode: false,
  showSort: true,
  showColumnSetting: true,
  columnSettingTitle: '列设置',
  columnSettingNote: '',
  columnSettingSortable: false,
  // 20261027-chenweihua：原型所有列表页的工具栏右段只有「排序 / 列表」，
  // 没有列表/卡片视图切换 —— 默认关掉，需要的页面显式打开。
  showViewSwitch: false,
  batchDisabled: true,
  followMode: false
});

/**
 * 20261027-chenweihua：排序 / 列设置 / 视图模式这三个状态用**显式 props + emits**，
 * 不用 defineModel —— defineModel 在 required:false 时事件载荷是 `T | undefined`，
 * 页面侧 `v => (sortState = v)` 会把 undefined 写进状态里（类型也报不通过）。
 * 这里把载荷类型定死成非可选，页面侧才能直接赋值。
 */
const emit = defineEmits<{
  add: [];
  import: [];
  batchEdit: [];
  followMode: [];
  'update:sortState': [value: CrmSortState];
  'update:columnState': [value: CrmColumnState];
  'update:viewMode': [value: CrmViewMode];
}>();

/** 排序状态的兜底值（模块级常量，引用稳定，不会每次渲染造新对象） */
const EMPTY_SORT_STATE: CrmSortState = { field: '', order: 'asc' };
/** 列设置状态的兜底值 */
const EMPTY_COLUMN_STATE: CrmColumnState = { visible: [], order: [] };
/** 视图模式的兜底值 */
const EMPTY_VIEW_MODE: CrmViewMode = 'list';

/**
 * 列设置回写。
 *
 * 20261027-chenweihua：列设置面板还兼容旧的「只有勾选集合」形态（string[]），
 * 工具栏这一层只认新的 CrmColumnState（勾选集合 + 列顺序），旧形态直接忽略。
 */
function onColumnStateChange(value: string[] | CrmColumnState): void {
  if (Array.isArray(value)) return;
  emit('update:columnState', value);
}

/**
 * 「导入」按钮是否可用（BP-06）。
 *
 * 20261102-chenweihua：未接入批量导入的域，**按钮直接禁用并写清原因** ——
 * 按钮照常可点、点进去只得到一句「尚未接入」，那是个死入口，
 * 用户已经白点了一次。
 *
 * <p>清单由后端声明（`GET /crm/import/modules`），前端取一次并缓存；
 * **取不到清单时不禁用** —— 宁可让用户点进去看到向导的说明，
 * 也不要给一个永远点不动的按钮。
 *
 * <p>20261103-chenweihua：补上「**清单还在取**」这一态 ——
 * 原来「还在取」和「取失败」都是 modules === null，按钮一律让点，
 * 于是页面刚打开、手快点一下的时候就会撞上「该模块的批量导入尚未接入」，
 * 在后端留下一条 ERROR 日志。现在 loading 期间按钮转圈且不可点。
 */
const { modules: importModules, state: importModulesState, load: loadImportModules } = useCrmImportSupport();
/** 清单还在飞 ⇒ 按钮先别让点 */
const importLoading = computed(() => importModulesState.value === 'loading');
const importSupported = computed(() => {
  if (importLoading.value) return false;
  return isCrmImportSupported(props.module, importModules.value);
});
const importHint = computed(() => crmImportUnsupportedHint(crmImportModuleName(props.module, importModules.value)));

onMounted(() => {
  loadImportModules().catch(() => undefined);
});
</script>

<template>
  <div class="crm-list-toolbar">
    <NSpace :size="8" align="center" :wrap="true">
      <NButton v-if="props.showAdd" type="primary" @click="emit('add')">添加</NButton>

      <!-- 20261103-chenweihua：清单还在取时（importLoading）既不显示 tooltip，
           也不让点 —— 此时还不知道这个模块支不支持导入，
           显示「尚未接入」是**假消息**（清单取失败时才会是那样）。 -->
      <NTooltip v-if="props.showImport" :disabled="importSupported || importLoading" trigger="hover">
        <template #trigger>
          <span class="crm-list-toolbar__import">
            <NButton :disabled="!importSupported" :loading="importLoading" @click="emit('import')">导入</NButton>
          </span>
        </template>
        {{ importHint }}
      </NTooltip>

      <CrmExportDropdown
        v-if="props.showExport"
        :module="props.module"
        :query="props.query"
        :columns="props.exportColumns"
        :file-name="props.exportFileName"
      />

      <!-- 领域动作（新建任务 / 转移 / 移入公海 / 合并…）由各页自己给 -->
      <slot name="actions" />

      <NButton v-if="props.showBatchEdit" :disabled="props.batchDisabled" @click="emit('batchEdit')">批量编辑</NButton>

      <NTooltip v-if="props.showFollowMode">
        <template #trigger>
          <NButton :type="props.followMode ? 'primary' : 'default'" @click="emit('followMode')">
            <template #icon>
              <span>✎</span>
            </template>
            跟进模式
          </NButton>
        </template>
        当对列表客户写跟进时，会自动将刚刚写过跟进的客户排到最后
      </NTooltip>

      <NText depth="3" class="crm-list-toolbar__tip">
        <slot name="tip" />
      </NText>
    </NSpace>

    <!--
      20261027-chenweihua：原型的工具栏是「左操作区 + 右操作区」两段，
      右段是「排序 / 列表⌄」（列表即列设置，Axure 注释里写的是「表格自定义列头组件」）。
      早先把它们排在左段后面，视觉上与原型差一截，这里改成两端对齐。
    -->
    <NSpace :size="8" align="center" :wrap="true">
      <CrmSortPopover
        v-if="props.showSort && props.sortFields?.length && props.sortState"
        :model-value="props.sortState ?? EMPTY_SORT_STATE"
        :fields="props.sortFields"
        @update:model-value="emit('update:sortState', $event)"
      />

      <CrmColumnSetting
        v-if="props.showColumnSetting && props.columnDefs?.length && props.columnState"
        :model-value="props.columnState ?? EMPTY_COLUMN_STATE"
        :module="props.module"
        :list="props.list ?? 'list'"
        :columns="props.columnDefs"
        :default-keys="props.defaultColumnKeys ?? []"
        :title="props.columnSettingTitle"
        :note="props.columnSettingNote"
        :sortable="props.columnSettingSortable"
        @update:model-value="onColumnStateChange"
      >
        <template #trigger>
          <NButton size="small">
            列表
            <template #icon>
              <span>▾</span>
            </template>
          </NButton>
        </template>
      </CrmColumnSetting>

      <CrmViewSwitch
        v-if="props.showViewSwitch && props.viewMode"
        :model-value="props.viewMode ?? EMPTY_VIEW_MODE"
        @update:model-value="emit('update:viewMode', $event)"
      />

      <slot name="extra" />
    </NSpace>
  </div>
</template>

<style scoped>
.crm-list-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin: 12px 0;
  flex-wrap: wrap;
}

.crm-list-toolbar__tip:empty {
  display: none;
}

/* 20261102-chenweihua（BP-06）：导入按钮外面套了一层 span（NTooltip 的 trigger）——
   禁用的 button 不派发鼠标事件，tooltip 挂不上去；span 兜住 hover。
   用 inline-flex 是为了不撑开工具栏的行高。 */
.crm-list-toolbar__import {
  display: inline-flex;
}
</style>
