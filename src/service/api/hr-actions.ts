// 20261117-chenweihua：B4-T2 人事专用动作端点客户端（后台态生效路径改接）。
// 依赖：@/service/request（统一请求层，规范 §1.2 不新建 axios 实例）。被依赖：demo/{doc-actions,
// attendance-effects,payroll-effects}、hr 各页后台态分支、analysis/{dashboard,report}。
// 约束：与 hr.ts 同口径——传输类失败 flat-resolve 须原样抛出（assertNoTransportError），
// 业务码错误由请求层 re-throw 并全局弹后端 msg（不静默回退假数据）；本模块不 catch 不吞错。
// 端点契约真源：oa-service flowengine-hr-api 各 Controller（B0~B4 动作端点）。
import { request } from '@/service/request';

function assertNoTransportError(resp: any): void {
  if (resp && typeof resp === 'object' && 'error' in resp && resp.error) throw resp.error;
}
function unwrap(resp: any): any {
  return resp?.data ?? resp;
}
async function post(url: string, data?: any, params?: Record<string, any>): Promise<any> {
  const resp = await request({ url, method: 'post', data, params });
  assertNoTransportError(resp);
  return unwrap(resp);
}
async function get(url: string, params?: Record<string, any>): Promise<any> {
  const resp = await request({ url, method: 'get', params });
  assertNoTransportError(resp);
  return unwrap(resp);
}

// ===== 核心四单据（onboarding/regularization/transfer/offboarding）=====
/** 生效（单事务联动：建档/转正/异动/离职+年假结算），POST /hr/{resource}/{id}/effect */
export async function hrEffect(resource: string, id: string): Promise<void> {
  await post(`/hr/${resource}/${id}/effect`);
}
/** 状态标记 submit/approve/reject/cancel/resubmit，POST /hr/{resource}/{id}/action?action=&comment= */
export async function hrDocAction(
  resource: string,
  id: string,
  opts: { action: string; comment?: string }
): Promise<void> {
  await post(`/hr/${resource}/${id}/action`, undefined, { action: opts.action, comment: opts.comment || undefined });
}

// ===== 假勤单据（attRequest 专用六端点，submit 含冻结、reject/cancel 含解冻、effect 五类联动）=====
export type HrAttAction = 'submit' | 'approve' | 'reject' | 'cancel' | 'effect' | 'resubmit';
export async function hrAttAction(id: string, action: HrAttAction, comment?: string): Promise<void> {
  const params = action === 'approve' || action === 'reject' ? { comment: comment || undefined } : undefined;
  await post(`/hr/attRequest/${id}/${action}`, undefined, params);
}
/** 日汇总重算（员工不存在/无班次返回 null；锁定月拒绝），POST /hr/attendanceDaily/recalc?userId=&date= */
export async function hrRecalcDaily(userId: string, date: string): Promise<any> {
  return post('/hr/attendanceDaily/recalc', undefined, { userId, date });
}
/** 月报刷新（daily 聚合 upsert，锁定行跳过），POST /hr/attendanceMonthly/refresh?month= */
export async function hrRefreshMonthly(month: string): Promise<void> {
  await post('/hr/attendanceMonthly/refresh', undefined, { month });
}
/** 月报锁定/解锁（幂等），POST /hr/attendanceMonthly/{id}/lock|unlock */
export async function hrLockMonthly(id: string, lock: boolean): Promise<void> {
  await post(`/hr/attendanceMonthly/${id}/${lock ? 'lock' : 'unlock'}`);
}

