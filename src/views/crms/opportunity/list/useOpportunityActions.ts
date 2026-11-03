/**
 * 商机列表的动作层
 *
 * 20261027-chenweihua：把「弹窗状态 + 提交 + 行内/工具栏动作」从页面里抽出来 ——
 * 全部商机这一页的按钮有 20 多个，全堆在页面里会把页面顶到 600 行以上，
 * 而这些动作与「怎么取数、怎么渲染」是两件事，分开后页面只剩结构。
 */
import { ref } from 'vue';
import type { Ref } from 'vue';
import { useRouter } from 'vue-router';
import { useDialog, useMessage } from 'naive-ui';
import {
  convertCrmOpportunityToOrder,
  crmContactApi,
  crmOpportunityApi,
  crmTaskApi,
  transferCrmOpportunity
} from '@/service/api/crms';
import type { CrmOpportunity, CrmTeamMember } from '@/types/api/crms';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import type { OpportunityFormSubmit } from './components/opportunityForm';

interface Options {
  /** 人员下拉选项（转移目标 / 协作人） */
  userOptions: Ref<CrmPickerOption[]>;
  /** 写操作完成后的回调（清勾选 + 通知刷新） */
  onWrite: () => void;
}

export interface OpportunityActions {
  // 弹窗状态
  formShow: Ref<boolean>;
  editingOpportunity: Ref<CrmOpportunity | null>;
  transferShow: Ref<boolean>;
  transferringOpportunity: Ref<CrmOpportunity | null>;
  teamShow: Ref<boolean>;
  teamingOpportunity: Ref<CrmOpportunity | null>;
  followupShow: Ref<boolean>;
  followupTarget: Ref<CrmOpportunity | null>;
  submitting: Ref<boolean>;
  // 行内动作
  goDetail: (row: CrmOpportunity) => void;
  openCreate: () => void;
  openEdit: (row: CrmOpportunity) => void;
  openTransfer: (row: CrmOpportunity) => void;
  openTeam: (row: CrmOpportunity) => void;
  openProduct: (row: CrmOpportunity) => void;
  openFollowup: (row: CrmOpportunity) => void;
  goSms: (row: CrmOpportunity) => void;
  goTask: (row: CrmOpportunity) => void;
  goExpense: (row: CrmOpportunity) => void;
  handleCall: (row: CrmOpportunity) => void;
  handleRemove: (row: CrmOpportunity) => void;
  handleConvert: (row: CrmOpportunity) => Promise<void>;
  handleWon: (row: CrmOpportunity) => Promise<void>;
  // 提交
  submitForm: (payload: OpportunityFormSubmit) => Promise<void>;
  submitTransfer: (payload: { ownerId: string; reason: string }) => Promise<void>;
  submitTeam: (team: CrmTeamMember[]) => Promise<void>;
}

