<script setup lang="ts">
// 20261115-mavis：注册审核状态查询与补正。
// 依赖：demo/identity.ts（idb.requests / fixRegister / ROLE_LABEL）。
// 被依赖：路由 /procurement/register/status。
// 约束：审核结论以既有准入审核队列为准；被驳回时可提交补正说明，改回待审状态。
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ROLE_LABEL, fixRegister, idb } from '../../demo/identity';
import type { RegisterRequest } from '../../demo/identity';
import PqSiteShell from '../components/PqSiteShell.vue';

defineOptions({ name: 'PqSiteRegisterStatus' });

const router = useRouter();

const keyword = ref('');
const fixTarget = ref<RegisterRequest | null>(null);
const fixNote = ref('');
const error = ref('');

/** 弹窗宽度走动态绑定（与伙伴模块既有 modalStyle 口径一致） */
const fixModalStyle = { width: '560px' };

const requests = computed(() => {
  const q = keyword.value.trim();
  const all = idb.requests;
  if (!q) return all;
  return all.filter(r => `${r.partySnapshot}${r.id}`.includes(q));
});

function statusText(status: string): string {
  const map: Record<string, string> = {
    submitted: '待审核',
    approved: '已通过',
    rejected: '已驳回',
    fixing: '补正中'
  };
  return map[status] ?? status;
}

function statusTagType(status: string): 'default' | 'info' | 'success' | 'warning' | 'error' {
  if (status === 'approved') return 'success';
  if (status === 'rejected') return 'error';
  if (status === 'fixing') return 'warning';
  return 'info';
}

function openFix(row: RegisterRequest): void {
  fixTarget.value = row;
  fixNote.value = '';
  error.value = '';
}

function onFixSubmit(): void {
  if (!fixTarget.value) return;
  if (!fixNote.value.trim()) {
    error.value = '请填写补正说明';
    return;
  }
  try {
    fixRegister(fixTarget.value.id, fixNote.value.trim());
    fixTarget.value = null;
  } catch (e) {
    error.value = e instanceof Error ? e.message : '补正提交失败';
  }
}
</script>

<template>
  <PqSiteShell>
    <div class="page">
      <header class="head">
        <h1>注册进度</h1>
        <p>注册申请进入伙伴准入审核队列，结论以审核结果为准</p>
      </header>

      <section class="filters">
        <NInput
          :value="keyword"
          placeholder="搜索主体名称或申请编号"
          clearable
          @update:value="(v: unknown) => (keyword = v as string)"
        />
        <NButton @click="router.push('/procurement/register')">新建注册申请</NButton>
      </section>

      <section class="list-wrap">
        <div v-if="requests.length" class="list">
          <div v-for="r in requests" :key="r.id" class="item">
            <div class="item-main">
              <div class="item-title">{{ r.partySnapshot }}</div>
              <div class="item-meta">
                <span>编号 {{ r.id }}</span>
                <span>{{ ROLE_LABEL[r.role] }}</span>
                <span>提交于 {{ r.submittedAt.slice(0, 10) }}</span>
              </div>
              <div v-if="r.conclusion" class="item-note">结论：{{ r.conclusion }}</div>
              <div v-if="r.rejectReason" class="item-note err">驳回理由：{{ r.rejectReason }}</div>
              <div v-if="r.fixHistory.length" class="item-note">
                补正记录 {{ r.fixHistory.length }} 次，最近：{{ r.fixHistory[r.fixHistory.length - 1].note }}
              </div>
            </div>
            <div class="item-side">
              <NTag size="small" :bordered="false" :type="statusTagType(r.status)">
                {{ statusText(r.status) }}
              </NTag>
              <NButton v-if="r.status === 'rejected'" size="tiny" quaternary class="fix-btn" @click="openFix(r)">
                提交补正
              </NButton>
            </div>
          </div>
        </div>
        <NEmpty v-else description="还没有注册申请记录" class="empty" />
      </section>
    </div>

    <NModal
      :show="fixTarget !== null"
      preset="card"
      title="提交补正说明"
      :style="fixModalStyle"
      @update:show="(v: boolean) => (v ? null : (fixTarget = null))"
    >
      <NForm label-placement="left" label-width="80" size="small">
        <NFormItem label="补正说明">
          <NInput
            :value="fixNote"
            type="textarea"
            placeholder="说明已补充的资料与整改内容"
            @update:value="(v: unknown) => (fixNote = v as string)"
          />
        </NFormItem>
      </NForm>
      <NAlert v-if="error" type="error" :bordered="false" class="err">{{ error }}</NAlert>
      <template #footer>
        <div class="modal-actions">
          <NButton @click="fixTarget = null">取消</NButton>
          <NButton type="primary" @click="onFixSubmit">提交</NButton>
        </div>
      </template>
    </NModal>
  </PqSiteShell>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
/* 20261115-chenweihua：页头标题与说明改一行显示（基线对齐），窄屏放不下时整段换行 */
.head {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 12px;
}
.head h1 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: var(--pv-text);
}
.head p {
  margin: 0;
  font-size: 13px;
  color: var(--pv-muted);
}
.filters {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 12px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
.filters .n-input {
  flex: 1 1 auto;
  max-width: 320px;
}
.list-wrap {
  padding: 4px 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
.list {
  display: flex;
  flex-direction: column;
}
.item {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 4px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.item:last-child {
  border-bottom: 0;
}
.item-main {
  min-width: 0;
}
.item-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.item-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-top: 4px;
  font-size: 12px;
  color: var(--pv-faint);
}
.item-note {
  margin-top: 4px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.item-note.err {
  color: var(--pv-error);
}
.item-side {
  flex: 0 0 auto;
  text-align: right;
}
.fix-btn {
  padding: 0;
  margin-top: 6px;
  color: var(--pv-primary);
}
.empty {
  padding: 32px 0;
}
.err {
  margin-top: 12px;
}
.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
