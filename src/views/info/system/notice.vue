<script setup lang="ts">
/**
 * 信息平台 - 公告管理页（管理员）
 * 路由：/info/system/notice
 * 依赖：/fe/info-c/manage/notice/page、/fe/info-c/manage/notice/delete/{id}、
 *       /fe/info-c/interact/notice/publish（后端管理员口径拦截）。
 * 口径：
 * 1) 全员公告在 info_notice 里只有一行、服务所有可见用户，本行 is_read 表达不了任何人，
 *    所以列表的「已读」列对全员公告显示已读人数（来自 info_notice_read 明细），
 *    对个人消息（一人一行）才显示该人的已读/未读；
 * 2) 后端全局 Jackson 开了 write-numbers-as-strings，total/readCount 下发为字符串，
 *    参与显示与比较前先 Number()。
 */
import { computed, h, onMounted, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NInput,
  NModal,
  NPopconfirm,
  NRadio,
  NRadioGroup,
  NSelect,
  NSpace,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, SelectOption } from 'naive-ui';
import { fetchInfoNoticePage, saveInfoNoticePublish, saveInfoNoticeRevoke } from '@/service/api/info/interaction';
import type { InfoNotice, InfoNoticeSave } from '@/service/api/info/types';
import { fetchGetUserSelect } from '@/service/api/system/user';
import { useAuth } from '@/hooks/business/auth';
import { formatTime, requestErrorText, settleRequest } from '@/utils/info';

// 组件名与路由名保持一致：KeepAlive 的 include 按路由名收集，名字对不上就缓存不到
// eslint-disable-next-line vue/component-definition-name-casing -- 刻意用路由名（info_system_notice），不能用 PascalCase
defineOptions({ name: 'info_system_notice' });

const auth = useAuth();
const message = useMessage();

/** 后端写接口按管理员口径拦截，非管理员只给只读视图 */
const canManage = computed(() => auth.hasRole(['admin', 'superadmin']));

const list = ref<InfoNotice[]>([]);
const loading = ref(false);
const keyword = ref('');
const scopeFilter = ref<string | null>(null);
const pageNo = ref(1);
const pageSize = ref(20);
const total = ref(0);

const showModal = ref(false);
const saving = ref(false);
/** all=全员公告，user=指定单个接收人 */
const targetScope = ref<'all' | 'user'>('all');
const targetUser = ref<number | null>(null);
const userOptions = ref<SelectOption[]>([]);
const form = ref<{ title: string; content: string; url: string }>({ title: '', content: '', url: '' });

const scopeOptions = [
  { label: '全员公告', value: 'broadcast' },
  { label: '个人消息', value: 'personal' }
];

/** 类型取值来自后端写入点：notice=管理端发布，audit=审核结果，reply=回复提醒 */
const TYPE_TEXT: Record<string, string> = {
  notice: '公告',
  audit: '审核通知',
  reply: '回复提醒'
};

async function loadList() {
  loading.value = true;
  try {
    const { data, error } = await fetchInfoNoticePage({
      pageNo: pageNo.value,
      pageSize: pageSize.value,
      scope: scopeFilter.value || undefined,
      keyword: keyword.value.trim() || undefined
    });
    if (error) {
      message.error(error.message || '公告列表加载失败');
      return;
    }
    list.value = data?.list ?? [];
    total.value = Number(data?.total) || 0;
  } catch {
    message.error('公告列表加载失败');
  } finally {
    loading.value = false;
  }
}

async function loadUserOptions() {
  const result = await settleRequest(() => fetchGetUserSelect());
  if (!result.ok) return;
  userOptions.value = (result.data ?? []).map(item => ({
    label: `${item.nickName} (${item.userName})`,
    value: item.userId
  }));
}

function handleSearch() {
  pageNo.value = 1;
  loadList();
}

function handleReset() {
  keyword.value = '';
  scopeFilter.value = null;
  handleSearch();
}

function handlePageChange(page: number) {
  pageNo.value = page;
  loadList();
}

