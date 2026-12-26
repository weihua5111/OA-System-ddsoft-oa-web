<script setup lang="ts">
// 20261209-chenweihua：伙伴角色工作台（经销商 / 服务商 / 代理商）——按角色聚合待办、指标与常用入口。
// 依赖：demo/portal-role（角色聚合口径）、demo/portal（门户身份）、demo/portal-payment、demo/portal-aftersales、demo/service。
// 被依赖：路由 /partner/workbench、/partner/workbench/:role。
// 约束：工作台不新建业务口径，待办与指标一律调用各域既有判定；伙伴切换走门户身份，门户页与工作台永远是同一身份。
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NTag } from 'naive-ui';
import WecomIcon from '@/views/wecom/components/WecomIcon.vue';
import {
  AUTH_EXPIRING_DAYS,
  ROLE_KEYS,
  type RoleKey,
  authsOf,
  isAuthExpiringSoon,
  pendingRateTickets,
  roleEntries,
  roleMeta,
  rolePartners,
  roleStats,
  roleTodos,
  ticketsOf
} from '../demo/portal-role';
import { ptdb, setPortalPartner } from '../demo/portal';
import { billsOf, creditOf, isBillOverdue } from '../demo/portal-payment';
import { casesOf, openCasesOf } from '../demo/portal-aftersales';
import { isOpenStatus, isResponseOverdue, ticketStatusLabel } from '../demo/service';
import PvPage from '../components/PvPage.vue';
// 20261226-chenweihua：面板说明收成标题旁问号悬停提示
import PvHelpTip from '../components/PvHelpTip.vue';

defineOptions({ name: 'PartnerRoleWorkbench' });

const route = useRoute();
const router = useRouter();

const role = computed<RoleKey>(() => {
  const r = route.params.role;
  const key = Array.isArray(r) ? r[0] : r;
  return ROLE_KEYS.includes(key as RoleKey) ? (key as RoleKey) : 'dealer';
});
const meta = computed(() => roleMeta[role.value]);
const partners = computed(() => rolePartners(role.value));
const pid = computed(() => {
  const inRole = partners.value.some(p => p.id === ptdb.partnerId);
  return inRole ? ptdb.partnerId : (partners.value[0]?.id ?? '');
});
const partnerOptions = computed(() => partners.value.map(p => ({ label: p.shortName, value: p.id })));

// 工作台与门户共用一个身份指针：回退选中的伙伴要同步写回，否则跳门户看到的是另一个伙伴
watch(
  pid,
  id => {
    if (id && id !== ptdb.partnerId) setPortalPartner(id);
  },
  { immediate: true }
);

const stats = computed(() => roleStats(pid.value, role.value));
const todos = computed(() => roleTodos(pid.value, role.value));
const entries = computed(() => roleEntries(role.value));

// 常用入口宫格与 /wecom/workbench 同款：3 列 × 2 行 = 每页 6 个，超出走分页
const QUICK_PAGE_SIZE = 6;
const quickPage = ref(1);
const quickTotalPages = computed(() => Math.max(1, Math.ceil(entries.value.length / QUICK_PAGE_SIZE)));
const pagedEntries = computed(() =>
  entries.value.slice((quickPage.value - 1) * QUICK_PAGE_SIZE, quickPage.value * QUICK_PAGE_SIZE)
);
// 切角色会让入口清单整体换一批，页码必须回到第一页，否则会停在一个空页上
watch(role, () => {
  quickPage.value = 1;
});
function prevQuickPage(): void {
  if (quickPage.value > 1) quickPage.value -= 1;
}
function nextQuickPage(): void {
  if (quickPage.value < quickTotalPages.value) quickPage.value += 1;
}
const auths = computed(() => authsOf(pid.value));
const credit = computed(() => creditOf(pid.value));
const bills = computed(() => billsOf(pid.value));
const overdueBills = computed(() => bills.value.filter(isBillOverdue));
const tickets = computed(() => ticketsOf(pid.value));
const toRate = computed(() => pendingRateTickets(pid.value));

const roleOptions = ROLE_KEYS.map(k => ({ label: roleMeta[k].label, value: k }));
const levelTagType: Record<string, 'error' | 'warning' | 'info'> = {
  error: 'error',
  warning: 'warning',
  info: 'info'
};

function switchRole(key: RoleKey): void {
  router.push(`/partner/workbench/${key}`);
}
function switchPartner(id: string | null): void {
  if (id) setPortalPartner(id);
}
/**
 * 待办定位：自助门户整页下线后，待办与入口一律指向伙伴域现存的业务页，直接站内跳转。
 */
async function locate(target: string): Promise<void> {
  await router.push(target);
}
/** 入口路径统一走 locate */
function openEntry(path: string): void {
  locate(path);
}
</script>

