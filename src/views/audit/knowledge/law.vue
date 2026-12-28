<script setup lang="ts">
// 20261225-chenweihua：FE-W22-07 法规库。
// 法规列表（层级 / 效力状态 + 关键词筛选分页）；详情抽屉含条文目录、条文全文与关联审计事项；
// 引用计数（引用次数 +1，经 API 双态）；新增法规弹窗。数据出口：talentKnowledgeApi.law。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { talentKnowledgeApi } from '../api/talent-knowledge-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { c12Advice, downloadCsv, fileStamp, pushTrace } from '../demo/ext/depth-C12';
import type { DepthTrace } from '../demo/ext/depth-C12';
import { LAW_LEVEL_MAP, LAW_LEVEL_OPTIONS, LAW_STATUS_MAP } from '../demo/ext/talent-knowledge';
import type { Law, LawArticle, LawLevel, LawStatus } from '../demo/ext/talent-knowledge';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'KnowledgeLaw' });

const traces = ref<DepthTrace[]>([]);
function addTrace(action: string, note?: string): void {
  pushTrace(traces.value, action, { note });
}

const loading = ref(false);
const err = ref('');
const rows = ref<Law[]>([]);
const total = ref(0);

const query = reactive({
  level: null as LawLevel | null,
  status: null as LawStatus | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const statusOptions = [
  { label: '现行有效', value: 'ACTIVE' },
  { label: '已修订', value: 'REVISED' },
  { label: '已废止', value: 'OBSOLETE' }
];

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

function statusTagType(status: LawStatus): 'success' | 'warning' | 'default' {
  if (status === 'ACTIVE') return 'success';
  if (status === 'REVISED') return 'warning';
  return 'default';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await talentKnowledgeApi.law.page({
      level: query.level,
      status: query.status,
      keyword: query.keyword.trim() || undefined,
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

onMounted(load);

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.level = null;
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as Law | null });

async function openDetail(item: Law): Promise<void> {
  try {
    detail.item = await talentKnowledgeApi.law.get(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

async function refreshDetail(): Promise<void> {
  if (!detail.item) return;
  try {
    detail.item = await talentKnowledgeApi.law.get(detail.item.id);
  } catch (e) {
    toastError(e);
  }
}

async function cite(item: Law): Promise<void> {
  try {
    const count = await talentKnowledgeApi.law.cite(item.id);
    addTrace('引用法规', `${item.code} · ${item.name}（累计 ${count} 次）`);
    toastOk(`已引用，当前被引用 ${count} 次`);
    await load();
    await refreshDetail();
  } catch (e) {
    toastError(e);
  }
}

async function removeLaw(item: Law): Promise<void> {
  try {
    await talentKnowledgeApi.law.remove(item.id);
    addTrace('删除法规', `${item.code} · ${item.name}`);
    toastOk('法规已删除');
    if (detail.item?.id === item.id) detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function changeStatus(item: Law, status: LawStatus): Promise<void> {
  try {
    await talentKnowledgeApi.law.statusSet(item.id, status);
    addTrace('变更法规效力状态', `${item.code} → ${LAW_STATUS_MAP[status]}`);
    toastOk(`状态已更新为「${LAW_STATUS_MAP[status]}」`);
    await load();
    await refreshDetail();
  } catch (e) {
    toastError(e);
  }
}

async function exportLaws(): Promise<void> {
  try {
    const page = await talentKnowledgeApi.law.page({ ...query, pageNum: 1, pageSize: AUDIT_EXPORT_PAGE_SIZE });
    if (!page.rows.length) {
      toastError('当前筛选结果为空，无可导出法规');
      return;
    }
    downloadCsv(
      `法规库-${fileStamp()}.csv`,
      ['编号', '法规名称', '发布机关', '层级', '发布日期', '效力状态', '引用次数', '条文数', '关联审计事项'],
      page.rows.map(l => [
        l.code,
        l.name,
        l.agency,
        LAW_LEVEL_MAP[l.level],
        l.publishDate,
        LAW_STATUS_MAP[l.status],
        l.citeCount,
        l.articles.length,
        l.auditItems.join(' / ')
      ])
    );
    addTrace('导出法规库 CSV', `${page.rows.length} 条（按当前筛选全量）`);
    toastOk(`已导出 ${page.rows.length} 部法规（CSV，含 BOM）`);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 新增 / 编辑法规 ----------------

const modal = reactive({
  show: false,
  saving: false,
  id: '',
  form: {
    name: '',
    agency: '',
    level: 'INTERNAL' as LawLevel,
    publishDate: '',
    status: 'ACTIVE' as LawStatus,
    articleTitle: '',
    articleContent: ''
  }
});

function openCreate(): void {
  modal.id = '';
  modal.form = {
    name: '',
    agency: '',
    level: 'INTERNAL',
    publishDate: '',
    status: 'ACTIVE',
    articleTitle: '第一条',
    articleContent: ''
  };
  modal.show = true;
}

function openEdit(item: Law): void {
  modal.id = item.id;
  modal.form = {
    name: item.name,
    agency: item.agency,
    level: item.level,
    publishDate: item.publishDate,
    status: item.status,
    articleTitle: '',
    articleContent: ''
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.name.trim()) {
    toastError('请填写法规名称');
    return;
  }
  if (!modal.form.publishDate) {
    toastError('请选择发布日期');
    return;
  }
  if (!modal.id && !modal.form.articleContent.trim()) {
    toastError('请填写条文内容，便于检索与引用');
    return;
  }
  modal.saving = true;
  try {
    if (modal.id) {
      await talentKnowledgeApi.law.update(modal.id, {
        name: modal.form.name,
        agency: modal.form.agency,
        level: modal.form.level,
        publishDate: modal.form.publishDate,
        status: modal.form.status
      });
      addTrace('编辑法规', modal.form.name);
      toastOk('法规信息已更新');
    } else {
      await talentKnowledgeApi.law.create({
        name: modal.form.name,
        agency: modal.form.agency,
        level: modal.form.level,
        publishDate: modal.form.publishDate,
        articles: [
          { title: modal.form.articleTitle || '第一条', content: modal.form.articleContent || '条文内容待补充。' }
        ]
      });
      addTrace('新增法规', modal.form.name);
      toastOk('法规已登记入库（演示内存态，刷新复位）');
    }
    modal.show = false;
    await load();
    await refreshDetail();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// ---------------- 条文子表 ----------------

const articleModal = reactive({ show: false, saving: false, index: -1, form: { title: '', content: '' } });

function openArticleCreate(): void {
  articleModal.index = -1;
  articleModal.form = { title: '', content: '' };
  articleModal.show = true;
}

function openArticleEdit(index: number, art: LawArticle): void {
  articleModal.index = index;
  articleModal.form = { title: art.title, content: art.content };
  articleModal.show = true;
}

async function submitArticle(): Promise<void> {
  if (!articleModal.form.title.trim() || !articleModal.form.content.trim()) {
    toastError('请填写条文标题与内容');
    return;
  }
  if (!detail.item) return;
  articleModal.saving = true;
  try {
    await talentKnowledgeApi.law.articleSave(
      detail.item.id,
      { ...articleModal.form },
      articleModal.index >= 0 ? articleModal.index : undefined
    );
    addTrace(
      articleModal.index >= 0 ? '编辑法规条文' : '新增法规条文',
      `${detail.item.code} · ${articleModal.form.title}`
    );
    toastOk('条文已保存');
    articleModal.show = false;
    await refreshDetail();
  } catch (e) {
    toastError(e);
  } finally {
    articleModal.saving = false;
  }
}

async function removeArticle(index: number): Promise<void> {
  if (!detail.item) return;
  try {
    await talentKnowledgeApi.law.articleRemove(detail.item.id, index);
    addTrace('删除法规条文', detail.item.code);
    toastOk('条文已删除');
    await refreshDetail();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 审计事项子表 ----------------

const itemModal = reactive({ show: false, saving: false, index: -1, value: '' });

function openItemCreate(): void {
  itemModal.index = -1;
  itemModal.value = '';
  itemModal.show = true;
}

function openItemEdit(index: number, value: string): void {
  itemModal.index = index;
  itemModal.value = value;
  itemModal.show = true;
}

async function submitItem(): Promise<void> {
  if (!itemModal.value.trim()) {
    toastError('请填写审计事项');
    return;
  }
  if (!detail.item) return;
  itemModal.saving = true;
  try {
    await talentKnowledgeApi.law.auditItemSave(
      detail.item.id,
      itemModal.value,
      itemModal.index >= 0 ? itemModal.index : undefined
    );
    addTrace(itemModal.index >= 0 ? '编辑审计事项' : '新增审计事项', detail.item.code);
    toastOk('审计事项已保存');
    itemModal.show = false;
    await refreshDetail();
  } catch (e) {
    toastError(e);
  } finally {
    itemModal.saving = false;
  }
}

async function removeItem(index: number): Promise<void> {
  if (!detail.item) return;
  try {
    await talentKnowledgeApi.law.auditItemRemove(detail.item.id, index);
    addTrace('删除审计事项', detail.item.code);
    toastOk('审计事项已删除');
    await refreshDetail();
  } catch (e) {
    toastError(e);
  }
}

const columns: DataTableColumns<Law> = [
  {
    title: '法规名称',
    key: 'name',
    minWidth: 200,
    render: (r: Law) => h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name)
  },
  { title: '发布机关', key: 'agency', width: 180, render: (r: Law) => h('span', { class: 'ellipsis' }, r.agency) },
  { title: '层级', key: 'level', width: 110, render: (r: Law) => LAW_LEVEL_MAP[r.level] },
  {
    title: '发布日期',
    key: 'publishDate',
    width: 110,
    render: (r: Law) => h('span', { class: 'mono' }, r.publishDate)
  },
  {
    title: '效力状态',
    key: 'status',
    width: 100,
    render: (r: Law) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTagType(r.status) }, () => LAW_STATUS_MAP[r.status])
  },
  {
    title: '引用次数',
    key: 'citeCount',
    width: 100,
    align: 'right',
    render: (r: Law) => h('span', { class: 'num' }, String(r.citeCount))
  },
  {
    title: '操作',
    key: 'ops',
    width: 230,
    render: (r: Law) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
        h(NButton, { text: true, type: 'info', size: 'tiny', onClick: () => cite(r) }, () => '引用'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeLaw(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除法规「${r.name}」及其条文？`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage
    title="法规库"
    desc="法律、行政法规、部门规章与内部制度的条文目录、效力状态及与审计事项的对照关系（演示写操作仅保存在当前页面内存，刷新复位）"
  >
    <AiAdvice :advice="c12Advice('knowledge/law')" page-key="knowledge/law" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.level"
          size="small"
          placeholder="法规层级"
          clearable
          :options="LAW_LEVEL_OPTIONS"
          style="width: 140px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="效力状态"
          clearable
          :options="statusOptions"
          style="width: 130px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="法规名称 / 发布机关 / 审计事项"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportLaws">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增法规</NButton>
    </template>

    <div v-if="err" class="err">
      加载失败：{{ err }}
      <NButton size="tiny" type="primary" @click="load">重试</NButton>
    </div>

    <PanelCard title="操作轨迹（当前会话，演示态刷新复位）" class="trace-panel">
      <NEmpty v-if="!traces.length" description="暂无操作轨迹" size="small" />
      <div v-for="(t, i) in traces" :key="i" class="trace-list">
        <div class="trace-item">
          <span class="trace-at">{{ t.at }}</span>
          <span class="trace-action">{{ t.action }}</span>
          <span class="trace-note">{{ t.note }}</span>
          <span class="trace-op">{{ t.operator }}</span>
        </div>
      </div>
    </PanelCard>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: Law) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无法规记录" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openCreate">新增法规</NButton>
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

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="640" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <template #footer>
          <div class="drawer-footer">
            <NButton @click="detail.show = false">关闭</NButton>
            <NButton type="primary" @click="openEdit(detail.item)">编辑法规</NButton>
            <NButton type="info" @click="cite(detail.item)">引用 +1</NButton>
            <NSelect
              :value="detail.item.status"
              size="small"
              style="width: 130px"
              :options="statusOptions"
              @update:value="(v: LawStatus) => changeStatus(detail.item!, v)"
            />
            <NPopconfirm @positive-click="removeLaw(detail.item)">
              <template #trigger>
                <NButton type="error">删除</NButton>
              </template>
              确认删除该法规及其条文？
            </NPopconfirm>
          </div>
        </template>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false">{{ LAW_LEVEL_MAP[detail.item.level] }}</NTag>
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ LAW_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span>{{ detail.item.agency }}</span>
            <span class="mono">发布于 {{ detail.item.publishDate }}</span>
          </div>
        </div>

        <div class="d-block">
          <div class="sub-head">
            <label>条文目录（{{ detail.item.articles.length }}）</label>
            <NButton size="tiny" type="primary" @click="openArticleCreate">新增条文</NButton>
          </div>
          <div v-if="detail.item.articles.length" class="toc">
            <div v-for="(art, i) in detail.item.articles" :key="i" class="toc-row">
              <span class="toc-title">{{ art.title }}</span>
              <span class="toc-ops">
                <NButton text type="primary" size="tiny" @click="openArticleEdit(i, art)">编辑</NButton>
                <NPopconfirm @positive-click="removeArticle(i)">
                  <template #trigger>
                    <NButton text type="error" size="tiny">删除</NButton>
                  </template>
                  确认删除该条文？
                </NPopconfirm>
              </span>
            </div>
          </div>
          <NEmpty v-else description="暂无条文目录" size="small">
            <template #extra>
              <NButton size="tiny" type="primary" @click="openArticleCreate">新增条文</NButton>
            </template>
          </NEmpty>
        </div>

        <div class="d-block">
          <label>条文全文</label>
          <template v-if="detail.item.articles.length">
            <div v-for="(art, i) in detail.item.articles" :key="i" class="article">
              <div class="article-title">{{ art.title }}</div>
              <p class="text">{{ art.content }}</p>
            </div>
          </template>
          <NEmpty v-else description="暂无条文内容" size="small" />
        </div>

        <div class="d-block">
          <div class="sub-head">
            <label>关联审计事项（{{ detail.item.auditItems.length }}）</label>
            <NButton size="tiny" type="primary" @click="openItemCreate">新增事项</NButton>
          </div>
          <div v-if="detail.item.auditItems.length" class="chip-list">
            <NTag
              v-for="(item, i) in detail.item.auditItems"
              :key="`${item}-${i}`"
              size="small"
              :bordered="false"
              type="info"
              closable
              @close="removeItem(i)"
            >
              <span class="chip-edit" @click="openItemEdit(i, item)">{{ item }}</span>
            </NTag>
          </div>
          <NEmpty v-else description="暂无关联审计事项" size="small">
            <template #extra>
              <NButton size="tiny" type="primary" @click="openItemCreate">新增事项</NButton>
            </template>
          </NEmpty>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 新增 / 编辑法规弹窗 -->
    <NDrawer v-model:show="modal.show" :width="560" placement="right">
      <NDrawerContent :title="modal.id ? '编辑法规信息' : '新增法规'" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              法规名称
              <i>*</i>
            </label>
            <NInput
              v-model:value="modal.form.name"
              size="small"
              maxlength="80"
              show-count
              placeholder="请输入法规名称"
            />
          </div>
          <div class="f-row">
            <label>发布机关</label>
            <NInput v-model:value="modal.form.agency" size="small" maxlength="80" placeholder="如：集团财务中心" />
          </div>
          <div class="f-row">
            <label>法规层级</label>
            <NSelect v-model:value="modal.form.level" size="small" :options="LAW_LEVEL_OPTIONS" />
          </div>
          <div class="f-row">
            <label>发布日期</label>
            <NDatePicker
              v-model:formatted-value="modal.form.publishDate"
              type="date"
              value-format="yyyy-MM-dd"
              size="small"
              clearable
              style="width: 100%"
            />
          </div>
          <div v-if="modal.id" class="f-row">
            <label>效力状态</label>
            <NSelect v-model:value="modal.form.status" size="small" :options="statusOptions" />
          </div>
          <template v-if="!modal.id">
            <div class="f-row">
              <label>条文标题</label>
              <NInput v-model:value="modal.form.articleTitle" size="small" placeholder="如：第一条" />
            </div>
            <div class="f-row span2">
              <label>条文内容</label>
              <NInput
                v-model:value="modal.form.articleContent"
                type="textarea"
                size="small"
                :rows="3"
                maxlength="1000"
                show-count
              />
            </div>
          </template>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="modal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 条文弹窗 -->
    <NModal
      v-model:show="articleModal.show"
      preset="card"
      :title="articleModal.index >= 0 ? '编辑条文' : '新增条文'"
      style="width: 520px"
    >
      <div class="modal-form">
        <div class="f-row">
          <label>条文标题</label>
          <NInput v-model:value="articleModal.form.title" size="small" maxlength="40" placeholder="如：第二十八条" />
        </div>
        <div class="f-row align-start">
          <label>条文内容</label>
          <NInput
            v-model:value="articleModal.form.content"
            type="textarea"
            size="small"
            :rows="4"
            maxlength="1000"
            show-count
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="articleModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="articleModal.saving" @click="submitArticle">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 审计事项弹窗 -->
    <NModal
      v-model:show="itemModal.show"
      preset="card"
      :title="itemModal.index >= 0 ? '编辑审计事项' : '新增审计事项'"
      style="width: 440px"
    >
      <NInput
        v-model:value="itemModal.value"
        size="small"
        maxlength="60"
        placeholder="如：资金支付授权核对"
        @keyup.enter="submitItem"
      />
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="itemModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="itemModal.saving" @click="submitItem">保存</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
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
.dt :deep(.mono),
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.num),
.num {
  font-variant-numeric: tabular-nums;
}
.dt :deep(.ellipsis),
.ellipsis {
  max-width: 220px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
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
.d-block {
  margin-bottom: 12px;
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 8px;
  color: var(--pv-muted);
}
.toc {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.toc-row {
  padding: 6px 10px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
  color: var(--pv-text);
}
.article {
  margin-bottom: 12px;
}
.article-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
  margin-bottom: 4px;
}
.text {
  margin: 0;
  color: var(--pv-text-2);
  line-height: 1.55;
  white-space: pre-wrap;
}
.chip-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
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
.muted {
  font-size: 12px;
  color: var(--pv-muted);
}
.sub-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}
.sub-head label {
  margin-bottom: 0;
}
.toc-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.toc-ops {
  display: inline-flex;
  gap: 4px;
  flex-shrink: 0;
}
.chip-edit {
  cursor: pointer;
}
.drawer-footer {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.trace-panel {
  margin-top: 12px;
}
.trace-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.trace-item {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.trace-at {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  color: var(--pv-muted);
}
.trace-action {
  font-weight: 600;
  color: var(--pv-text);
}
.trace-note {
  flex: 1;
  min-width: 120px;
}
.trace-op {
  color: var(--pv-muted);
}
.modal-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.f-row.align-start {
  align-items: start;
}
</style>
