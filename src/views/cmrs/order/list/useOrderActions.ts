/**
 * 订单列表的动作层
 *
 * 20261027-chenweihua：把「弹窗状态 + 提交 + 行内/工具栏动作」从页面里抽出来 ——
 * 全部订单这一页的按钮有 20 多个，全堆在页面里会把页面顶到 500 行以上，
 * 而这些动作与「怎么取数、怎么渲染」是两件事。
 */
import { ref } from 'vue';
import type { Ref } from 'vue';
import { useRouter } from 'vue-router';
import { useDialog, useMessage } from 'naive-ui';
import { crmApprovalApi, crmOrderApi, crmTaskApi, revokeCrmApproval, submitCrmOrder } from '@/service/api/cmrs';
import type { CrmApprovalQuery, CrmOrder, CrmTeamMember } from '@/types/api/cmrs';
import type { CrmPickerOption } from '@/views/cmrs/utils/crm-picker';
import type { OrderFormSubmit } from './components/orderForm';

/**
 * 审批单查询参数。
 *
 * 20261027-chenweihua：前端 DTO 的 CrmApprovalQuery 没有 bizId，而后端 ApprovalQuery 有，
 * 撤销审批要按「哪张订单的哪条审批单」精确定位，这里补一个本地扩展字段。
 */
interface ApprovalListQuery extends CrmApprovalQuery {
  bizId?: string | null;
}

/**
 * 订单转移接口是否已就绪。
 *
 * 20261027-chenweihua：后端目前只有客户 / 线索 / 商机的转移接口，订单的还没有 ——
 * 在后端包 BP-09 交付前，按钮点了直接提示「接口尚未接入」，
 * 好过发一个必然 404 的请求再弹一串看不懂的英文。
 */
const ORDER_TRANSFER_READY = false;

interface Options {
  /** 人员下拉选项（转移目标 / 协作人） */
  userOptions: Ref<CrmPickerOption[]>;
  /** 写操作完成后的回调（清勾选 + 通知刷新） */
  onWrite: () => void;
}

export interface OrderActions {
  formShow: Ref<boolean>;
  editingOrder: Ref<CrmOrder | null>;
  submitting: Ref<boolean>;
  transferShow: Ref<boolean>;
  transferringOrder: Ref<CrmOrder | null>;
  teamShow: Ref<boolean>;
  teamingOrder: Ref<CrmOrder | null>;
  followupShow: Ref<boolean>;
  followupTarget: Ref<CrmOrder | null>;
  goDetail: (row: CrmOrder) => void;
  openCreate: () => void;
  openEdit: (row: CrmOrder) => void;
  openTransfer: (row: CrmOrder) => void;
  openTeam: (row: CrmOrder) => void;
  openFollowup: (row: CrmOrder) => void;
  handleRemove: (row: CrmOrder) => void;
  handleSubmit: (row: CrmOrder) => Promise<void>;
  handleRevoke: (row: CrmOrder) => Promise<void>;
  submitForm: (payload: OrderFormSubmit) => Promise<void>;
  submitTransfer: (payload: { ownerId: string; reason: string }) => Promise<void>;
  submitTeam: (team: CrmTeamMember[]) => Promise<void>;
}