<template>
  <PvPage :title="`${meta.label}工作台`" :desc="meta.desc">
    <template #actions>
      <NSelect :value="role" :options="roleOptions" class="role-sel" @update:value="(v: RoleKey) => switchRole(v)" />
      <NSelect
        :value="pid || null"
        :options="partnerOptions"
        placeholder="选择伙伴"
        filterable
        class="partner-sel"
        @update:value="switchPartner"
      />
    </template>

    <NAlert v-if="!partners.length" type="warning" title="该角色下暂无合格伙伴">
      只有主档「合格」且角色在役的伙伴可进入角色工作台；请到伙伴主数据调整状态或角色。
    </NAlert>

    <template v-else>
      <NGrid cols="1 s:2 m:4" :x-gap="12" :y-gap="12" responsive="screen">
        <NGi v-for="s in stats" :key="s.key">
          <div class="stat-card">
            <div class="stat-value">{{ s.value }}</div>
            <div class="stat-label">{{ s.label }}</div>
            <div class="stat-hint">{{ s.hint }}</div>
          </div>
        </NGi>
      </NGrid>

      <div class="wb-row">
        <section class="wb-panel">
          <!-- 20261226-chenweihua：面板说明由整块文字收成标题旁问号悬停提示，不再占版面 -->
          <div class="wb-head">
            <h3 class="wb-title">待办（{{ todos.length }} 项）</h3>
            <PvHelpTip>待办与对应业务页同源判定；点击「定位」直接跳到可处理的位置。</PvHelpTip>
          </div>
          <div v-if="!todos.length" class="wb-empty">当前没有需要处理的待办。</div>
          <div v-for="t in todos" :key="t.key" class="todo-row">
            <NTag size="small" :type="levelTagType[t.level]" :bordered="false">
              {{ t.level === 'error' ? '紧急' : t.level === 'warning' ? '重要' : '提示' }}
            </NTag>
            <span class="todo-text">{{ t.text }}</span>
            <NButton size="tiny" quaternary type="primary" @click="locate(t.target)">定位</NButton>
          </div>
        </section>

        <!-- 常用入口：外观与 /wecom/workbench 的「常用入口」一致（卡片 + 主色下划线标题 + 3 列宫格） -->
        <section class="wb-panel quick-card">
          <div class="card-header">
            <div class="card-title">
              <span class="card-title-btn wecom-tab-label">
                <WecomIcon name="zap" :size="14" color="rgb(var(--primary-color))" />
                <span>常用入口</span>
                <span class="wecom-tab-badge">{{ entries.length }}</span>
              </span>
            </div>
          </div>
          <div class="quick-grid">
            <div
              v-for="e in pagedEntries"
              :key="e.label"
              class="quick-item"
              role="button"
              tabindex="0"
              @click="openEntry(e.path)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="quick-icon-wrap" :style="{ backgroundColor: e.color }">
                <WecomIcon :name="e.icon" :size="18" color="#fff" />
              </div>
              <span class="quick-name" :title="e.label">{{ e.label }}</span>
            </div>
          </div>
          <div v-if="entries.length > QUICK_PAGE_SIZE" class="quick-pagination">
            <button class="quick-page-btn" :disabled="quickPage === 1" @click="prevQuickPage">
              <WecomIcon name="chevron-left" :size="14" color="rgb(var(--text-2))" />
            </button>
            <span class="quick-page-info">{{ quickPage }} / {{ quickTotalPages }}</span>
            <button class="quick-page-btn" :disabled="quickPage === quickTotalPages" @click="nextQuickPage">
              <WecomIcon name="chevron-right" :size="14" color="rgb(var(--text-2))" />
            </button>
          </div>
        </section>
      </div>

      <section class="wb-panel">
        <!-- 20261226-chenweihua：面板说明由整块文字收成标题旁问号悬停提示，不再占版面 -->
        <div class="wb-head">
          <h3 class="wb-title">授权与授信（{{ auths.length }} 份）</h3>
          <PvHelpTip>
            可用授信 {{ credit.available }} 万 / 额度 {{ credit.limit }} 万；授权
            {{ AUTH_EXPIRING_DAYS }} 天内到期会进待办。
          </PvHelpTip>
        </div>
        <div v-for="a in auths" :key="a.id" class="line-row">
          <span class="line-main">{{ a.authNo }} · {{ a.regions.join('、') }} · {{ a.lines.join('、') }}</span>
          <span class="line-sub">
            {{ a.validFrom }} ~ {{ a.validTo }} · 额度 {{ a.creditLimit }} 万
            <NTag v-if="isAuthExpiringSoon(a)" size="tiny" type="warning" :bordered="false">临期</NTag>
          </span>
        </div>
        <div v-if="!auths.length" class="wb-empty">该伙伴暂无授权记录。</div>
      </section>

      <section v-if="role === 'service'" class="wb-panel">
        <!-- 20261226-chenweihua：面板说明由整块文字收成标题旁问号悬停提示，不再占版面 -->
        <div class="wb-head">
          <h3 class="wb-title">我的工单（{{ tickets.length }} 单）</h3>
          <PvHelpTip>
            未完结 {{ tickets.filter(isOpenStatus).length }} 单 · 响应超时
            {{ tickets.filter(isResponseOverdue).length }} 单 · 待评价 {{ toRate.length }} 单。
          </PvHelpTip>
        </div>
        <div v-for="t in tickets.slice(0, 6)" :key="t.id" class="line-row">
          <span class="line-main">{{ t.ticketNo }} · {{ t.title }}</span>
          <span class="line-sub">{{ ticketStatusLabel[t.status] }} · {{ t.createdAt }}</span>
        </div>
        <NButton size="small" quaternary type="primary" @click="locate('/partner/tickets')">进入服务工单</NButton>
      </section>

      <section v-else class="wb-panel">
        <!-- 20261226-chenweihua：面板说明由整块文字收成标题旁问号悬停提示，不再占版面 -->
        <div class="wb-head">
          <h3 class="wb-title">账单与渠道单据</h3>
          <PvHelpTip>
            账单 {{ bills.length }} 张（逾期 {{ overdueBills.length }} 张）· 售后单 {{ casesOf(pid).length }} 单（处理中
            {{ openCasesOf(pid).length }} 单）。
          </PvHelpTip>
        </div>
        <NButton size="small" quaternary type="primary" @click="locate('/partner/reconciliation')">
          进入付款与发票
        </NButton>
        <!-- 20261209-chenweihua：伙伴侧无售后办理页（自助门户下线），售后单在渠道订单页跟单，故只给一个落点 -->
        <NButton size="small" quaternary type="primary" @click="locate('/partner/channel-orders')">
          进入渠道单据与售后
        </NButton>
      </section>
    </template>
  </PvPage>
