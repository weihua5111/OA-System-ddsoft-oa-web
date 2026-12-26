<script setup lang="ts">
// 20261113-chenweihua：伙伴主数据列表（演示核心 CRUD，决策 D4 临时演示层）。
import { type ComponentPublicInstance, computed, h, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { type DataTableColumns, NButton, NGi, NGrid, NPopconfirm, NSpace } from 'naive-ui';
import {
  type Grade,
  type Partner,
  type PartnerStatus,
  type RoleType,
  db,
  removePartners,
  removeView,
  saveView,
  savedViews,
  setPartnerStatus
} from './demo/store';
import { exportPartnersXlsx, importPartnersFile } from './demo/partner-io';
import { type PvStatTone, gradeLabel, roleLabel, statusLabel } from './demo/theme';
import PvBadge from './components/PvBadge.vue';
import PvPage from './components/PvPage.vue';
import PvPartnerFormModal from './components/PvPartnerFormModal.vue';
import PvSearchBar from './components/PvSearchBar.vue';
import PvStatCard from './components/PvStatCard.vue';
// 20261226-chenweihua：每页条数按表格可用高度自适应，行填满一屏再翻页
import { useFitPageSize } from './components/useFitPageSize';

// 20261114-chenweihua：文件名 list.vue 是单词，ESLint 要求组件名多词；按「模块 + 页面」口径显式声明。
defineOptions({ name: 'PartnerList' });

const route = useRoute();
const router = useRouter();
const keyword = ref((route.query.keyword as string) || '');
const roleFilter = ref<string | null>((route.query.role as string) || null);
const statusFilter = ref<string | null>(null);
const gradeFilter = ref<string | null>(null);
const checked = ref<string[]>([]);
const modalShow = ref(false);
const editing = ref<Partner | null>(null);
const viewName = ref('');

// 下拉选项的值必须收窄到 Partner 的联合类型，否则表单值无法直接写回伙伴档案。
const roleOptions = (Object.keys(roleLabel) as RoleType[]).map(k => ({ label: roleLabel[k], value: k }));
const statusOptions = (Object.keys(statusLabel) as PartnerStatus[]).map(k => ({ label: statusLabel[k], value: k }));
const gradeOptions = (Object.keys(gradeLabel) as Grade[]).map(k => ({ label: gradeLabel[k], value: k }));

/*
  20261113-chenweihua：角色/状态/等级三个下拉收进检索条的折叠区。
  条件值仍由本页的三个 ref 持有（路由 query 要回填 roleFilter），PvSearchBar 只负责回写，
  所以这里传「定义 + 当前值」两个只读快照，不在组件里存副本。
*/
const filterDefs = [
  { key: 'role', label: '角色', options: roleOptions },
  { key: 'status', label: '状态', options: statusOptions },
  { key: 'grade', label: '等级', options: gradeOptions }
];
const filterValues = computed(() => ({
  role: roleFilter.value,
  status: statusFilter.value,
  grade: gradeFilter.value
}));
function onFilterChange(key: string, value: string | null): void {
  if (key === 'role') roleFilter.value = value;
  else if (key === 'status') statusFilter.value = value;
  else gradeFilter.value = value;
}
/** 检索条「重置」：关键词与三个下拉一起清空 */
function resetAll(): void {
  keyword.value = '';
  roleFilter.value = null;
  statusFilter.value = null;
  gradeFilter.value = null;
}

const filtered = computed(() =>
  db.partners.filter(p => {
    if (
      keyword.value &&
      !`${p.name}${p.shortName}${p.creditCode}${p.legalPerson}`.toLowerCase().includes(keyword.value.toLowerCase())
    )
      return false;
    if (roleFilter.value && !p.roles.some(r => r.type === roleFilter.value)) return false;
    if (statusFilter.value && p.status !== statusFilter.value) return false;
    if (gradeFilter.value && !p.roles.some(r => r.grade === gradeFilter.value)) return false;
    return true;
  })
);

const pagination = reactive({
  page: 1,
  pageSize: 10,
  showSizePicker: true,
  pageSizes: [10, 20, 50],
  prefix: (info: { itemCount?: number }) => `共 ${info.itemCount ?? 0} 家`
});
watch([keyword, roleFilter, statusFilter, gradeFilter], () => {
  pagination.page = 1;
});
// 20261226-chenweihua：每页条数按表格可用高度自适应，行填满一屏再翻页（兜底 10 条，写回 pagination.pageSize）
const { setTable: setTableRaw } = useFitPageSize({ fallback: 10, count: () => filtered.value.length, pagination });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

// 20261115-chenweihua：新建/编辑表单已抽到 PvPartnerFormModal，本页只负责「打开哪个对象」。
function openCreate(): void {
  editing.value = null;
  modalShow.value = true;
}
function openEdit(p: Partner): void {
  editing.value = p;
  modalShow.value = true;
}
function bulkDelete(): void {
  removePartners([...checked.value]);
  checked.value = [];
}
function bulkFreeze(): void {
  checked.value.forEach(id => setPartnerStatus(id, 'frozen', '批量冻结'));
  checked.value = [];
}
function applyView(v: { role: string; status: string; keyword: string }): void {
  roleFilter.value = v.role || null;
  statusFilter.value = v.status || null;
  keyword.value = v.keyword;
}
function doSaveView(): void {
  if (viewName.value.trim()) {
    saveView({
      name: viewName.value.trim(),
      role: roleFilter.value ?? '',
      status: statusFilter.value ?? '',
      keyword: keyword.value
    });
    viewName.value = '';
  }
}

const fileInput = ref<HTMLInputElement | null>(null);
/** 20261115-chenweihua：导出实现已抽到 demo/partner-io.ts，本页只负责触发 */
async function exportXlsx(): Promise<void> {
  await exportPartnersXlsx(filtered.value);
}
function triggerImport(): void {
  fileInput.value?.click();
}
/** 20261115-chenweihua：解析与查重已抽到 demo/partner-io.ts，本页只负责取文件与清空 input */
async function onImportFile(e: Event): Promise<void> {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  await importPartnersFile(file);
  input.value = '';
}

const columns: DataTableColumns<Partner> = [
  { type: 'selection' },
  {
    title: '伙伴',
    key: 'name',
    minWidth: 260,
    sorter: (a, b) => a.name.localeCompare(b.name),
    render: p =>
      // 20261115-chenweihua：整格（头像 + 名称 + 编号）可点，与行内「查看」同跳 360 档案页；
      // 点击只挂外层 div，名称/编号上的点击冒泡上来即可，不必逐元素绑。
      h(
        'div',
        {
          class: 'cell-partner',
          title: `${p.name}\n点击查看 360 档案`,
          onClick: () => router.push(`/partner/detail/${p.id}`)
        },
        [
          h('div', { class: 'cp-avatar', style: { background: avatarColor(p.id) } }, p.shortName.slice(0, 1)),
          h('div', { class: 'cp-text' }, [
            h('strong', { class: 'cp-name' }, p.name),
            h('span', { title: p.creditCode || '无信用代码' }, `${p.partnerNo} · ${p.creditCode || '无信用代码'}`)
          ])
        ]
      )
  },
  {
    title: '角色',
    key: 'roles',
    minWidth: 160,
    render: p => h(NSpace, { size: 4, wrap: true }, () => p.roles.map(r => h(PvBadge, { kind: 'role', value: r.type })))
  },
  { title: '等级', key: 'grade', width: 100, render: p => h(PvBadge, { kind: 'grade', value: bestGrade(p) }) },
  { title: '状态', key: 'status', width: 100, render: p => h(PvBadge, { kind: 'status', value: p.status }) },
  {
    title: '行业 / 地区',
    key: 'industry',
    minWidth: 140,
    render: p => h('div', { class: 'cell-sub' }, [h('span', p.industry), h('em', `${p.province}·${p.city}`)])
  },
  {
    title: '年度合作额(万)',
    key: 'annualAmount',
    width: 140,
    sorter: (a, b) => a.annualAmount - b.annualAmount,
    render: p => h('span', { class: 'cell-num' }, p.annualAmount.toLocaleString())
  },
  {
    title: '风险',
    key: 'riskScore',
    width: 90,
    sorter: (a, b) => a.riskScore - b.riskScore,
    render: p =>
      h(
        'span',
        {
          class: 'risk-pill',
          style: { color: riskColor(p.riskScore) }
        },
        p.riskScore
      )
  },
  { title: '负责人', key: 'ownerName', width: 100, render: p => h('span', { class: 'cell-sub' }, p.ownerName) },
  {
    title: '操作',
    key: 'actions',
    width: 150,
    fixed: 'right',
    render: p =>
      h(NSpace, { size: 4 }, () => [
        h(
          NButton,
          {
            size: 'tiny',
            quaternary: true,
            type: 'primary',
            // 20261113-chenweihua：「查看」直接进 360 档案页（原来先弹全屏速览，多数时候还要再点一次才到详情）。
            // 20261115-chenweihua：左侧「伙伴」整格点击也改为同跳档案页，两处入口一致。
            onClick: () => router.push(`/partner/detail/${p.id}`)
          },
          () => '查看'
        ),
        h(NButton, { size: 'tiny', quaternary: true, onClick: () => openEdit(p) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removePartners([p.id]) },
          {
            trigger: () => h(NButton, { size: 'tiny', quaternary: true, type: 'error' }, () => '删除'),
            default: () => `确认删除「${p.shortName}」？可在提示中撤销。`
          }
        )
      ])
  }
];
/** 风险分配色：≥60 红、≥35 橙、其余绿（与伙伴档案页风险分口径一致） */
function riskColor(score: number): string {
  if (score >= 60) return '#D64545';
  if (score >= 35) return '#E0A030';
  return '#2FA36B';
}
function bestGrade(p: Partner): string {
  const order = ['A', 'B', 'C', 'D', 'E'];
  return [...p.roles].sort((a, b) => order.indexOf(a.grade) - order.indexOf(b.grade))[0]?.grade ?? 'C';
}
/*
  20261226-chenweihua：页头下的等级统计卡片——每家企业取最高等级（与表格「等级」列 bestGrade 同口径），
  A~E 五档各一张卡，颜色沿用等级配色：A 金（primary）、B 绿（success）、C 蓝（info）、D 橙（warning）、E 红（danger）。
*/
const gradeCards = computed(() => {
  const counts: Record<string, number> = {};
  db.partners.forEach(p => {
    const g = bestGrade(p);
    counts[g] = (counts[g] ?? 0) + 1;
  });
  const meta: { grade: Grade; icon: string; tone: PvStatTone }[] = [
    { grade: 'A', icon: 'mdi:star-circle-outline', tone: 'primary' },
    { grade: 'B', icon: 'mdi:medal-outline', tone: 'success' },
    { grade: 'C', icon: 'mdi:check-circle-outline', tone: 'info' },
    { grade: 'D', icon: 'mdi:alert-circle-outline', tone: 'warning' },
    { grade: 'E', icon: 'mdi:close-circle-outline', tone: 'danger' }
  ];
  return meta.map(m => ({
    label: gradeLabel[m.grade],
    value: counts[m.grade] ?? 0,
    icon: m.icon,
    tone: m.tone
  }));
});
function avatarColor(id: string): string {
  const colors = ['#1F7A6D', '#2F6BFF', '#E0A030', '#B8418F', '#2FA36B', '#5E8B86'];
  return colors[id.charCodeAt(id.length - 1) % colors.length];
}
</script>

<template>
  <PvPage
    title="伙伴主数据"
    desc="一企一档 · 统一社会信用代码唯一 · 多角色并存。支持搜索、筛选、排序、批量操作与撤销。"
  >
    <template #nav>
      <PvSearchBar
        :keyword="keyword"
        placeholder="搜索名称 / 信用代码 / 法人"
        keyword-width="260px"
        :filters="filterDefs"
        :values="filterValues"
        @update:keyword="(v: string) => (keyword = v)"
        @filter="onFilterChange"
        @reset="resetAll"
      >
        <!--
          页头那排操作整体挪到检索条行尾：省掉一行高度，首屏能多看几行表格。
          20261113-chenweihua：这一排控件统一用默认 medium 尺寸（不写 size），高度跟
          关键词输入框同为主题的高度令牌，天然对齐；整域控件高度已在 partner-shell 压到 30px。
        -->
        <template #actions>
          <NInput
            :value="viewName"
            placeholder="命名视图"
            class="view-name-input"
            @update:value="(v: unknown) => (viewName = v as string)"
          />
          <NButton @click="doSaveView">保存</NButton>
          <NDropdown
            trigger="click"
            :options="savedViews.map(v => ({ label: v.name, key: v.id }))"
            @select="
              (k: string) => {
                const v = savedViews.find(x => x.id === k);
                if (v) applyView(v);
              }
            "
          >
            <NButton>保存的视图</NButton>
          </NDropdown>
          <NButton @click="exportXlsx">导出</NButton>
          <NButton @click="triggerImport">导入</NButton>
          <input ref="fileInput" type="file" accept=".xlsx,.csv" class="file-input" @change="onImportFile" />
          <NButton type="primary" @click="openCreate">＋ 新建伙伴</NButton>
        </template>
      </PvSearchBar>
    </template>

    <!-- 20261226-chenweihua：页头下的等级分布统计卡片（口径：每家企业取最高等级），宽度默认撑满内容区 -->
    <NGrid cols="1 s:2 m:3 l:5" :x-gap="12" :y-gap="12" responsive="screen">
      <NGi v-for="k in gradeCards" :key="k.label">
        <PvStatCard :label="k.label" :value="k.value" :icon="k.icon" :tone="k.tone" />
      </NGi>
    </NGrid>

    <Transition name="bulk">
      <div v-if="checked.length" class="bulk-bar">
        <span>
          已选
          <strong>{{ checked.length }}</strong>
          家
        </span>
        <NButton size="small" type="warning" @click="bulkFreeze">批量冻结</NButton>
        <NPopconfirm @positive-click="bulkDelete">
          <template #trigger><NButton size="small" type="error">批量删除</NButton></template>
          确认删除所选伙伴？可撤销。
        </NPopconfirm>
        <NButton size="small" quaternary @click="checked = []">取消选择</NButton>
      </div>
    </Transition>

    <!--
 20261117-mavis：移除 remote——:data 是客户端 filtered 全量数组，remote 会禁用表格内部分片，
         导致全部行一次性渲染而分页脚注 itemCount 失真（曾出现「共 10 家」却显示 25 行）。
         客户端分页由 NDataTable 按 pageSize 自动切片并据 data.length 计算 itemCount。
-->
    <NDataTable
      :ref="setTable"
      :checked-row-keys="checked"
      :columns="columns"
      :data="filtered"
      :pagination="pagination"
      :row-key="(r: Partner) => r.id"
      :bordered="false"
      size="small"
      :max-height="560"
      @update:checked-row-keys="(v: unknown) => (checked = v as string[])"
    />
    <div class="view-chips">
      <NTag
        v-for="v in savedViews"
        :key="v.id"
        closable
        size="small"
        :bordered="false"
        @close="removeView(v.id)"
        @click="applyView(v)"
      >
        {{ v.name }}
      </NTag>
    </div>

    <!--
      20261115-chenweihua：伙伴速览弹框原本在这里，但它的开关 drawerId 从未被赋过非空值（表格「查看」直接进 360 档案页），
      属于不可达的死代码，已连同 .dw-* 样式一起删除；新建/编辑表单抽到 PvPartnerFormModal。
    -->
    <PvPartnerFormModal :show="modalShow" :partner="editing" @update:show="(v: boolean) => (modalShow = v)" />
  </PvPage>
</template>

<style scoped>
/* 20261114-chenweihua：命名视图输入框宽度、文件选择框隐藏，
   原来写在模板的静态 style 上（vue/no-static-inline-styles 会报），提到类里。 */
.view-name-input {
  width: 130px;
}
.file-input {
  display: none;
}
.bulk-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  background: rgb(var(--warning-color) / 0.12);
  border: 1px solid rgb(var(--warning-color) / 0.3);
  border-radius: var(--pv-radius);
  padding: 8px 16px;
  font-size: 13px;
  color: var(--pv-warning);
}
.bulk-enter-active,
.bulk-leave-active {
  transition:
    border-color 0.2s,
    background-color 0.2s;
}
.bulk-enter-from,
.bulk-leave-to {
  opacity: 0;
}
.view-chips {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.view-chips .n-tag {
  cursor: pointer;
}
:deep(.cell-partner) {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  /* 20261115-chenweihua：整格都是档案页入口，手型挂整格 */
  cursor: pointer;
}
:deep(.cp-avatar) {
  width: 28px;
  height: 28px;
  border-radius: 4px;
  color: #fff;
  display: grid;
  place-items: center;
  font-weight: 600;
  font-size: 13px;
  flex: 0 0 auto;
}
:deep(.cp-text) {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
:deep(.cp-text strong) {
  font-size: 13px;
  color: var(--pv-text);
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/*
  20261115-chenweihua：hover 主色仍只落在企业名上（整格变色太吵）；
  选择器带 .cell-partner 前缀提权，压过 .cp-text strong 的基础色。
*/
:deep(.cell-partner:hover .cp-name) {
  color: var(--pv-primary);
}
:deep(.cp-text span) {
  font-size: 11px;
  color: var(--pv-faint);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
:deep(.cell-sub) {
  display: flex;
  flex-direction: column;
  font-size: 13px;
  color: var(--pv-text-2);
}
:deep(.cell-sub em) {
  font-style: normal;
  font-size: 11px;
  color: var(--pv-faint);
}
:deep(.cell-num) {
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
:deep(.risk-pill) {
  font-weight: 600;
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}
</style>