function handlePageSizeChange(size: number) {
  pageSize.value = size;
  pageNo.value = 1;
  loadList();
}

function openPublish() {
  targetScope.value = 'all';
  targetUser.value = null;
  form.value = { title: '', content: '', url: '' };
  if (!userOptions.value.length) loadUserOptions();
  showModal.value = true;
}

async function handlePublish() {
  const title = form.value.title.trim();
  const content = form.value.content.trim();
  if (!title) {
    message.warning('请填写公告标题');
    return;
  }
  if (!content) {
    message.warning('请填写公告内容');
    return;
  }
  if (targetScope.value === 'user' && targetUser.value === null) {
    message.warning('请选择接收人');
    return;
  }
  saving.value = true;
  try {
    // targetUserId 传空串即全员公告，这是后端的判定口径，不能用 null 代替
    const payload: InfoNoticeSave = {
      type: 'notice',
      title,
      content,
      url: form.value.url.trim(),
      targetUserId: targetScope.value === 'all' ? '' : String(targetUser.value)
    };
    const result = await settleRequest(() => saveInfoNoticePublish(payload));
    if (!result.ok) {
      message.error(requestErrorText(result.error, '公告发布失败'));
      return;
    }
    message.success('公告已发布');
    showModal.value = false;
    pageNo.value = 1;
    await loadList();
  } finally {
    saving.value = false;
  }
}

async function handleRevoke(row: InfoNotice) {
  const result = await settleRequest(() => saveInfoNoticeRevoke(row.id));
  if (!result.ok) {
    message.error(requestErrorText(result.error, '公告撤回失败'));
    return;
  }
  message.success('公告已撤回');
  // 撤掉当页最后一条要回退一页，否则停在空页上像是「列表没刷出来」
  if (list.value.length === 1 && pageNo.value > 1) {
    pageNo.value -= 1;
  }
  await loadList();
}

const columns = computed<DataTableColumns<InfoNotice>>(() => {
  const base: DataTableColumns<InfoNotice> = [
    { title: '标题', key: 'title', minWidth: 260, ellipsis: { tooltip: true } },
    {
      title: '类型',
      key: 'type',
      width: 110,
      render: row => {
        // 只认后端会写入的三种类型；出现域外值时把原值显示出来，而不是用「未知」把异常吞掉
        const text = TYPE_TEXT[row.type ?? ''];
        if (!text) return h(NTag, { size: 'small', bordered: false, type: 'default' }, () => String(row.type));
        return h(
          NTag,
          { size: 'small', bordered: false, type: row.type === 'notice' ? 'info' : 'default' },
          () => text
        );
      }
    },
    {
      title: '接收范围',
      key: 'targetUserId',
      width: 150,
      render: row => {
        if (!row.targetUserId) return '全员公告';
        // 接收人被删号时联表查不到姓名，退回账号ID：这是真实存在的事实，不做占位
        return row.targetUserName || row.targetUserId;
      }
    },
    {
      title: '已读',
      key: 'readCount',
      width: 130,
      render: row => {
        if (!row.targetUserId) {
          return `${Number(row.readCount) || 0} 人已读`;
        }
        return h(NTag, { size: 'small', bordered: false, type: row.isRead === '1' ? 'success' : 'warning' }, () =>
          row.isRead === '1' ? '已读' : '未读'
        );
      }
    },
    { title: '发布时间', key: 'createTime', width: 160, render: row => formatTime(row.createTime) }
  ];

  if (!canManage.value) return base;

  return [
    ...base,
    {
      title: '操作',
      key: 'actions',
      width: 100,
      render: row =>
        h(
          NPopconfirm,
          { onPositiveClick: () => handleRevoke(row) },
          {
            trigger: () => h(NButton, { size: 'small', quaternary: true, type: 'error' }, () => '撤回'),
            default: () => `撤回「${row.title}」？接收人的消息列表与未读数会同时去掉这条。`
          }
        )
    }
  ];
});

onMounted(loadList);
</script>