</template>

<style scoped>
.role-sel {
  width: 120px;
}
.partner-sel {
  width: 180px;
}
.stat-card {
  padding: 14px 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
.stat-value {
  font-size: 22px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.stat-label {
  margin-top: 2px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.stat-hint {
  margin-top: 4px;
  font-size: 12px;
  color: var(--pv-muted);
}
.wb-panel {
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
/* 20261226-chenweihua：面板标题行——标题与问号提示同一行，替代原整块说明文字 */
.wb-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.wb-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.wb-empty {
  font-size: 12px;
  color: var(--pv-muted);
}
.todo-row {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 6px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.todo-text {
  flex: 1 1 auto;
  font-size: 13px;
  line-height: 1.6;
  color: var(--pv-text);
}
/* 待办在左、常用入口在右同一行；
   常用入口宽度固定（宫格 3 列 + 48px 图标块，宽度一变图标块就跟着挤），
   待办吃掉剩余宽度（待办行是长文本，宽度必须随容器伸缩）。 */
.wb-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  gap: 12px;
  align-items: stretch;
}
@media (max-width: 900px) {
  .wb-row {
    grid-template-columns: minmax(0, 1fr);
  }
}
/* ── 常用入口：与 /wecom/workbench 的 .right-card / .quick-* 同款观感 ── */
.quick-card {
  display: flex;
  flex-direction: column;
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--line-color);
  border-radius: 14px;
  box-shadow: var(--shadow-1);
  transition:
    transform 0.25s,
    border-color 0.25s,
    box-shadow 0.25s;
}
.quick-card:hover {
  transform: translateY(-3px);
  border-color: color-mix(in srgb, rgb(var(--primary-color)) 45%, var(--line-color));
  box-shadow: 0 10px 24px -8px color-mix(in srgb, rgb(var(--primary-color)) 18%, rgba(0, 0, 0, 0.12));
}
.card-header {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}
.card-title {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
}
.quick-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
  flex: 1;
  min-height: 0;
  align-content: start;
}
.quick-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 4px 6px;
  border-radius: 10px;
  cursor: pointer;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-2);
  transition:
    transform 0.2s ease,
    background-color 0.2s ease,
    color 0.2s ease,
    box-shadow 0.2s ease;
}
.quick-item:hover {
  background: color-mix(in srgb, rgb(var(--primary-color)) 8%, var(--mix-base));
  color: rgb(var(--primary-color));
  transform: translateY(-2px);
  box-shadow: 0 4px 10px color-mix(in srgb, rgb(var(--primary-color)) 10%, transparent);
}
.quick-icon-wrap {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: 12px;
}
.quick-name {
  max-width: 100%;
  font-size: 14px;
  line-height: 1.3;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.quick-pagination {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  gap: 10px;
  margin-top: 12px;
}
.quick-page-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border: 1px solid var(--line-color);
  background: rgb(var(--container-bg-color));
  border-radius: 6px;
  cursor: pointer;
  transition:
    transform 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease;
}
.quick-page-btn:hover:not(:disabled) {
  border-color: rgb(var(--primary-color));
  color: rgb(var(--primary-color));
}
.quick-page-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.quick-page-info {
  font-size: 12px;
  color: var(--text-2);
}
.line-row {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 6px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.line-main {
  font-size: 13px;
  color: var(--pv-text);
}
.line-sub {
  font-size: 12px;
  color: var(--pv-muted);
}
</style>

<!--
  常用入口标题的「选中态 line tab」观感（主色文字 + 2px 主色下划线 + .wecom-tab-badge 红色角标）
  与 /wecom/workbench 共用同一份规则，不在本页另抄一份，避免两处走样。
-->
<style scoped src="../../../styles/css/wecom-tabs.css"></style>
