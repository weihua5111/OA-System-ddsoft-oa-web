<script setup lang="ts">
// 20261225-chenweihua：FE-W26-01 内控手册条目库。
// 顶部手册版本切换 + 统计卡；领域 / 关键词 / 状态筛选；分页列表；详情抽屉（全字段 + 关联 chips）；
// 新增 / 编辑 / 废止 / 删除 / 手册发布（阻断时回显缺失条目清单）。
// 数据出口：stdApi.handbook（契约 w26-std.md §2）。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRoute } from 'vue-router';
import type { DataTableColumns } from 'naive-ui';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NPopconfirm,
  NSelect,
  NSpin,
  NSwitch,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { stdApi } from '../api/std-api';
import { errText, toastError, toastOk } from '../feedback';
import { HANDBOOK_STATUS_MAP, HANDBOOK_STATUS_OPTIONS, REL_TYPE_MAP, handbookStatusTagType } from '../constants/std';
import type {
  BizDomainNode,
  PublishResult,
  StdHandbook,
  StdHandbookItem,
  StdHandbookItemCmd,
  StdHandbookItemDetail,
  StdHandbookStatus
} from '../types/std';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { c03Csv } from '../demo/ext/depth-C03';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'StdHandbook' });

const route = useRoute();
const loading = ref(false);
const err = ref('');
const handbooks = ref<StdHandbook[]>([]);
const rows = ref<StdHandbookItem[]>([]);
const total = ref(0);
const bizTree = ref<BizDomainNode[]>([]);
const stats = reactive({ totalItems: 0, domainCount: 0, publishedVersions: 0 });

const query = reactive({
  handbookId: '',
  bizNodeId: (route.query.bizNodeId as string) || null,
  keyword: '',
  status: null as string | null,
  pageNum: 1,
  pageSize: 10
});

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

/** 领域下拉：扁平展开带层级缩进，值为节点 ID */
const bizOptions = computed(() => {
  const out: Array<{ label: string; value: string }> = [];
  const walk = (nodes: BizDomainNode[], depth: number): void => {
    nodes.forEach(n => {
      out.push({ label: `${'　'.repeat(depth)}${n.name}`, value: n.id });
      walk(n.children, depth + 1);
    });
  };
  walk(bizTree.value, 0);
  return out;
});

const handbookOptions = computed(() =>
  handbooks.value.map(hb => ({
    label: `${hb.year} 版 V${hb.versionNo} · ${hb.title}`,
    value: hb.id
  }))
);

/** 已发布手册不可新增 / 修改条目（契约 2.5/2.6 AUD-STD-409），按钮置灰提示 */
const handbookLocked = computed(() => handbooks.value.find(hb => hb.id === query.handbookId)?.status === 'PUBLISHED');

async function loadVersions(): Promise<void> {
  handbooks.value = await stdApi.handbook.versions();
  if (!query.handbookId && handbooks.value.length) query.handbookId = handbooks.value[0].id;
  stats.publishedVersions = handbooks.value.filter(hb => hb.status === 'PUBLISHED').length;
}

