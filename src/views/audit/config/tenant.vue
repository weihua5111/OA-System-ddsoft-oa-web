<script setup lang="ts">
// 20261225-chenweihua：W11 租户与国际化。租户列表（编码/名称/套餐/状态/到期日，筛选 + 分页），新增租户弹窗；
// 国际化设置（默认语言 / 时区 / 日期格式 / 货币 / 周起始）保存走内存 API。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDatePicker, NEmpty, NInput, NModal, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { cfgPlatformApi } from '../api/cfg-platform-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { I18nSetting, Tenant } from '../demo/ext/cfg-platform';

defineOptions({ name: 'AuditConfigTenant' });

const loading = ref(false);
const err = ref('');
const rows = ref<Tenant[]>([]);
const total = ref(0);
const i18n = reactive<I18nSetting>({
  defaultLang: 'zh-CN',
  timezone: 'Asia/Shanghai',
  dateFormat: 'YYYY-MM-DD',
  currency: 'CNY',
  weekStart: 'MONDAY'
});

const query = reactive({ status: null as string | null, keyword: '', pageNum: 1, pageSize: 8 });
const currentYear = new Date().getFullYear();
const defaultExpireAt = `${currentYear + 1}-12-31`;
const i18nSaving = ref(false);
const createModal = reactive({
  show: false,
  saving: false,
  form: { name: '', code: '', package: '专业版', expireAt: defaultExpireAt as string | null, ownerName: '' }
});

const STATUS_MAP: Record<string, { label: string; type: 'success' | 'default' | 'warning' }> = {
  ACTIVE: { label: '正常', type: 'success' },
  EXPIRED: { label: '已到期', type: 'warning' },
  DISABLED: { label: '已停用', type: 'default' }
};

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [p, setting] = await Promise.all([
      cfgPlatformApi.tenant.page({
        status: query.status || undefined,
        keyword: query.keyword.trim() || undefined,
        pageNum: query.pageNum,
        pageSize: query.pageSize
      }),
      cfgPlatformApi.tenant.i18nGet()
    ]);
    rows.value = p.rows;
    total.value = p.total;
    Object.assign(i18n, setting);
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  query.pageNum = 1;
  load();
}

function openCreate(): void {
  createModal.form = {
    name: '',
    code: '',
    package: '专业版',
    expireAt: defaultExpireAt,
    ownerName: ''
  };
  createModal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!createModal.form.name.trim()) {
    toastError('请填写租户名称');
    return;
  }
  if (!createModal.form.code.trim()) {
    toastError('请填写租户编码');
    return;
  }
  if (!/^[A-Za-z0-9_-]{2,32}$/.test(createModal.form.code.trim())) {
    toastError('租户编码需为 2-32 位字母、数字、中划线或下划线');
    return;
  }
  if (!createModal.form.expireAt) {
    toastError('请选择租户到期日');
    return;
  }
  createModal.saving = true;
  try {
    await cfgPlatformApi.tenant.create({
      ...createModal.form,
      name: createModal.form.name.trim(),
      code: createModal.form.code.trim(),
      ownerName: createModal.form.ownerName.trim(),
      expireAt: createModal.form.expireAt
    });
    toastOk('租户已创建');
    createModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}