export function useOrderActions(options: Options): OrderActions {
  const router = useRouter();
  const message = useMessage();
  const dialog = useDialog();

  const formShow = ref(false);
  const editingOrder = ref<CrmOrder | null>(null);
  const submitting = ref(false);
  const transferShow = ref(false);
  const transferringOrder = ref<CrmOrder | null>(null);
  const teamShow = ref(false);
  const teamingOrder = ref<CrmOrder | null>(null);
  const followupShow = ref(false);
  const followupTarget = ref<CrmOrder | null>(null);

  function goDetail(row: CrmOrder): void {
    router.push({ path: '/cmrs/order/detail', query: { id: row.id } });
  }

  function openCreate(): void {
    editingOrder.value = null;
    formShow.value = true;
  }

  function openEdit(row: CrmOrder): void {
    editingOrder.value = row;
    formShow.value = true;
  }

  function openTransfer(row: CrmOrder): void {
    transferringOrder.value = row;
    transferShow.value = true;
  }

  function openTeam(row: CrmOrder): void {
    teamingOrder.value = row;
    teamShow.value = true;
  }

  function openFollowup(row: CrmOrder): void {
    followupTarget.value = row;
    followupShow.value = true;
  }

  function handleRemove(row: CrmOrder): void {
    dialog.warning({
      title: '删除订单',
      content: `确认删除订单「${row.orderName}」？删除后不可恢复。`,
      positiveText: '确认删除',
      negativeText: '取消',
      onPositiveClick: async () => {
        try {
          await crmOrderApi.remove(row.id);
          message.success('订单已删除');
          options.onWrite();
        } catch {
          // 20261027-chenweihua：请求层已冒泡。
        }
      }
    });
  }

  async function handleSubmit(row: CrmOrder): Promise<void> {
    try {
      await submitCrmOrder(row.id);
      message.success('订单已提交审批');
      options.onWrite();
    } catch {
      // 20261027-chenweihua：请求层已冒泡。
    }
  }

  /**
   * 撤销审批：订单自身没有撤销接口，按业务单据反查待审批的审批单再撤。
   */
  async function handleRevoke(row: CrmOrder): Promise<void> {
    try {
      const query: ApprovalListQuery = {
        bizType: 'order',
        bizId: row.id,
        status: 'approving',
        pageNum: 1,
        pageSize: 1
      };
      const res = await crmApprovalApi.page(query);
      const approval = res.rows[0];
      if (!approval) {
        message.warning('未找到该订单进行中的审批单');
        return;
      }
      await revokeCrmApproval(approval.id);
      message.success('已撤销审批');
      options.onWrite();
    } catch {
      // 20261027-chenweihua：请求层已冒泡。
    }
  }

  /**
   * 提交订单表单。
   *
   * 20261028-chenweihua：原型《添加订单》底部有两个按钮 ——
   * 「保存订单」存成未提交，「提交审批」存完直接走提交审批。
   * 表单里勾了「创建跟进任务」时还会一并建一条跟进任务（订单表没有下次跟进列）。
   */
  async function submitForm(payload: OrderFormSubmit): Promise<void> {
    submitting.value = true;
    try {
      let orderId = payload.order.id;
      if (payload.order.id) {
        await crmOrderApi.update(payload.order);
        message.success('订单已更新');
      } else {
        orderId = await crmOrderApi.create(payload.order);
        message.success('订单已创建');
      }
      if (payload.submitApproval && orderId) {
        await submitCrmOrder(orderId);
        message.success('订单已提交审批');
      }
      if (payload.followup && orderId) {
        await crmTaskApi.create({
          title: `跟进 ${payload.order.orderName}`,
          taskType: 'followup',
          bizType: 'order',
          bizId: orderId,
          bizName: payload.order.orderName,
          deadline: payload.followup.deadline,
          content: payload.followup.content || undefined,
          ownerId: payload.followup.ownerId ?? undefined,
          ownerName: payload.followup.ownerName || undefined,
          remark: payload.followup.remark
        });
        message.success('跟进任务已创建');
      }
      formShow.value = false;
      options.onWrite();
    } catch {
      // 20261027-chenweihua：请求层已冒泡，不重复弹一次。
    } finally {
      submitting.value = false;
    }
  }

  async function submitTransfer(payload: { ownerId: string; reason: string }): Promise<void> {
    const target = transferringOrder.value;
    if (!target) return;
    if (!ORDER_TRANSFER_READY) {
      message.info('订单转移接口尚未接入后端（后端包 BP-09），转移弹窗已按原型实现');
      transferShow.value = false;
      return;
    }
    submitting.value = true;
    try {
      const option = options.userOptions.value.find(item => item.value === payload.ownerId);
      await crmOrderApi.update({
        id: target.id,
        ownerId: payload.ownerId,
        ownerName: option?.name ?? option?.label
      });
      message.success('订单已转移');
      transferShow.value = false;
      options.onWrite();
    } catch {
      // 20261027-chenweihua：请求层已冒泡。
    } finally {
      submitting.value = false;
    }
  }

  async function submitTeam(team: CrmTeamMember[]): Promise<void> {
    const target = teamingOrder.value;
    if (!target) return;
    submitting.value = true;
    try {
      await crmOrderApi.update({ id: target.id, team });
      message.success('协作人已更新');
      teamShow.value = false;
      options.onWrite();
    } catch {
      // 20261027-chenweihua：请求层已冒泡。
    } finally {
      submitting.value = false;
    }
  }

  return {
    formShow,
    editingOrder,
    submitting,
    transferShow,
    transferringOrder,
    teamShow,
    teamingOrder,
    followupShow,
    followupTarget,
    goDetail,
    openCreate,
    openEdit,
    openTransfer,
    openTeam,
    openFollowup,
    handleRemove,
    handleSubmit,
    handleRevoke,
    submitForm,
    submitTransfer,
    submitTeam
  };
}
