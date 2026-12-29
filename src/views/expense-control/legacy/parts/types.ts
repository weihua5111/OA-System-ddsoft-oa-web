// 20261229-chenweihua：传统页部件共享类型（跨 SFC 传递的弹窗载荷）。
export interface PrecheckAdjustPayload {
  periodId: string;
  deptId: string;
  subjectId: string;
  amount: number;
  reason: string;
}