<template>
  <div class="info-notice-manage">
    <div class="filter-bar">
      <div class="filter-item">
        <span class="filter-label">标题</span>
        <NInput
          :value="keyword"
          placeholder="请输入公告标题"
          clearable
          style="width: 200px"
          @update:value="(val: string) => (keyword = val)"
          @keyup.enter="handleSearch"
        />
      </div>
      <div class="filter-item">
        <span class="filter-label">接收范围</span>
        <NSelect
          :value="scopeFilter"
          :options="scopeOptions"
          placeholder="全部"
          clearable
          style="width: 140px"
          @update:value="(val: string | null) => (scopeFilter = val)"
        />
      </div>
      <div class="filter-actions">
        <NButton @click="handleReset">重置</NButton>
        <NButton type="primary" @click="handleSearch">查询</NButton>
        <NButton v-if="canManage" type="primary" ghost @click="openPublish">发布公告</NButton>
      </div>
    </div>

    <NDataTable
      :columns="columns"
      :data="list"
      :row-key="(row: InfoNotice) => row.id"
      :loading="loading"
      :bordered="false"
      size="large"
      remote
      striped
      :pagination="{
        page: pageNo,
        pageSize,
        itemCount: total,
        showSizePicker: true,
        pageSizes: [10, 20, 50]
      }"
      @update:page="handlePageChange"
      @update:page-size="handlePageSizeChange"
    />

    <NModal
      :show="showModal"
      preset="card"
      title="发布公告"
      style="width: 640px"
      @update:show="(v: boolean) => (showModal = v)"
    >
      <div class="form-grid">
        <div class="form-row form-row-full">
          <label class="form-label required">标题</label>
          <NInput
            :value="form.title"
            placeholder="请输入公告标题"
            maxlength="200"
            show-count
            @update:value="(val: string) => (form.title = val)"
          />
        </div>
        <div class="form-row form-row-full">
          <label class="form-label required">内容</label>
          <NInput
            :value="form.content"
            type="textarea"
            placeholder="请输入公告内容"
            :autosize="{ minRows: 4, maxRows: 8 }"
            maxlength="1000"
            show-count
            @update:value="(val: string) => (form.content = val)"
          />
        </div>
        <div class="form-row form-row-full">
          <label class="form-label">接收范围</label>
          <NSpace align="center" :size="16">
            <NRadioGroup :value="targetScope" @update:value="(val: 'all' | 'user') => (targetScope = val)">
              <NSpace>
                <NRadio value="all">全员公告</NRadio>
                <NRadio value="user">指定接收人</NRadio>
              </NSpace>
            </NRadioGroup>
            <NSelect
              v-if="targetScope === 'user'"
              :value="targetUser"
              :options="userOptions"
              placeholder="请选择接收人"
              filterable
              style="width: 240px"
              @update:value="(val: number | null) => (targetUser = val)"
            />
          </NSpace>
        </div>
        <div class="form-row form-row-full">
          <label class="form-label">跳转链接</label>
          <NInput
            :value="form.url"
            placeholder="选填，点击公告可跳转的地址"
            maxlength="500"
            @update:value="(val: string) => (form.url = val)"
          />
        </div>
      </div>
      <template #footer>
        <div class="modal-footer">
          <NButton @click="showModal = false">取消</NButton>
          <NButton type="primary" :loading="saving" @click="handlePublish">发布</NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.info-notice-manage {
  /* 20261119-chenweihua：外层容器已有内边距，这里再留 16px 会双层留白，故去掉自身四周内边距 */
  padding: 0;
}

.filter-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 20px;
  margin-bottom: 16px;
}

.filter-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.filter-label {
  font-size: 13px;
  color: rgb(var(--text-color-2));
  white-space: nowrap;
}

.filter-actions {
  display: flex;
  gap: 8px;
  margin-left: auto;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px 20px;
}

.form-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.form-row-full {
  grid-column: 1 / -1;
}

.form-label {
  font-size: 13px;
  color: rgb(var(--text-color-2));
}

.form-label.required::before {
  margin-right: 4px;
  color: rgb(var(--error-color));
  content: '*';
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