async function loadStats(): Promise<void> {
  if (!query.handbookId) return;
  const page = await stdApi.handbook.itemPage({ handbookId: query.handbookId, pageNum: 1, pageSize: 500 });
  stats.totalItems = page.total;
  stats.domainCount = new Set(page.rows.map(i => i.bizNodeId)).size;
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await stdApi.handbook.itemPage({
      handbookId: query.handbookId || undefined,
      bizNodeId: query.bizNodeId || undefined,
      includeChildren: true,
      keyword: query.keyword.trim() || undefined,
      status: query.status || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows || [];
    total.value = page.total || 0;
    if (!rows.value.length && total.value > 0 && query.pageNum > 1) {
      query.pageNum -= 1;
      await load();
    }
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

async function loadAll(): Promise<void> {
  await Promise.all([loadVersions(), loadBizTree()]);
  await Promise.all([loadStats(), load()]);
}

async function loadBizTree(): Promise<void> {
  bizTree.value = await stdApi.bizDomain.tree();
}

onMounted(loadAll);

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.bizNodeId = null;
  query.keyword = '';
  query.status = null;
  query.pageNum = 1;
  load();
}

async function switchHandbook(id: string): Promise<void> {
  query.handbookId = id;
  query.pageNum = 1;
  await Promise.all([loadStats(), load()]);
}

// ---------------- 新增 / 编辑 ----------------

const modal = reactive({
  show: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  saving: false,
  form: {
    bizNodeId: '',
    level1Biz: '',
    level2Biz: '',
    bizItemName: '',
    policyRuleText: '',
    icGuidelineText: '',
    complianceText: '',
    riskCategoryText: '',
    hiddenPartText: '',
    requirementText: '',
    keyControlFlag: false
  }
});

function openCreate(): void {
  modal.mode = 'create';
  modal.id = '';
  modal.form = {
    bizNodeId: query.bizNodeId || '',
    level1Biz: '',
    level2Biz: '',
    bizItemName: '',
    policyRuleText: '',
    icGuidelineText: '',
    complianceText: '',
    riskCategoryText: '',
    hiddenPartText: '',
    requirementText: '',
    keyControlFlag: false
  };
  modal.show = true;
}

function openEdit(item: StdHandbookItem): void {
  modal.mode = 'edit';
  modal.id = item.id;
  modal.form = {
    bizNodeId: item.bizNodeId,
    level1Biz: item.level1Biz,
    level2Biz: item.level2Biz,
    bizItemName: item.bizItemName,
    policyRuleText: item.policyRuleText,
    icGuidelineText: item.icGuidelineText,
    complianceText: item.complianceText,
    riskCategoryText: item.riskCategoryText,
    hiddenPartText: item.hiddenPartText,
    requirementText: item.requirementText,
    keyControlFlag: item.keyControlFlag === 1
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  const f = modal.form;
  if (!f.bizItemName.trim()) {
    toastError('请填写业务事项名称');
    return;
  }
  if (!f.bizNodeId) {
    toastError('请选择业务领域节点');
    return;
  }
  const cmd: StdHandbookItemCmd = {
    handbookId: query.handbookId || undefined,
    bizNodeId: f.bizNodeId,
    level1Biz: f.level1Biz,
    level2Biz: f.level2Biz,
    bizItemName: f.bizItemName.trim(),
    policyRuleText: f.policyRuleText,
    icGuidelineText: f.icGuidelineText,
    complianceText: f.complianceText,
    riskCategoryText: f.riskCategoryText,
    hiddenPartText: f.hiddenPartText,
    requirementText: f.requirementText,
    keyControlFlag: f.keyControlFlag ? 1 : 0
  };
  modal.saving = true;
  try {
    if (modal.mode === 'create') {
      await stdApi.handbook.itemCreate(cmd);
      toastOk('条目已创建');
    } else {
      await stdApi.handbook.itemUpdate(modal.id, cmd);
      toastOk('条目已保存');
    }
    modal.show = false;
    await Promise.all([loadStats(), load()]);
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// ---------------- 状态 / 删除 ----------------

async function changeStatus(item: StdHandbookItem, status: StdHandbookStatus): Promise<void> {
  try {
    await stdApi.handbook.itemStatus(item.id, status);
    toastOk(status === 'OBSOLETE' ? '已废止' : '已恢复为草稿');
    await Promise.all([loadStats(), load()]);
  } catch (e) {
    toastError(e);
  }
}

// r3：台账批量勾选状态（须在 remove 前声明；已发布手册锁定，被外部引用条目由守卫拒绝）
const checkedKeys = ref<string[]>([]);
const batchDeleting = ref(false);

async function remove(item: StdHandbookItem): Promise<void> {
  try {
    await stdApi.handbook.itemRemove(item.id);
    checkedKeys.value = checkedKeys.value.filter(k => k !== item.id);
    toastOk('已删除');
    await Promise.all([loadStats(), load()]);
  } catch (e) {
    toastError(e);
  }
}

function onCheck(keys: Array<string | number>): void {
  checkedKeys.value = keys.map(String);
}
async function batchRemove(): Promise<void> {
  const ids = [...checkedKeys.value];
  if (!ids.length || batchDeleting.value || handbookLocked.value) return;
  batchDeleting.value = true;
  try {
    const results = await Promise.allSettled(ids.map(id => stdApi.handbook.itemRemove(id)));
    const failed = results.filter(r => r.status === 'rejected').length;
    if (failed) {
      toastError(`批量删除完成：${ids.length - failed} 条成功，${failed} 条被守卫拒绝（可能被外部引用或手册已发布）`);
    } else {
      toastOk(`已删除选中的 ${ids.length} 条手册条目`);
    }
    checkedKeys.value = [];
    await Promise.all([loadStats(), load()]);
  } finally {
    batchDeleting.value = false;
  }
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as StdHandbookItemDetail | null });

async function openDetail(item: StdHandbookItem): Promise<void> {
  try {
    detail.item = await stdApi.handbook.itemDetail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

/** 按当前筛选导出手册条目全量 CSV */
async function exportItems(): Promise<void> {
  if (!query.handbookId) {
    toastError('请先选择手册版本');
    return;
  }
  try {
    const page = await stdApi.handbook.itemPage({
      handbookId: query.handbookId,
      bizNodeId: query.bizNodeId || undefined,
      includeChildren: true,
      keyword: query.keyword.trim() || undefined,
      status: query.status || undefined,
      pageNum: 1,
      pageSize: 1000
    });
    const list = page.rows || [];
    if (!list.length) {
      toastError('当前筛选条件下没有可导出的条目');
      return;
    }
    c03Csv(
      '内控手册条目',
      [
        '条目编号',
        '一级业务',
        '二级业务',
        '业务事项',
        '业务路径',
        '制度规定',
        '内控指引',
        '合规义务',
        '风险分类',
        '内控要求',
        '关键控制',
        '状态'
      ],
      list.map(i => [
        i.serialNo,
        i.level1Biz,
        i.level2Biz,
        i.bizItemName,
        i.bizPath,
        i.policyRuleText,
        i.icGuidelineText,
        i.complianceText,
        i.riskCategoryText,
        i.requirementText,
        i.keyControlFlag === 1 ? '是' : '否',
        HANDBOOK_STATUS_MAP[i.status] || i.status
      ])
    );
    toastOk(`已导出 ${list.length} 条手册条目（当前筛选全量）`);
  } catch (e) {
    toastError(e);
  }
}

function exportDetailItem(): void {
  const i = detail.item;
  if (!i) return;
  c03Csv(
    `手册条目-${i.serialNo}`,
    [
      '条目编号',
      '一级业务',
      '二级业务',
      '业务事项',
      '业务路径',
      '制度规定',
      '内控指引',
      '合规义务',
      '风险分类',
      '内控要求',
      '关键控制',
      '状态'
    ],
    [
      [
        i.serialNo,
        i.level1Biz,
        i.level2Biz,
        i.bizItemName,
        i.bizPath,
        i.policyRuleText,
        i.icGuidelineText,
        i.complianceText,
        i.riskCategoryText,
        i.requirementText,
        i.keyControlFlag === 1 ? '是' : '否',
        HANDBOOK_STATUS_MAP[i.status] || i.status
      ]
    ]
  );
  toastOk('已导出该手册条目');
}

function editFromDetail(): void {
  const i = detail.item;
  if (!i || handbookLocked.value) return;
  detail.show = false;
  openEdit(i);
}

// ---------------- 发布 ----------------

const publishModal = reactive({ show: false, result: null as PublishResult | null });

async function publish(): Promise<void> {
  if (!query.handbookId) return;
  try {
    const result = await stdApi.handbook.publish(query.handbookId);
    if (result.published) {
      toastOk('手册已发布，快照已生成');
      await Promise.all([loadVersions(), loadStats(), load()]);
    } else {
      publishModal.result = result;
      publishModal.show = true;
    }
  } catch (e) {
    toastError(e);
  }
}

const itemColumns: DataTableColumns<StdHandbookItem> = [
  { type: 'selection', width: 40, fixed: 'left' },
  {
    title: '编号',
    key: 'serialNo',
    width: 70,
    render: (item: StdHandbookItem) => h('span', { class: 'mono' }, item.serialNo)
  },
  {
    title: '业务事项',
    key: 'bizItemName',
    minWidth: 220,
    render: (item: StdHandbookItem) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(item) }, () => item.bizItemName),
        h('div', { class: 'sub-text', title: item.bizPath }, item.bizPath)
      ])
  },
  {
    title: '制度规定摘要',
    key: 'policyRuleText',
    minWidth: 220,
    ellipsis: { tooltip: true },
    render: (item: StdHandbookItem) => item.policyRuleText || '-'
  },
  {
    title: '内控合规要求摘要',
    key: 'requirementText',
    minWidth: 220,
    ellipsis: { tooltip: true },
    render: (item: StdHandbookItem) => item.requirementText || '-'
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (item: StdHandbookItem) =>
      h(
        NTag,
        { size: 'tiny', bordered: false, type: handbookStatusTagType(item.status) },
        () => HANDBOOK_STATUS_MAP[item.status] || item.status
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 220,
    render: (item: StdHandbookItem) => {
      const btns = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(item) }, () => '详情')
      ];
      if (item.status !== 'PUBLISHED') {
        btns.push(
          h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(item) }, () => '编辑')
        );
      }
      if (item.status !== 'PUBLISHED' && item.status !== 'OBSOLETE') {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => changeStatus(item, 'OBSOLETE') },
            {
              trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => '废止'),
              default: () => `确认废止手册条目「${item.bizItemName}」？废止后不再作为现行依据。`
            }
          )
        );
      }
      if (item.status === 'OBSOLETE') {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => changeStatus(item, 'DRAFT') },
            {
              trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '恢复'),
              default: () => `确认将条目「${item.bizItemName}」恢复为草稿？`
            }
          )
        );
      }
      if (item.status !== 'PUBLISHED') {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => remove(item) },
            {
              trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
              default: () => `确认删除条目「${item.bizItemName}」？被外部引用时会被拒绝。`
            }
          )
        );
      }
      return h('div', { class: 'ops' }, btns);
    }
  }
];
</script>

