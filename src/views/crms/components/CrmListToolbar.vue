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
 *
 * 20261103-chenweihua-重做视觉：
 *   ① **图标换成真图标**：原来用 ⇩ / ⇅ / ☰ / ▦ / ✎ / ▾ 这些 Unicode 符号当图标，
 *      它们与按钮文字不同粗细、不同光学大小，在 13px 正文下一排按钮里像贴上去的贴纸。
 *      改用项目已有的 UnoCSS 图标（i-lucide-*，lucide 图标集已在 uno.config.ts 登记）。
 *   ② **按钮分三级**：主操作（添加）> 次操作（导入 / 导出）> 批量操作（批量编辑 / 跟进模式）。
 *      批量操作原来也是 default 按钮，一排下来 6 个等重按钮全在抢视线。
 *   ③ **禁用态不再是一块灰砖**：没勾选行时「转移客户 / 移入公海 / 合并客户 / 批量编辑」
 *      全是禁用的实心灰按钮，四块灰砖压在工具栏上。改成描边幽灵态。
 *   ④ **「已选 N 条 / 共 M 条」改成统计药丸**：原来是一段裸灰文字夹在按钮中间，
 *      读不出是状态还是说明。
 */
import { computed, onMounted } from 'vue';
import { NButton, NSpace, NText, NTooltip } from 'naive-ui';
import type { CrmColumnDef, CrmColumnState } from '@/views/crms/utils/column';
import type { CrmExportTaskColumn } from '@/types/api/crms';
import {
  crmImportModuleName,
  crmImportUnsupportedHint,
  isCrmImportSupported,
  useCrmImportSupport
} from './importWizard';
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
  <div class="crm-toolbar-row crm-list-toolbar">
    <NSpace :size="8" align="center" :wrap="true" class="crm-list-toolbar__group">
      <NButton v-if="props.showAdd" type="primary" @click="emit('add')">
        <template #icon>
          <i class="i-lucide-plus" />
        </template>
        添加
      </NButton>

      <!--
 20261103-chenweihua：清单还在取时（importLoading）既不显示 tooltip，
           也不让点 —— 此时还不知道这个模块支不支持导入，
           显示「尚未接入」是**假消息**（清单取失败时才会是那样）。 
-->
      <NTooltip v-if="props.showImport" :disabled="importSupported || importLoading" trigger="hover">
        <template #trigger>
          <span class="crm-list-toolbar__import">
            <NButton :disabled="!importSupported" :loading="importLoading" @click="emit('import')">
              <template #icon>
                <i class="i-lucide-file-up" />
              </template>
              导入
            </NButton>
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

      <!--
 20261103-chenweihua：主操作（新增/导入/导出）与批量操作之间加一条竖分隔线，
           让「这排按钮里哪些要勾了行才能用」一眼可分。 
-->
      <span class="crm-list-toolbar__divider" aria-hidden="true" />

      <!-- 领域动作（新建任务 / 转移 / 移入公海 / 合并…）由各页自己给 -->
      <slot name="actions" />

      <NButton v-if="props.showBatchEdit" tertiary :disabled="props.batchDisabled" @click="emit('batchEdit')">
        批量编辑
      </NButton>

      <NTooltip v-if="props.showFollowMode">
        <template #trigger>
          <NButton tertiary :type="props.followMode ? 'primary' : 'default'" @click="emit('followMode')">
            <template #icon>
              <i class="i-lucide-pen-line" />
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
    <NSpace :size="8" align="center" :wrap="true" class="crm-list-toolbar__group">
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
          <!--
 20261103-chenweihua：文案仍用原型的「列表」——
               原型里这个按钮就是列设置入口（Axure 注释写的是「表格自定义列头组件」），
               复刻口径要求照抄原型原文，不能因为「列设置」更清楚就改文案。
               只把 ▾ 这个字符换成真图标。 
-->
          <NButton size="small" tertiary>
            列表
            <template #icon>
              <i class="i-lucide-chevron-down" />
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
.crm-list-toolbar__group {
  min-width: 0;
}

/**
 * 右操作组靠右。
 *
 * 20261103-chenweihua：工具栏空间不够换行时，右组会掉到第二行并贴到左边
 * （flex 换行后每行各自按 justify-content 排布，第二行只有一个元素就贴左了）。
 * margin-left:auto 让它无论在第几行都保持靠右。
 */
.crm-list-toolbar__group:last-child {
  margin-left: auto;
}

.crm-list-toolbar__tip:empty {
  display: none;
}

/**
 * 统计药丸：「已选 N 条 / 共 M 条」。
 *
 * 原来是裸灰文字，夹在按钮中间读不出是状态还是说明；
 * 做成一枚淡底小药丸，状态感就出来了。
 */
.crm-list-toolbar__tip {
  display: inline-flex;
  align-items: center;
  height: 24px;
  padding: 0 8px;
  border-radius: var(--crm-radius-tag);
  background: var(--crm-surface-sunken);
  font-size: var(--crm-font-caption-size);
  line-height: var(--crm-font-caption-line);
  white-space: nowrap;
}

/* 20261103-chenweihua：主操作与批量操作之间的竖分隔线。
   1px 实线在 32px 高的按钮中间会显得重，改用 0.5px 发丝 + 上下留白。 */
.crm-list-toolbar__divider {
  width: 1px;
  height: 16px;
  margin: 0 4px;
  background: var(--crm-hairline);
  flex-shrink: 0;
}

/* 20261102-chenweihua（BP-06）：导入按钮外面套了一层 span（NTooltip 的 trigger）——
   禁用的 button 不派发鼠标事件，tooltip 挂不上去；span 兜住 hover。
   用 inline-flex 是为了不撑开工具栏的行高。 */
.crm-list-toolbar__import {
  display: inline-flex;
}
</style>