// ===== 薪酬核算（payrollRun 流水线 + payrollDetail 签收/mine）=====
/** 新建核算单（draftId 幂等/同月同 scope 拒在服务层），返回 run id 字符串 */
export async function hrCreateRun(cmd: { month: string; scopeDeptIds: string[]; draftId?: string }): Promise<string> {
  const data: any = { month: cmd.month, scopeDeptIds: cmd.scopeDeptIds };
  // 草稿 id 仅数字串（雪花）透传；演示态确定性键（PYR*）不发后端，由后端生成
  if (cmd.draftId && /^\d+$/.test(cmd.draftId)) data.draftId = cmd.draftId;
  return post('/hr/payrollRun', data);
}
/** 一键核算（block 整批拒绝携带 issues），返回 {ok,msg,issues,detailCount} */
export async function hrRunPayroll(id: string): Promise<any> {
  return post(`/hr/payrollRun/${id}/run`);
}
export async function hrApproveRun(id: string): Promise<void> {
  await post(`/hr/payrollRun/${id}/approve`);
}
export async function hrArchiveRun(id: string): Promise<void> {
  await post(`/hr/payrollRun/${id}/archive`);
}
/** 发放登记（paidTime+voucher），POST /hr/payrollRun/{id}/pay */
export async function hrPayRun(id: string, cmd: { paidTime?: string; voucher?: string }): Promise<void> {
  await post(`/hr/payrollRun/${id}/pay`, cmd);
}
/** 工资条签收（本人或 PAY_VIEW 代签，服务层裁决），POST /hr/payrollDetail/{id}/receipt */
export async function hrReceipt(id: string): Promise<void> {
  await post(`/hr/payrollDetail/${id}/receipt`);
}
/** 本人工资条（month 可选空=全部月份，B4-T2），GET /hr/payrollDetail/mine */
export async function hrMyPayslips(month?: string): Promise<any[]> {
  const rows = await get('/hr/payrollDetail/mine', month ? { month } : undefined);
  return Array.isArray(rows) ? rows : [];
}

// ===== 招聘 Offer / 绩效 / 培训自助（talent 专用端点）=====
/** 人才跟进追加（B4-T4 Important-1：通用 PUT 的 HrTalentCmd 无 follows 字段会静默丢跟进），
 * POST /hr/talent/{id}/follow——只提交 text，time/by 服务端赋值（审计防伪造），成功后调用方 reload talents 装配刷新 */
export async function hrTalentFollow(id: string, text: string): Promise<void> {
  await post(`/hr/talent/${id}/follow`, { text });
}
/** 培训自助取消（hr:trn:view+服务层本人/维护权校验；仅 enrolled 可取消、cancelled 幂等短路、释放名额），
 * POST /hr/trainingEnrollment/{id}/cancel（B3 专为自助设，employee 无 trn:edit 不走通用 PUT） */
export async function hrTrainingEnrollmentCancel(id: string): Promise<void> {
  await post(`/hr/trainingEnrollment/${id}/cancel`);
}
/** 接受 Offer（sent→accepted+入职投影；过期自动转 expired+沉淀），返回 {message,onboardingId} */
export async function hrAcceptOffer(id: string): Promise<any> {
  return post(`/hr/offer/${id}/accept`);
}
/** 拒绝/过期沉淀人才库，POST /hr/offer/{id}/deposit?reason=rejected|expired */
export async function hrDepositOffer(id: string, reason: 'rejected' | 'expired'): Promise<void> {
  await post(`/hr/offer/${id}/deposit`, undefined, { reason });
}
/** Offer 非联动状态标记 submit/approve/back，POST /hr/offer/{id}/action?action= */
export async function hrOfferAction(id: string, action: string): Promise<void> {
  await post(`/hr/offer/${id}/action`, undefined, { action });
}
/** 绩效批量校准（方案×周期），返回 {message,adjusted,over,distribution} */
export async function hrCalibrate(
  planId: string,
  cmd: { period: string; adjustments: { taskId: string; grade: string }[] }
): Promise<any> {
  return post(`/hr/perfPlan/${planId}/calibrate`, cmd);
}
/** 绩效结果确认（calibrated→confirmed+系数/调薪建议/处分提示），返回 {message,coefficient,suggestion,punishmentTip} */
export async function hrConfirmPerf(taskId: string): Promise<any> {
  return post(`/hr/perfTask/${taskId}/confirm`);
}

// ===== 分析聚合（B4-T1 服务端驾驶舱/六报表）=====
/** 驾驶舱全量聚合（7 卡片+结构/趋势/漏斗/分布/成本），GET /hr/dashboard */
export async function hrDashboard(): Promise<any> {
  return get('/hr/dashboard');
}
/** 报表预览（month 可选缺省回最新可选月；行已服务端掩码），GET /hr/report/{key} */
export async function hrReport(key: string, month?: string): Promise<any> {
  return get(`/hr/report/${key}`, month ? { month } : undefined);
}
/** 报表导出（CSV 文本+fileName+count，导出留痕服务端同事务），GET /hr/report/{key}/export */
export async function hrReportExport(key: string, month?: string, cols?: string[]): Promise<any> {
  const params: Record<string, any> = {};
  if (month) params.month = month;
  if (cols && cols.length) params.cols = cols.join(',');
  return get(`/hr/report/${key}/export`, params);
}