<template>
  <AuditPage
    title="内控手册条目库"
    desc="手册版本下的业务事项条目：制度规定 / 内控指引 / 合规义务 / 风险分类 / 内控合规要求；发布前缺项会被阻断"
  >
    <PageAiAdvice page-key="std/handbook" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.handbookId"
          size="small"
          placeholder="手册版本"
          :options="handbookOptions"
          style="width: 300px"
          @update:value="switchHandbook"
        />
        <NSelect
          v-model:value="query.bizNodeId"
          size="small"
          placeholder="业务领域"
          clearable
          :options="bizOptions"
          style="width: 200px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="业务事项 / 制度 / 指引 / 合规 / 风险"
          clearable
          style="width: 230px"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="HANDBOOK_STATUS_OPTIONS.map(o => ({ label: o.label, value: o.value }))"
          style="width: 110px"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="loadAll">刷新</NButton>
      <NButton size="small" :disabled="!query.handbookId" @click="exportItems">导出</NButton>
      <NPopconfirm @positive-click="batchRemove">
        <template #trigger>
          <NButton size="small" type="error" :disabled="!checkedKeys.length || handbookLocked" :loading="batchDeleting">
            批量删除
            <template v-if="checkedKeys.length">（{{ checkedKeys.length }}）</template>
          </NButton>
        </template>
        确认删除选中的 {{ checkedKeys.length }} 条手册条目？被外部引用或手册已发布时将被守卫拒绝。
      </NPopconfirm>
      <NButton size="small" type="primary" :disabled="handbookLocked" @click="openCreate">新增条目</NButton>
      <NButton size="small" :disabled="!query.handbookId" @click="publish">发布手册</NButton>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.totalItems }}</span>
        <span class="stat-label">条目总数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.domainCount }}</span>
        <span class="stat-label">覆盖领域</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.publishedVersions }}</span>
        <span class="stat-label">已发布版本</span>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="itemColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: StdHandbookItem) => r.id"
          :checked-row-keys="checkedKeys"
          @update:checked-row-keys="onCheck"
        >
          <template #empty>
            <NEmpty description="暂无手册条目" size="small">
              <template #extra>
                <NButton size="tiny" type="primary" :disabled="handbookLocked" @click="openCreate">新增条目</NButton>
              </template>
            </NEmpty>
          </template>
        </NDataTable>
      </NSpin>

      <div class="pager">
        <span class="pager-text">{{ rangeText }}</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
        <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
          下一页
        </NButton>
      </div>
    </div>

    <!-- 新增 / 编辑 -->
    <NDrawer v-model:show="modal.show" :width="760" placement="right">
      <NDrawerContent :title="modal.mode === 'create' ? '新增手册条目' : '编辑手册条目'" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>业务领域节点</label>
            <NSelect v-model:value="modal.form.bizNodeId" size="small" :options="bizOptions" />
          </div>
          <div class="f-row">
            <label>一级业务</label>
            <NInput v-model:value="modal.form.level1Biz" size="small" placeholder="如：议事决策" />
          </div>
          <div class="f-row">
            <label>二级业务</label>
            <NInput v-model:value="modal.form.level2Biz" size="small" placeholder="如：董事会议事管理" />
          </div>
          <div class="f-row span2">
            <label>
              业务事项
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.bizItemName" size="small" maxlength="120" />
          </div>
          <div class="f-row span2">
            <label>制度规定</label>
            <NInput v-model:value="modal.form.policyRuleText" type="textarea" size="small" :rows="3" />
          </div>
          <div class="f-row span2">
            <label>内控指引</label>
            <NInput v-model:value="modal.form.icGuidelineText" type="textarea" size="small" :rows="3" />
          </div>
          <div class="f-row span2">
            <label>合规义务</label>
            <NInput v-model:value="modal.form.complianceText" type="textarea" size="small" :rows="3" />
          </div>
          <div class="f-row span2">
            <label>风险分类</label>
            <NInput v-model:value="modal.form.riskCategoryText" type="textarea" size="small" :rows="2" />
          </div>
          <div class="f-row span2">
            <label>内控合规要求</label>
            <NInput v-model:value="modal.form.requirementText" type="textarea" size="small" :rows="3" />
          </div>
          <div class="f-row span2">
            <label>隐匿部分</label>
            <NInput v-model:value="modal.form.hiddenPartText" type="textarea" size="small" :rows="2" />
          </div>
          <div class="f-row">
            <label>关键控制</label>
            <NSwitch v-model:value="modal.form.keyControlFlag" size="small" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="modal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 条目详情 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.bizItemName }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="handbookStatusTagType(detail.item.status)">
              {{ HANDBOOK_STATUS_MAP[detail.item.status] || detail.item.status }}
            </NTag>
            <span>编号 {{ detail.item.serialNo }}</span>
            <span>{{ detail.item.level1Biz }} / {{ detail.item.level2Biz }}</span>
            <NTag v-if="detail.item.keyControlFlag === 1" size="tiny" type="warning" :bordered="false">关键控制</NTag>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>业务路径</label>
            {{ detail.item.bizPath || '-' }}
          </div>
          <div>
            <label>业务节点</label>
            {{ detail.item.bizNodeName || '-' }}
          </div>
          <div>
            <label>来源</label>
            {{ detail.item.sourceType }}
          </div>
        </div>

        <div class="d-block">
          <label>制度规定</label>
          <p>{{ detail.item.policyRuleText || '-' }}</p>
        </div>
        <div class="d-block">
          <label>内控指引</label>
          <p>{{ detail.item.icGuidelineText || '-' }}</p>
        </div>
        <div class="d-block">
          <label>合规义务</label>
          <p>{{ detail.item.complianceText || '-' }}</p>
        </div>
        <div class="d-block">
          <label>风险分类</label>
          <p>{{ detail.item.riskCategoryText || '-' }}</p>
        </div>
        <div class="d-block">
          <label>内控合规要求</label>
          <p>{{ detail.item.requirementText || '-' }}</p>
        </div>
        <div v-if="detail.item.hiddenPartText" class="d-block">
          <label>隐匿部分</label>
          <p>{{ detail.item.hiddenPartText }}</p>
        </div>

        <div class="d-block">
          <label>外部关联</label>
          <div v-if="detail.item.rels.length" class="rel-chips">
            <NTag v-for="rel in detail.item.rels" :key="rel.id" size="small" :bordered="false" type="info">
              {{ REL_TYPE_MAP[rel.relType] || rel.relType }}{{ rel.relName ? ` · ${rel.relName}` : '' }}
            </NTag>
          </div>
          <div v-else><NEmpty description="暂无关联" size="small" /></div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" @click="exportDetailItem">导出本条目</NButton>
            <NButton size="small" type="primary" :disabled="handbookLocked" @click="editFromDetail">编辑</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 发布阻断：缺失条目清单 -->
    <NDrawer v-model:show="publishModal.show" :width="520" placement="right">
      <NDrawerContent title="发布校验未通过" closable>
        <template v-if="publishModal.result">
          <div class="pub-summary">
            共 {{ publishModal.result.totalItems }} 条条目，{{ publishModal.result.missingCount }}
            条缺失必填项（清单仅回传前 50 条）。
          </div>
          <div v-for="m in publishModal.result.missing" :key="m.serialNo + m.bizItemName" class="missing-row">
            <div class="missing-head">
              <span class="mono">#{{ m.serialNo }}</span>
              <span class="missing-name">{{ m.bizItemName }}</span>
            </div>
            <div class="missing-reasons">
              <NTag v-for="r in m.reasons" :key="r" size="tiny" type="warning" :bordered="false">{{ r }}</NTag>
            </div>
          </div>
          <NEmpty v-if="!publishModal.result.missing.length" description="无缺失条目" size="small" />
        </template>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}