export function useOpportunityActions(options: Options): OpportunityActions {
  const router = useRouter();
  const message = useMessage();
  const dialog = useDialog();

  const formShow = ref(false);
  const editingOpportunity = ref<CrmOpportunity | null>(null);
  const transferShow = ref(false);
  const transferringOpportunity = ref<CrmOpportunity | null>(null);
  const teamShow = ref(false);
  const teamingOpportunity = ref<CrmOpportunity | null>(null);
  const followupShow = ref(false);
  const followupTarget = ref<CrmOpportunity | null>(null);
  const submitting = ref(false);

  function goDetail(row: CrmOpportunity): void {
    router.push({ path: '/crms/opportunity/detail', query: { id: row.id } });
  }

  function openCreate(): void {
    editingOpportunity.value = null;
    formShow.value = true;
  }

  function openEdit(row: CrmOpportunity): void {
    editingOpportunity.value = row;
    formShow.value = true;
  }

  function openTransfer(row: CrmOpportunity): void {
    transferringOpportunity.value = row;
    transferShow.value = true;
  }

  function openTeam(row: CrmOpportunity): void {
    teamingOpportunity.value = row;
    teamShow.value = true;
  }

  /**
   * 打开产品报价。
   *
   * 20261029-chenweihua：原型里「产品报价」是一整页（《确认报价》/《选择产品》），
   * 不是弹窗 —— 这里改成路由跳转。
   */
  function openProduct(row: CrmOpportunity): void {
    router.push({ path: '/crms/opportunity/quote/confirm', query: { id: row.id } });
  }

  function openFollowup(row: CrmOpportunity): void {
    followupTarget.value = row;
    followupShow.value = true;
  }

  function goSms(row: CrmOpportunity): void {
    router.push({
      path: '/crms/marketing/sms-task',
      query: { targetType: 'opportunity', targetIds: row.id }
    });
  }

  function goTask(row: CrmOpportunity): void {
    router.push({ path: '/crms/office/task', query: { bizType: 'opportunity', bizId: row.id } });
  }

  function goExpense(row: CrmOpportunity): void {
    router.push({
      path: '/crms/finance/expense',
      query: { opportunityId: row.id, customerId: row.customerId, customerName: row.customerName ?? '' }
    });
  }

  async function handleCall(row: CrmOpportunity): Promise<void> {
    if (!row.contactId) {
      message.warning('该商机未关联联系人，无法拨号');
      return;
    }
    try {
      const contact = await crmContactApi.detail(row.contactId);
      if (!contact.phone) {
        message.warning('该联系人未登记手机号');
        return;
      }
      // 20261027-chenweihua：模块内没有软电话/呼叫接口，先走系统拨号协议。
      window.location.href = `tel:${contact.phone}`;
    } catch {
      // 20261027-chenweihua：请求层已冒泡。
    }
  }

  function handleRemove(row: CrmOpportunity): void {
    dialog.warning({
      title: '删除商机',
      content: `确认删除商机「${row.oppName}」？删除后不可恢复。`,
      positiveText: '确认删除',
      negativeText: '取消',
      onPositiveClick: async () => {
        try {
          await crmOpportunityApi.remove(row.id);
          message.success('商机已删除');
          options.onWrite();
        } catch {
          // 20261027-chenweihua：请求层已冒泡。
        }
      }
    });
  }

  async function handleConvert(row: CrmOpportunity): Promise<void> {
    try {
      const orderId = await convertCrmOpportunityToOrder(row.id);
      message.success('已转为订单');
      router.push({ path: '/crms/order/detail', query: { id: orderId } });
    } catch {
      // 20261027-chenweihua：请求层已冒泡。
    }
  }

  /** 工具栏「成交商机」：把商机标记为成交 */
  async function handleWon(row: CrmOpportunity): Promise<void> {
    try {
      await crmOpportunityApi.update({ id: row.id, status: 'won', stage: 'won' });
      message.success('已标记为成交商机');
      options.onWrite();
    } catch {
      // 20261027-chenweihua：请求层已冒泡。
    }
  }

  /**
   * 提交商机表单。
   *
   * 20261028-chenweihua：原型《添加商机》表单里勾了「创建跟进任务」会带出跟进人 /
   * 下次跟进 / 提醒方式 / 跟进内容 —— 商机表没有「下次跟进」列，这几项落的是**任务**表。
   * 任务要挂到商机上就得先有商机 id，所以这里先建商机再建任务。
   */
  async function submitForm(payload: OpportunityFormSubmit): Promise<void> {
    submitting.value = true;
    try {
      let opportunityId = payload.opportunity.id;
      if (payload.opportunity.id) {
        await crmOpportunityApi.update(payload.opportunity);
        message.success('商机已更新');
      } else {
        opportunityId = await crmOpportunityApi.create(payload.opportunity);
        message.success('商机已创建');
      }
      if (payload.followup && opportunityId) {
        await crmTaskApi.create({
          title: `跟进 ${payload.opportunity.oppName}`,
          taskType: 'followup',
          bizType: 'opportunity',
          bizId: opportunityId,
          bizName: payload.opportunity.oppName,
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
    const target = transferringOpportunity.value;
    if (!target) return;
    submitting.value = true;
    try {
      const option = options.userOptions.value.find(item => item.value === payload.ownerId);
      await transferCrmOpportunity(target.id, {
        ownerId: payload.ownerId,
        ownerName: option?.name ?? option?.label,
        deptId: option?.deptId,
        deptName: option?.deptName,
        reason: payload.reason
      });
      message.success('商机已转移');
      transferShow.value = false;
      options.onWrite();
    } catch {
      // 20261027-chenweihua：请求层已冒泡。
    } finally {
      submitting.value = false;
    }
  }

  async function submitTeam(team: CrmTeamMember[]): Promise<void> {
    const target = teamingOpportunity.value;
    if (!target) return;
    submitting.value = true;
    try {
      await crmOpportunityApi.update({ id: target.id, team });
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
    editingOpportunity,
    transferShow,
    transferringOpportunity,
    teamShow,
    teamingOpportunity,
    followupShow,
    followupTarget,
    submitting,
    goDetail,
    openCreate,
    openEdit,
    openTransfer,
    openTeam,
    openProduct,
    openFollowup,
    goSms,
    goTask,
    goExpense,
    handleCall,
    handleRemove,
    handleConvert,
    handleWon,
    submitForm,
    submitTransfer,
    submitTeam
  };
}
