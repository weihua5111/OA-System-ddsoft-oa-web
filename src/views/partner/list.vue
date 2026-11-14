<script setup lang="ts">
// 20261113-chenweihua：伙伴主数据列表（演示核心 CRUD，决策 D4 临时演示层）。
import { computed, h, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { type DataTableColumns, NButton, NPopconfirm, NSpace } from 'naive-ui';
import ExcelJS from 'exceljs';
import {
  type Grade,
  type Partner,
  type PartnerRole,
  type PartnerStatus,
  type RoleType,
  addPartner,
  db,
  getPartner,
  pushToast,
  removePartners,
  removeView,
  saveView,
  savedViews,
  setPartnerStatus,
  updatePartner
} from './demo/store';
import { gradeLabel, roleLabel, statusLabel } from './demo/theme';
import PvBadge from './components/PvBadge.vue';
import PvPage from './components/PvPage.vue';
import PvSearchBar from './components/PvSearchBar.vue';

// 20261114-chenweihua：文件名 list.vue 是单词，ESLint 要求组件名多词；按「模块 + 页面」口径显式声明。
defineOptions({ name: 'PartnerList' });

const route = useRoute();
const router = useRouter();
const keyword = ref((route.query.keyword as string) || '');
const roleFilter = ref<string | null>((route.query.role as string) || null);
const statusFilter = ref<string | null>(null);
const gradeFilter = ref<string | null>(null);
const checked = ref<string[]>([]);
const drawerId = ref<string | null>(null);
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

const drawerPartner = computed(() => (drawerId.value ? getPartner(drawerId.value) : undefined));
const drawerContacts = computed(() => db.contacts.filter(c => c.partnerId === drawerId.value));
const drawerQuals = computed(() => db.qualifications.filter(q => q.partnerId === drawerId.value));
const drawerFollows = computed(() => db.follows.filter(f => f.partnerId === drawerId.value).slice(0, 4));

const form = reactive({
  name: '',
  shortName: '',
  creditCode: '',
  legalPerson: '',
  industry: '智能制造',
  scale: '中型',
  province: '',
  city: '',
  status: 'potential' as PartnerStatus,
  ownerName: '当前用户',
  deptName: '采购部',
  annualAmount: 0,
  roles: [] as RoleType[],
  tagIds: [] as string[]
});
function openCreate(): void {
  editing.value = null;
  Object.assign(form, {
    name: '',
    shortName: '',
    creditCode: '',
    legalPerson: '',
    industry: '智能制造',
    scale: '中型',
    province: '',
    city: '',
    status: 'potential' as PartnerStatus,
    ownerName: '当前用户',
    deptName: '采购部',
    annualAmount: 0,
    roles: ['supplier'] as RoleType[],
    tagIds: []
  });
  modalShow.value = true;
}
function openEdit(p: Partner): void {
  editing.value = p;
  Object.assign(form, {
    name: p.name,
    shortName: p.shortName,
    creditCode: p.creditCode,
    legalPerson: p.legalPerson,
    industry: p.industry,
    scale: p.scale,
    province: p.province,
    city: p.city,
    status: p.status,
    ownerName: p.ownerName,
    deptName: p.deptName,
    annualAmount: p.annualAmount,
    roles: p.roles.map(r => r.type),
    tagIds: [...p.tagIds]
  });
  modalShow.value = true;
}
function submitForm(): void {
  if (!form.name.trim()) return;
  const roles: PartnerRole[] = form.roles.map(t => ({
    type: t,
    grade: 'C' as const,
    status: 'active' as const,
    qualifiedDate: new Date().toISOString().slice(0, 10)
  }));
  if (editing.value) {
    updatePartner(editing.value.id, {
      ...form,
      roles: editing.value.roles.map(r => ({ ...r, type: r.type })),
      tagIds: [...form.tagIds]
    });
    const p = getPartner(editing.value.id);
    if (p) {
      p.roles = roles.length ? roles : p.roles;
      p.tagIds = [...form.tagIds];
    }
  } else {
    addPartner({ ...form, roles, tagIds: [...form.tagIds] });
  }
  modalShow.value = false;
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
async function exportXlsx(): Promise<void> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('伙伴主数据');
  ws.columns = [
    { header: '伙伴编号', key: 'partnerNo', width: 14 },
    { header: '企业名称', key: 'name', width: 30 },
    { header: '简称', key: 'shortName', width: 12 },
    { header: '统一社会信用代码', key: 'creditCode', width: 24 },
    { header: '法人', key: 'legalPerson', width: 10 },
    { header: '行业', key: 'industry', width: 12 },
    { header: '规模', key: 'scale', width: 8 },
    { header: '省份', key: 'province', width: 8 },
    { header: '城市', key: 'city', width: 8 },
    { header: '状态', key: 'status', width: 10 },
    { header: '负责人', key: 'ownerName', width: 10 },
    { header: '年度合作额(万)', key: 'annualAmount', width: 14 },
    { header: '风险分', key: 'riskScore', width: 8 }
  ];
  filtered.value.forEach(p => ws.addRow({ ...p, status: statusLabel[p.status] ?? p.status }));
  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = '伙伴主数据.xlsx';
  a.click();
  URL.revokeObjectURL(url);
  pushToast('success', `已导出 ${filtered.value.length} 条伙伴`);
}
function triggerImport(): void {
  fileInput.value?.click();
}
async function onImportFile(e: Event): Promise<void> {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  let grid: string[][] = [];
  if (file.name.toLowerCase().endsWith('.csv')) {
    grid = (await file.text())
      .trim()
      .split(/\r?\n/)
      .map(l => l.split(',').map(c => c.trim()));
  } else {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await file.arrayBuffer());
    const ws = wb.worksheets[0];
    if (!ws) {
      pushToast('error', '未找到工作表');
      input.value = '';
      return;
    }
    ws.eachRow(row => {
      const arr: string[] = [];
      row.eachCell({ includeEmpty: true }, (c, i) => {
        arr[i - 1] = String(c.value ?? '').trim();
      });
      grid.push(arr);
    });
  }
  const header = grid[0] ?? [];
  // 表头匹配用 title 命名：h 已被 vue 的 h() 占用，同名会触发 no-shadow。
  const col = (names: string[]) => header.findIndex(title => names.some(n => String(title ?? '').includes(n)));
  const cName = col(['企业名称', '名称']);
  const cCode = col(['信用代码']);
  const cLegal = col(['法人']);
  const cInd = col(['行业']);
  const cProv = col(['省份']);
  const cCity = col(['城市']);
  const cell = (r: string[], c: number) => (c >= 0 ? (r[c] ?? '') : '');
  const seen = new Set<string>();
  let added = 0;
  let skipped = 0;
  grid.slice(1).forEach(r => {
    const name = cell(r, cName);
    if (!name) return;
    const code = cell(r, cCode);
    const key = code || name;
    if (seen.has(key) || db.partners.some(p => (code && p.creditCode === code) || p.name === name)) {
      skipped += 1;
      return;
    }
    seen.add(key);
    addPartner({
      name,
      creditCode: code,
      legalPerson: cell(r, cLegal),
      industry: cell(r, cInd) || '其它',
      province: cell(r, cProv),
      city: cell(r, cCity)
    });
    added += 1;
  });
  pushToast('success', `导入完成：新增 ${added}，跳过重复 ${skipped}`);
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
function avatarColor(id: string): string {
  const colors = ['#1F7A6D', '#2F6BFF', '#E0A030', '#B8418F', '#2FA36B', '#5E8B86'];
  return colors[id.charCodeAt(id.length - 1) % colors.length];
}
const tagOptions = computed(() => db.tags.map(t => ({ label: t.name, value: t.id })));

/*
  20261114-chenweihua：两个弹框的尺寸保持内联（naive-ui 弹框 teleport 到 body，scoped 类够不到），
  但从模板里的静态 style 字面量改成脚本常量再绑定，避开 vue/no-static-inline-styles。
*/
const drawerModalStyle = {
  width: '100vw',
  height: '100dvh',
  maxWidth: '100vw',
  borderRadius: 0,
  display: 'flex',
  flexDirection: 'column'
};
const editModalStyle = { width: '1080px' };
</script>

<template>
  <PvPage
    title="伙伴主数据"
    desc="一企一档 · 统一社会信用代码唯一 · 多角色并存。支持搜索、筛选、排序、批量操作与撤销。"
  >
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

    <NDataTable
      :checked-row-keys="checked"
      remote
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
      20261113-chenweihua：伙伴速览由右抽屉改为全屏弹框，与 PvEntity 详情弹框同一套规范。
      尺寸只用内联 style：naive-ui 弹框会 teleport 到 body，scoped 样式够不到它。
      卡片改成纵向 flex，正文 flex:1 + min-height:0 + overflow:auto，
      头部标题固定、正文自己滚；弹框自带滚动层，故去掉原来的 :native-scrollbar="false"。
      preset=card 会把插槽原样转发给卡片，状态徽标仍留在 #header-extra 不挪位；
      关闭动效期间行数据已置空，标题用 ?? 兜底、正文用 v-if 兜住。
      20261114-chenweihua：宽度等尺寸改为 :style 动态绑定，避开 vue/no-static-inline-styles（teleport 到 body，scoped 类够不到）。
    -->
    <NModal
      :show="!!drawerId"
      preset="card"
      :title="drawerPartner?.name ?? '伙伴速览'"
      closable
      :style="drawerModalStyle"
      content-style="flex: 1; min-height: 0; overflow: auto"
      @update:show="
        (v: boolean) => {
          if (!v) drawerId = null;
        }
      "
    >
      <template #header-extra>
        <PvBadge v-if="drawerPartner" kind="status" :value="drawerPartner.status" />
      </template>
      <div v-if="drawerPartner" class="dw">
        <div class="dw-hero">
          <div class="dw-avatar" :style="{ background: avatarColor(drawerPartner.id) }">
            {{ drawerPartner.shortName.slice(0, 1) }}
          </div>
          <div>
            <div class="dw-no">{{ drawerPartner.partnerNo }} · {{ drawerPartner.creditCode }}</div>
            <div class="dw-roles">
              <PvBadge v-for="r in drawerPartner.roles" :key="r.type" kind="role" :value="r.type" />
            </div>
          </div>
          <NButton
            class="dw-full"
            type="primary"
            size="small"
            @click="router.push(`/partner/detail/${drawerPartner.id}`)"
          >
            完整 360 档案
          </NButton>
        </div>
        <NDescriptions :column="2" size="small" bordered label-placement="left">
          <NDescriptionsItem label="法人">{{ drawerPartner.legalPerson }}</NDescriptionsItem>
          <NDescriptionsItem label="注册资本">{{ drawerPartner.registerCapital }} 万</NDescriptionsItem>
          <NDescriptionsItem label="行业">{{ drawerPartner.industry }}</NDescriptionsItem>
          <NDescriptionsItem label="规模">{{ drawerPartner.scale }}</NDescriptionsItem>
          <NDescriptionsItem label="地区">{{ drawerPartner.province }} {{ drawerPartner.city }}</NDescriptionsItem>
          <NDescriptionsItem label="负责人">
            {{ drawerPartner.ownerName }} · {{ drawerPartner.deptName }}
          </NDescriptionsItem>
          <NDescriptionsItem label="年度合作额">{{ drawerPartner.annualAmount.toLocaleString() }} 万</NDescriptionsItem>
          <NDescriptionsItem label="风险分">{{ drawerPartner.riskScore }}</NDescriptionsItem>
        </NDescriptions>
        <h4>联系人（{{ drawerContacts.length }}）</h4>
        <div class="dw-list">
          <div v-for="c in drawerContacts" :key="c.id" class="dw-row">
            <strong>{{ c.name }}</strong>
            <span>{{ c.title }} · {{ c.phone }}</span>
          </div>
        </div>
        <h4>资质证照（{{ drawerQuals.length }}）</h4>
        <div class="dw-list">
          <div v-for="q in drawerQuals" :key="q.id" class="dw-row">
            <strong>{{ q.qualName }}</strong>
            <PvBadge kind="qual" :value="q.status" />
          </div>
        </div>
        <h4>最近跟进</h4>
        <div class="dw-list">
          <div v-for="f in drawerFollows" :key="f.id" class="dw-row">
            <strong>{{ f.followType }}</strong>
            <span>{{ f.content }}</span>
          </div>
        </div>
      </div>
    </NModal>

    <NModal
      :show="modalShow"
      preset="card"
      :title="editing ? '编辑伙伴' : '新建伙伴'"
      :style="editModalStyle"
      :mask-closable="false"
      @update:show="(v: unknown) => (modalShow = v as boolean)"
    >
      <NForm label-placement="left" label-width="90" size="small">
        <NGrid :cols="3" :x-gap="14">
          <NGi>
            <NFormItem label="企业名称">
              <NInput :value="form.name" placeholder="全称" @update:value="(v: unknown) => (form.name = v as string)" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="简称">
              <NInput :value="form.shortName" @update:value="(v: unknown) => (form.shortName = v as string)" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="信用代码">
              <NInput :value="form.creditCode" @update:value="(v: unknown) => (form.creditCode = v as string)" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="法人">
              <NInput :value="form.legalPerson" @update:value="(v: unknown) => (form.legalPerson = v as string)" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="行业">
              <NInput :value="form.industry" @update:value="(v: unknown) => (form.industry = v as string)" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="规模">
              <NSelect
                :value="form.scale"
                :options="['大型', '中型', '小型', '微型'].map(s => ({ label: s, value: s }))"
                @update:value="(v: unknown) => (form.scale = v as string)"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="省份">
              <NInput :value="form.province" @update:value="(v: unknown) => (form.province = v as string)" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="城市">
              <NInput :value="form.city" @update:value="(v: unknown) => (form.city = v as string)" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="角色">
              <NSelect
                :value="form.roles"
                multiple
                :options="roleOptions"
                @update:value="(v: unknown) => (form.roles = v as RoleType[])"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="状态">
              <NSelect
                :value="form.status"
                :options="statusOptions"
                @update:value="(v: unknown) => (form.status = v as PartnerStatus)"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="负责人">
              <NInput :value="form.ownerName" @update:value="(v: unknown) => (form.ownerName = v as string)" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="年度额(万)">
              <NInputNumber
                :value="form.annualAmount"
                :min="0"
                class="amount-input"
                @update:value="(v: unknown) => (form.annualAmount = v as number)"
              />
            </NFormItem>
          </NGi>
          <NGi :span="3">
            <NFormItem label="标签">
              <NSelect
                :value="form.tagIds"
                multiple
                :options="tagOptions"
                @update:value="(v: unknown) => (form.tagIds = v as string[])"
              />
            </NFormItem>
          </NGi>
        </NGrid>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="modalShow = false">取消</NButton>
          <NButton type="primary" @click="submitForm">保存</NButton>
        </NSpace>
      </template>
    </NModal>
  </PvPage>
</template>

<style scoped>
/* 20261114-chenweihua：命名视图输入框宽度、文件选择框隐藏、金额输入框铺满，
   原来写在模板的静态 style 上（vue/no-static-inline-styles 会报），提到类里。 */
.view-name-input {
  width: 130px;
}
.file-input {
  display: none;
}
.amount-input {
  width: 100%;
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
.dw {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.dw-hero {
  display: flex;
  align-items: center;
  gap: 12px;
}
.dw-avatar {
  width: 48px;
  height: 48px;
  border-radius: var(--pv-radius);
  color: #fff;
  display: grid;
  place-items: center;
  font-size: 20px;
  font-weight: 600;
}
.dw-no {
  font-size: 12px;
  color: var(--pv-faint);
  margin-bottom: 6px;
}
.dw-roles {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
}
.dw-full {
  margin-left: auto;
}
.dw h4 {
  margin: 6px 0 0;
  font-size: 13px;
  color: var(--pv-primary);
  font-weight: 600;
}
.dw-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.dw-row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: center;
  background: var(--pv-fill);
  border-radius: var(--pv-radius);
  padding: 8px 12px;
  font-size: 13px;
}
.dw-row strong {
  color: var(--pv-text);
}
.dw-row span {
  color: var(--pv-muted);
}
</style>
