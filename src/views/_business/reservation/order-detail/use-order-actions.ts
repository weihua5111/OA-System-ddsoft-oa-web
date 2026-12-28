/**
 * 20261009-audit
 * 订单详情页「动作编排」composable：原因弹窗 / 改期 / 改人 / 线下收款四组状态与处理函数。
 *
 * 为什么抽出来：order-detail/index.vue 原本 581 行，超过《项目编码规范-定制版》§「新增文件
 * `.vue` 不超过 500 行」的限制。这里承载的是编排逻辑（哪个动作弹哪个层、提交后如何刷新），
 * 与视图的呈现（步骤条/时间轴/表单快照/凭证区）本就是两件事，拆开后两边都能独立测试。
 *
 * 视图侧只保留：路由取参、detail 拉取、步骤条与凭证模式的派生计算。
 * 本模块通过参数接收 `detail`（由视图持有），动作成功后统一走 refreshAfterAction 回写它，
 * 因此不持有第二份详情状态，不存在两个真源。
 */
import { computed, ref } from 'vue';
import type { Ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  acceptOrder,
  approvalOrder,
  cancelOrder,
  confirmOrder,
  fetchOrderDetail,
  fetchOrderPayList,
  fetchServiceRuntimeConfig,
  fetchSlots,
  payConfirm,
  rescheduleOrder,
  transferOrder
} from '@/service/api/reservation';
import { usePortalText } from '@/hooks/reservation';