async function toggle(t: Tenant): Promise<void> {
  try {
    await cfgPlatformApi.tenant.toggle(t.id);
    toastOk(t.status === 'ACTIVE' ? '租户已停用' : '租户已启用');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function saveI18n(): Promise<void> {
  i18nSaving.value = true;
  try {
    await cfgPlatformApi.tenant.i18nSave({ ...i18n });
    toastOk('国际化设置已保存');
  } catch (e) {
    toastError(e);
  } finally {
    i18nSaving.value = false;
  }
}

const columns = [
  { title: '租户编码', key: 'code', width: 150, render: (t: Tenant) => h('span', { class: 'mono' }, t.code) },
  { title: '租户名称', key: 'name', minWidth: 140 },
  { title: '套餐', key: 'package', width: 100 },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (t: Tenant) =>
      h(NTag, { size: 'tiny', bordered: false, type: STATUS_MAP[t.status].type }, () => STATUS_MAP[t.status].label)
  },
  { title: '到期日', key: 'expireAt', width: 120 },
  {
    title: '用户数',
    key: 'userCount',
    width: 90,
    render: (t: Tenant) => h('span', { class: 'tabular' }, String(t.userCount))
  },
  { title: '负责人', key: 'ownerName', width: 100 },
  {
    title: '操作',
    key: 'ops',
    width: 100,
    render: (t: Tenant) =>
      h(
        NButton,
        {
          text: true,
          type: t.status === 'ACTIVE' ? 'warning' : 'success',
          size: 'tiny',
          disabled: t.status === 'EXPIRED',
          onClick: () => toggle(t)
        },
        () => (t.status === 'ACTIVE' ? '停用' : '启用')
      )
  }
];
</script>

<template>
  <AuditPage title="租户与国际化" desc="多租户套餐与有效期管理；默认语言、时区、日期格式、货币与周起始等全局展示口径">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <div class="filters">
        <NSelect
          v-model:value="query.status"
          size="small"
          clearable
          placeholder="租户状态"
          style="width: 130px"
          :options="[
            { label: '正常', value: 'ACTIVE' },
            { label: '已到期', value: 'EXPIRED' },
            { label: '已停用', value: 'DISABLED' }
          ]"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          clearable
          placeholder="编码 / 名称"
          style="width: 220px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
      </div>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增租户</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <PanelCard title="租户列表">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: Tenant) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无租户" size="small" />
          </template>
        </NDataTable>

        <div class="pager">
          <span class="pager-text">{{ rangeText }}</span>
          <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
          <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
          <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
            下一页
          </NButton>
        </div>
      </PanelCard>

      <PanelCard title="国际化设置">
        <div class="i18n-grid">
          <div class="f-row">
            <label>默认语言</label>
            <NSelect
              v-model:value="i18n.defaultLang"
              size="small"
              :options="[
                { label: '简体中文（zh-CN）', value: 'zh-CN' },
                { label: 'English（en-US）', value: 'en-US' }
              ]"
            />
          </div>
          <div class="f-row">
            <label>时区</label>
            <NSelect
              v-model:value="i18n.timezone"
              size="small"
              :options="[
                { label: '北京 / 上海（UTC+8）', value: 'Asia/Shanghai' },
                { label: 'UTC 标准时间', value: 'UTC' }
              ]"
            />
          </div>
          <div class="f-row">
            <label>日期格式</label>
            <NSelect
              v-model:value="i18n.dateFormat"
              size="small"
              :options="[
                { label: 'YYYY-MM-DD', value: 'YYYY-MM-DD' },
                { label: 'YYYY/MM/DD', value: 'YYYY/MM/DD' },
                { label: 'DD/MM/YYYY', value: 'DD/MM/YYYY' }
              ]"
            />
          </div>
          <div class="f-row">
            <label>货币</label>
            <NSelect
              v-model:value="i18n.currency"
              size="small"
              :options="[
                { label: '人民币（CNY）', value: 'CNY' },
                { label: '美元（USD）', value: 'USD' }
              ]"
            />
          </div>
          <div class="f-row">
            <label>周起始</label>
            <NSelect
              v-model:value="i18n.weekStart"
              size="small"
              :options="[
                { label: '周一', value: 'MONDAY' },
                { label: '周日', value: 'SUNDAY' }
              ]"
            />
          </div>
        </div>
        <div class="row-actions">
          <NButton size="small" type="primary" :loading="i18nSaving" @click="saveI18n">保存设置</NButton>
        </div>
      </PanelCard>
    </NSpin>

    <NModal v-model:show="createModal.show" preset="card" title="新增租户" style="width: 520px">
      <div class="form">
        <div class="f-row">
          <label>
            租户名称
            <i>*</i>
          </label>
          <NInput v-model:value="createModal.form.name" size="small" maxlength="64" />
        </div>
        <div class="f-row">
          <label>
            租户编码
            <i>*</i>
          </label>
          <NInput v-model:value="createModal.form.code" size="small" maxlength="32" placeholder="如 TENANT-DEMO" />
        </div>
        <div class="f-row">
          <label>套餐</label>
          <NSelect
            v-model:value="createModal.form.package"
            size="small"
            :options="[
              { label: '企业版', value: '企业版' },
              { label: '专业版', value: '专业版' },
              { label: '临时版', value: '临时版' }
            ]"
          />
        </div>
        <div class="f-row">
          <label>
            到期日
            <i>*</i>
          </label>
          <NDatePicker
            v-model:formatted-value="createModal.form.expireAt"
            type="date"
            value-format="yyyy-MM-dd"
            size="small"
            placeholder="选择到期日期"
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>负责人</label>
          <NInput v-model:value="createModal.form.ownerName" size="small" maxlength="32" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="createModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="createModal.saving" @click="submitCreate">保存</NButton>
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
  margin-bottom: 12px;
}
.dt :deep(.n-data-table-th) {
  padding: 10px 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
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
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.tabular) {
  font-variant-numeric: tabular-nums;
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
.i18n-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 16px;
  margin-bottom: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.f-row label {
  color: var(--pv-text-2);
}
.row-actions {
  display: flex;
  gap: 8px;
}
.form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
