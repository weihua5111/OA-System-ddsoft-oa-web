/**
 * 财务单据审批动作（回款 / 退款 / 报销共用）
 *
 * 20261026-chenweihua：三个单据的审批命令结构一致（result + remark），
 * 状态推进逻辑也一致（提交审批生成审批单 → 审批回写单据与审批单），
 * 抽成组合式函数是为了让三页的审批口径完全相同 ——
 * 同一张单在回款页能审批、在报销页找不到审批按钮，是最容易被当成 bug 的那种不一致。
 */
import { ref } from 'vue';
import type { Ref } from 'vue';
import { useMessage } from 'naive-ui';
import type { CrmApprovalAction, CrmApprovalActionCmd } from '@/types/api/crms';

/** 审批请求函数（各单据的 approve 接口） */
export type FinanceApproveFn = (id: string, body: CrmApprovalActionCmd) => Promise<void>;

export interface FinanceApproveController {
  /** 审批弹窗显隐 */
  show: Ref<boolean>;
  /** 本次审批结果 */
  result: Ref<CrmApprovalAction>;
  /** 提交中 */
  submitting: Ref<boolean>;
  /** 打开审批弹窗 */
  open: (id: string, action: CrmApprovalAction) => void;
  /** 提交审批意见 */
  submit: (remark: string) => Promise<void>;
}

export function useFinanceApprove(approveFn: FinanceApproveFn): FinanceApproveController {
  const message = useMessage();
  const show = ref(false);
  const result = ref<CrmApprovalAction>('approved');
  const targetId = ref('');
  const submitting = ref(false);

  function open(id: string, action: CrmApprovalAction): void {
    targetId.value = id;
    result.value = action;
    show.value = true;
  }

  async function submit(remark: string): Promise<void> {
    if (!targetId.value) return;
    submitting.value = true;
    try {
      await approveFn(targetId.value, { result: result.value, remark });
      message.success(result.value === 'approved' ? '审批已通过' : '审批已否决');
      show.value = false;
    } catch {
      // 20261026-chenweihua：请求层已冒泡，不重复弹一次。
    } finally {
      submitting.value = false;
    }
  }

  return { show, result, submitting, open, submit };
}
