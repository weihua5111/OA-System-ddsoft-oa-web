<template>
  <div class="author-center">
    <n-grid :cols="3" :x-gap="20" :y-gap="20" responsive="screen" item-responsive>
      <n-gi span="3">
        <n-card class="hero-card" :bordered="false">
          <div class="hero-content">
            <div class="user-block">
              <n-avatar round :size="64" :src="userInfo.avatar" />
              <div class="user-meta">
                <div class="user-name">{{ userInfo.name || '我' }}</div>
                <div class="user-sub">问答中心 · 我的积分</div>
              </div>
            </div>
            <div class="points-block">
              <div class="points-cell big">
                <div class="label">可用积分</div>
                <div class="value">{{ account?.availablePoints ?? 0 }}</div>
              </div>
              <div class="points-cell">
                <div class="label">冻结中</div>
                <div class="value">{{ account?.frozenPoints ?? 0 }}</div>
              </div>
              <div class="points-cell">
                <div class="label">总积分</div>
                <div class="value">{{ account?.totalPoints ?? 0 }}</div>
              </div>
              <n-button type="primary" @click="loadAll">刷新</n-button>
            </div>
          </div>
        </n-card>
      </n-gi>

      <n-gi span="2">
        <n-card title="积分流水" :bordered="false">
          <template #header-extra>
            <n-pagination
              v-model:page="pageNo"
              :page-size="pageSize"
              :item-count="total"
              :on-update:page="onPageChange"
              size="small"
              show-size-picker
              :page-sizes="[10, 20, 50]"
              @update:page-size="onPageSizeChange"
            />
          </template>

          <n-data-table
            :columns="columns"
            :data="records"
            :loading="loading"
            :bordered="false"
            size="medium"
            :row-key="(r) => r.id"
          />
        </n-card>
      </n-gi>

      <n-gi span="1">
        <n-card title="积分规则" :bordered="false">
          <ul class="rule-list">
            <li>提问时可设置悬赏积分，系统将立即从可用积分中冻结相应数额。</li>
            <li>悬赏被答主采纳后，冻结积分将自动结算给答主。</li>
            <li>若长时间未被采纳，悬赏积分会退还到可用积分。</li>
            <li>积分流水可在此页查看，便于对账。</li>
          </ul>
        </n-card>
      </n-gi>
    </n-grid>
  </div>
</template>

<script setup lang="tsx">
import { h, onMounted, ref } from 'vue';
import { NTag, NText, useMessage } from 'naive-ui';

import { fetchPointsAccount, fetchPointsRecords } from '@/service/api/community/answer';
import { getLocale } from '@/utils/format';

defineOptions({ name: 'AuthorCenter' });

const message = useMessage();
const account = ref<{
  userId?: number;
  userName?: string;
  totalPoints?: number;
  frozenPoints?: number;
  availablePoints?: number;
  updateTime?: string;
} | null>(null);
const records = ref<any[]>([]);
const loading = ref(false);
const pageNo = ref(1);
const pageSize = ref(20);
const total = ref(0);
const userInfo = ref<{ name?: string; avatar?: string }>({});

const columns = [
  {
    title: '时间',
    key: 'createTime',
    width: 170,
    render(row: any) {
      return h(NText, { depth: 3 }, formatDate(row.createTime));
    }
  },
  {
    title: '类型',
    key: 'bizTypeName',
    width: 110,
    render(row: any) {
      const map: Record<string, 'warning' | 'success' | 'info' | 'error' | 'default'> = {
        REWARD_FREEZE: 'warning',
        REWARD_SETTLE: 'success',
        REWARD_REFUND: 'info',
        ANSWER_REWARD: 'success',
        DAILY_SIGN: 'info',
        ADMIN_ADJUST: 'default'
      };
      return h(
        NTag,
        { type: map[row.bizType] ?? 'default', size: 'small', bordered: false },
        { default: () => row.bizTypeName || row.bizType }
      );
    }
  },
  {
    title: '变动',
    key: 'delta',
    width: 100,
    render(row: any) {
      const v = Number(row.delta || 0);
      const sign = v > 0 ? '+' : '';
      const color = v > 0 ? '#52c41a' : v < 0 ? '#ff4d4f' : '#999';
      return h('span', { style: { color, fontWeight: 600 } }, `${sign}${v}`);
    }
  },
  {
    title: '可用积分',
    key: 'afterPoints',
    width: 100,
    render(row: any) {
      return h('span', {}, String(row.afterPoints ?? 0));
    }
  },
  {
    title: '说明',
    key: 'remark',
    render(row: any) {
      return h(NText, { depth: 2 }, row.remark || '-');
    }
  }
];

function formatDate(t?: string) {
  if (!t) return '-';
  try {
    return new Date(t).toLocaleString(getLocale());
  } catch {
    return t;
  }
}

async function loadAccount() {
  try {
    account.value = await fetchPointsAccount();
    if (account.value?.userName) {
      userInfo.value.name = account.value.userName;
    }
  } catch (e: any) {
    message.warning('积分账户加载失败');
    account.value = null;
  }
}

async function loadRecords() {
  loading.value = true;
  try {
    const res: any = await fetchPointsRecords(pageNo.value, pageSize.value);
    records.value = res.records || res.list || [];
    total.value = res.total || 0;
  } catch {
    records.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

async function loadAll() {
  await Promise.all([loadAccount(), loadRecords()]);
}

function onPageChange(p: number) {
  pageNo.value = p;
  loadRecords();
}
function onPageSizeChange(p: number) {
  pageSize.value = p;
  pageNo.value = 1;
  loadRecords();
}

onMounted(loadAll);
</script>

<style scoped lang="scss">
.author-center {
  padding: 16px;
  min-height: 100%;
  background: #f5f7fb;
}

.hero-card {
  background: linear-gradient(135deg, #4f7cff 0%, #6f42c1 100%);
  color: #fff;

  :deep(.n-card__content) {
    padding: 0;
  }
}

.hero-content {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 24px;
  flex-wrap: wrap;
  gap: 16px;
}

.user-block {
  display: flex;
  align-items: center;
  gap: 16px;
}

.user-name {
  font-size: 20px;
  font-weight: 600;
}

.user-sub {
  font-size: 12px;
  opacity: 0.85;
  margin-top: 4px;
}

.points-block {
  display: flex;
  align-items: center;
  gap: 28px;
}

.points-cell {
  text-align: center;

  .label {
    font-size: 12px;
    opacity: 0.85;
  }
  .value {
    font-size: 22px;
    font-weight: 600;
    margin-top: 4px;
  }

  &.big .value {
    font-size: 32px;
  }
}

.rule-list {
  margin: 0;
  padding-left: 18px;
  color: #555;
  line-height: 1.9;
}
</style>