export function useOrderActions(orderId: string, detail: Ref<Api.Reservation.OrderDetail | null>) {
  const router = useRouter();
  const { t } = usePortalText();

  /** 直提动作进行中（用于顶部主操作区按钮 loading 与防重入） */
  const acting = ref('');
  /** 原因弹窗提交中 */
  const reasonSaving = ref(false);

  function errMessage(e: unknown, fallback: string) {
    return (e as { message?: string })?.message || fallback;
  }

  function notifyError(e: unknown, fallback: string) {
    window.$message?.error(errMessage(e, fallback));
  }

  function notifySuccess(text: string) {
    window.$message?.success(text);
  }

  /** 无弹层动作的统一提交壳：防重入 → 业务失败提示且不刷新 → 成功提示并刷新详情 */
  function runDirect(action: string, run: () => Promise<{ error?: unknown } | null | undefined>) {
    if (acting.value) return;
    acting.value = action;
    run()
      .then(res => {
        if (res?.error) {
          notifyError(res.error, '操作失败');
          return undefined;
        }
        notifySuccess('操作成功');
        return refreshAfterAction();
      })
      .catch((e: unknown) => {
        notifyError(e, '操作失败');
      })
      .finally(() => {
        acting.value = '';
      });
  }

  const reasonVisible = ref(false);
  const reason = ref('');
  const pendingAction = ref('');
  /**
   * 原因弹窗标题：按动作类型显示对应文案，纯原因弹层。
   * 20261009-audit：`reject` 分支原为 `t('action', 'accept')` —— 既是写错的键，
   * 键又不在文案表里，界面上会直接显示 "accept"。改为语义正确的 `t('action','reject')`（受理驳回）。
   */
  const reasonTitle = computed(() => {
    switch (pendingAction.value) {
      case 'reject_approval':
        return t('action', 'reject_approval');
      case 'reject':
        return t('action', 'reject');
      case 'provider_reject':
        return t('action', 'provider_reject');
      default:
        return t('action', 'cancel');
    }
  });

  /** 改期面板：需要先按服务与日期范围拉时段，再选一个 */
  const rescheduleVisible = ref(false);
  const rescheduleSlots = ref<Api.Reservation.Slot[]>([]);
  const rescheduleSlotId = ref<string | null>(null);
  const rescheduleLoading = ref(false);
  const rescheduleSaving = ref(false);

  /** 改人面板：目标受约人 + 转派原因 */
  const transferVisible = ref(false);
  const transferTarget = ref('');
  const transferReason = ref('');
  const transferSaving = ref(false);

  /**
   * 线下收款确认（P3-8 支付闭环）：
   * 后端 buildActions 在 PENDING_PAYMENT 下发 pay 动作，这里弹窗收集
   * 金额/渠道/流水号后调 /reservation/pay/confirm，状态机 PAY 推进到 SUBMITTED。
   */
  const payVisible = ref(false);
  const payAmount = ref<number | null>(null);
  const payChannel = ref('offline');
  const payTradeNo = ref('');
  const paySaving = ref(false);
  /** 支付流水（详情页支付区块展示） */
  const pays = ref<Api.Reservation.OrderPay[]>([]);

  /** slotMode 由服务运行时配置决定，缺省 interval（滚动时段） */
  const slotMode = ref<Api.Reservation.SlotMode>('interval');

  async function loadPayList() {
    const res = await fetchOrderPayList(orderId);
    pays.value = res.data ?? [];
  }

  async function confirmPay() {
    if (!payAmount.value || payAmount.value <= 0) return;
    paySaving.value = true;
    try {
      const res = await payConfirm({
        orderId,
        amount: payAmount.value,
        channel: payChannel.value,
        tradeNo: payTradeNo.value || undefined
      });
      if (res.error) {
        notifyError(res.error, '收款失败');
        return;
      }
      payVisible.value = false;
      payAmount.value = null;
      payChannel.value = 'offline';
      payTradeNo.value = '';
      const detailRes = await fetchOrderDetail(orderId);
      detail.value = detailRes.data;
      loadPayList().catch(() => {});
      notifySuccess('收款已确认');
    } catch (e) {
      // 20261008-审计修复：补 catch 防 Uncaught (in promise)
      // eslint-disable-next-line no-console
      console.error('[order-detail] pay confirm failed:', e);
      notifyError(e, '收款失败');
    } finally {
      paySaving.value = false;
    }
  }

  /** 时间轴里去掉秒，跨天只留日期：日期间隔查询要的是 yyyy-MM-dd，秒会直接查空 */
  function dayRange() {
    const base = detail.value?.slotTime ? new Date(detail.value.slotTime) : new Date();
    const from = new Date(base);
    const to = new Date(base);
    to.setDate(to.getDate() + 13);
    const fmt = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return { dateFrom: fmt(from), dateTo: fmt(to) };
  }

  /**
   * 改期：选新时段后调 rescheduleOrder 改这一张单。
   * 20261007-chenweihua（P4 审计修复）：原实现把 reschedule 跳到 /reservation/book 新建向导，
   * 用户在新向导提交会 submitOrder 生成第二张单，原单时间纹丝不动 —— 静默脏数据。
   * 接口 rescheduleOrder 早已存在却零调用，说明是漏接不是未做。
   */
  async function openReschedule() {
    const serviceId = detail.value?.serviceId;
    if (!serviceId) return;
    rescheduleVisible.value = true;
    rescheduleLoading.value = true;
    rescheduleSlotId.value = null;
    // 20261009-audit：原来没有 finally —— 时段接口一旦失败，rescheduleLoading 就永远停在 true，
    // 弹窗里的 NSpin 一直转、`v-if="!rescheduleLoading"` 的日历永远不渲染，用户被卡死在这个弹窗上。
    // 这里只补 finally（失败照旧向上抛，由调用方的 catch 兜底：请求层已弹全局错误提示）。
    try {
      const [cfg, slots] = await Promise.all([
        fetchServiceRuntimeConfig(serviceId),
        fetchSlots({ serviceId, ...dayRange() })
      ]);
      slotMode.value = cfg.data?.slotMode ?? 'interval';
      rescheduleSlots.value = slots.data ?? [];
    } finally {
      rescheduleLoading.value = false;
    }
  }

  async function confirmReschedule() {
    if (!rescheduleSlotId.value) return;
    rescheduleSaving.value = true;
    try {
      const res = await rescheduleOrder({
        id: orderId,
        newSlotId: rescheduleSlotId.value,
        changeFields: ['slotId']
      });
      if (res.error) {
        notifyError(res.error, '改期失败');
        return;
      }
      rescheduleVisible.value = false;
      const detailRes = await fetchOrderDetail(orderId);
      detail.value = detailRes.data;
      notifySuccess('改期成功');
    } catch (e) {
      // 20261008-审计修复：补 catch 防 Uncaught (in promise)
      // eslint-disable-next-line no-console
      console.error('[order-detail] reschedule failed:', e);
      notifyError(e, '改期失败');
    } finally {
      rescheduleSaving.value = false;
    }
  }

  /** 改人：转派给另一个受约人，与改期是两个独立动作（原来两个按钮走同一个 handler） */
  async function confirmTransfer() {
    if (!transferTarget.value) return;
    transferSaving.value = true;
    try {
      const res = await transferOrder({
        orderId,
        toUserId: transferTarget.value,
        reason: transferReason.value
      });
      if (res.error) {
        notifyError(res.error, '转派失败');
        return;
      }
      transferVisible.value = false;
      transferTarget.value = '';
      transferReason.value = '';
      const detailRes = await fetchOrderDetail(orderId);
      detail.value = detailRes.data;
      notifySuccess('转派成功');
    } catch (e) {
      // 20261008-审计修复：补 catch 防 Uncaught (in promise)
      // eslint-disable-next-line no-console
      console.error('[order-detail] transfer failed:', e);
      notifyError(e, '转派失败');
    } finally {
      transferSaving.value = false;
    }
  }

  function onAction(action: string) {
    // 需要原因弹窗的动作：取消 / 审批驳回 / 受理驳回 / 受约人拒单。
    // 20261009-audit：`provider_reject` 归在这一组里 —— 拒单必须填意见（后端强校验），
    // 所以它和 cancel 一样是「先收原因、再提交」。原先函数末尾还有一段
    // `if (action === 'provider_reject') { pendingAction = action; reasonVisible = true; }`，
    // 与这里完全重复且永远走不到（本分支已经 return），属于死代码，已删除。
    // 真正的提交在 confirmCancel() 的 provider_reject 分支里（confirmType=provider + accepted=false + opinion）。
    if (action === 'cancel' || action === 'reject_approval' || action === 'reject' || action === 'provider_reject') {
      pendingAction.value = action;
      reasonVisible.value = true;
      return;
    }
    if (action === 'reschedule') {
      openReschedule().catch((e: unknown) => notifyError(e, '时段加载失败'));
      return;
    }
    if (action === 'transfer') {
      transferVisible.value = true;
      return;
    }
    // P3-8 支付闭环：PENDING_PAYMENT 下发的 pay 动作走收款确认弹窗
    if (action === 'pay') {
      payAmount.value = null;
      payChannel.value = 'offline';
      payTradeNo.value = '';
      payVisible.value = true;
      return;
    }
    // 20261009-audit 补齐：approve/accept 为直接提交，result 走结果确认。
    // 受理接口后端本期新增（POST /reservation/order/accept），此前 submitted 态动作无落点。
    if (action === 'approve') {
      runDirect(action, () => approvalOrder({ id: orderId, approved: true }));
      return;
    }
    if (action === 'accept') {
      runDirect(action, () => acceptOrder({ id: orderId, accepted: true }));
      return;
    }
    // provider_confirm 由后端按 ASSIGNED 状态推断 confirmType=provider，无需显式传
    if (action === 'provider_confirm') {
      runDirect(action, () => confirmOrder({ id: orderId }));
      return;
    }
    if (action === 'applicant_confirm' || action === 'confirm' || action === 'result') {
      runDirect(action, () => confirmOrder({ id: orderId }));
      return;
    }
    // 20261228-chenweihua：result_confirmed 下发的「去评价」原先没有分支，点击静默无反应
    if (action === 'review') {
      router.push({ path: '/reservation/review', query: { orderId } });
      return;
    }
    // start/finish 进执行页完成服务表单与结果录入（ExecuteSubmitCmd 支持 action 推断）
    if (action === 'start' || action === 'finish') {
      router.push(`/reservation/execute?orderId=${orderId}`);
    }
  }

  /** 动作成功后刷新详情（动作栏与状态随状态机变化） */
  function refreshAfterAction() {
    return fetchOrderDetail(orderId)
      .then((res: { data?: Api.Reservation.OrderDetail | null; error?: unknown }) => {
        detail.value = res.data ?? null;
        loadPayList().catch(() => {});
      })
      .catch(() => {});
  }

  /** 原因弹窗提交：按 pendingAction 分发到取消/审批驳回/受理驳回/受约人拒单 */
  async function confirmCancel() {
    if (!reason.value || reasonSaving.value) return;
    const action = pendingAction.value;
    reasonSaving.value = true;
    try {
      let res: { error?: unknown } | undefined;
      if (action === 'reject_approval') {
        res = await approvalOrder({ id: orderId, approved: false, comment: reason.value });
      } else if (action === 'reject') {
        res = await acceptOrder({ id: orderId, accepted: false, comment: reason.value });
      } else if (action === 'provider_reject') {
        res = await confirmOrder({ id: orderId, confirmType: 'provider', accepted: false, opinion: reason.value });
      } else {
        res = await cancelOrder({ id: orderId, reason: reason.value });
      }
      // 20261228-chenweihua：业务失败时保留弹窗与已填原因，便于修改重试
      if (res?.error) {
        notifyError(res.error, '提交失败');
        return;
      }
      reasonVisible.value = false;
      reason.value = '';
      pendingAction.value = '';
      notifySuccess('操作成功');
      // 20261009-audit：原来这里写成 `refreshAfterAction().catch(() => {})`，
      // 但 refreshAfterAction 内部已经有 `.catch(() => {})`，返回的 promise 永不 reject，
      // 挂在这里的 catch 是走不到的死代码，已去掉。
      refreshAfterAction();
    } catch (e) {
      // 20261008-审计修复：补 catch 防 Uncaught (in promise)
      // eslint-disable-next-line no-console
      console.error('[order-detail] submit failed:', e);
      notifyError(e, '提交失败');
    } finally {
      reasonSaving.value = false;
    }
  }

  /** 流水方向标签：退款 / 收款 */
  function payDirectionLabel(direction?: string) {
    return direction === 'refund' ? '退费' : '收款';
  }

  /** 流水状态标签：未知值回落原值，空值回落 '--' */
  function payStatusLabel(status?: string) {
    const map: Record<string, string> = {
      success: '支付成功',
      paid: '已支付',
      pending: '待处理',
      failed: '支付失败',
      refunded: '已退款',
      closed: '已关闭'
    };
    if (!status) return '--';
    return map[status] ?? status;
  }

  /** 支付流水列：方向/渠道/金额/流水号/时间 */
  const payColumns = [
    {
      // 20261228-chenweihua：该列内容是「收款/退费」，原先错用 pay_flow（支付流水）做表头
      title: '方向',
      key: 'direction',
      width: 80,
      render: (row: Api.Reservation.OrderPay) => payDirectionLabel(row.direction)
    },
    {
      title: t('action', 'pay_channel'),
      key: 'payChannel',
      width: 120,
      render: (row: Api.Reservation.OrderPay) => t('action', row.payChannel ? `ch_${row.payChannel}` : 'ch_offline')
    },
    {
      title: t('action', 'pay_amount'),
      key: 'amount',
      width: 110,
      render: (row: Api.Reservation.OrderPay) => `¥${Number(row.amount ?? 0).toFixed(2)}`
    },
    { title: t('action', 'pay_trade_no'), key: 'tradeNo', ellipsis: { tooltip: true } },
    {
      title: t('nav', 'f_time'),
      key: 'paidTime',
      width: 170,
      render: (row: Api.Reservation.OrderPay) => row.paidTime ?? row.createTime ?? ''
    }
  ];

  return {
    acting,
    reasonSaving,
    reasonVisible,
    reason,
    pendingAction,
    reasonTitle,
    rescheduleVisible,
    rescheduleSlots,
    rescheduleSlotId,
    rescheduleLoading,
    rescheduleSaving,
    transferVisible,
    transferTarget,
    transferReason,
    transferSaving,
    payVisible,
    payAmount,
    payChannel,
    payTradeNo,
    paySaving,
    pays,
    slotMode,
    payColumns,
    payDirectionLabel,
    payStatusLabel,
    loadPayList,
    confirmPay,
    openReschedule,
    confirmReschedule,
    confirmTransfer,
    onAction,
    confirmCancel
  };
}