.stat-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.stat-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.stat-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
  min-width: 0;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.sub-text) {
  font-size: 11px;
  color: var(--pv-muted);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 320px;
}
.dt :deep(.link) {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.dt :deep(.link:hover) {
  color: var(--pv-primary);
  text-decoration: underline;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.empty-inline {
  color: var(--pv-muted);
  font-size: 12px;
}
.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.pager-text {
  margin-right: auto;
}
.pager-cur {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.f-row.span2 {
  grid-column: 1 / -1;
}
.f-row label {
  color: var(--pv-text-2);
}
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.d-head {
  margin-bottom: 12px;
}
.d-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
}
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 16px 0;
  font-size: 12px;
  color: var(--pv-text);
}
.d-grid label {
  display: block;
  margin-bottom: 2px;
  color: var(--pv-muted);
}
.d-block {
  margin-bottom: 12px;
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 4px;
  color: var(--pv-muted);
}
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
  white-space: pre-wrap;
}
.rel-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.pub-summary {
  margin-bottom: 12px;
  padding: 12px 16px;
  background: var(--pv-fill);
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
  color: var(--pv-text);
}
.missing-row {
  padding: 12px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.missing-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}
.missing-name {
  color: var(--pv-text);
}
.missing-reasons {
  display: flex;
  gap: 8px;
  margin-top: 8px;
}
</style>
