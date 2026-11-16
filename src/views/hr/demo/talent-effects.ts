// 20261116-chenweihua：Offer 跨域联动（P3 Task 6，FR-REC-05）。演示态在内存内保证原子性：
// 先校验全部前置（状态/候选人/职位需求/过期门），再一次性写入；后端阶段此函数对应应用层单事务服务
// （页面后台态经 backendWrite 路由后不本地双写，effectOnboarding 先例同口径）。
// 双投影口径（T1 审查交接）：种子 OFR4（accepted，salary=12000/entryDate=+23/D2）与 P0 OB1
// （salary=8000/+7/D1、candidateId 恒空）发散——联动以 Offer 侧为真源，幂等键只认 candidateId，
// 不依赖手机/姓名投影：OB1 无 candidateId 不命中幂等键，故接受 OFR4 新建联动产物（演示期与 OB1
// 种子投影并存），OB1 保留为历史投影不覆盖不回收（P0 种子只消费）；同 candidateId 已有待入职则
// 按 Offer 当前真源更新预填，已生效（effected）记录复用返回不回改。
// 依赖：demo/store、demo/logic（maskSalary）、types/api/hr/core|talent。被依赖：recruit/offer 页面。
// 约束：权限由页面写入口复核（R31，与 effectOnboarding 同口径），本函数只做状态与数据规则；
// 留痕薪资一律 maskSalary（R49 写入侧，台账对 deptManager 可见明文不得入留痕）。
import type { HrCandidate, HrOffer } from '@/types/api/hr/talent';
import type { HrOnboarding, HrTalent } from '@/types/api/hr/core';
import { hdb, localTimestamp, logChange, nextId } from './store';
import { maskSalary } from './logic';

export interface OfferEffectResult {
  ok: boolean;
  msg: string;
  onboarding?: HrOnboarding;
}

// 入职预填投影：候选人信息（name/phone）+ Offer 真源（dept/post/level/salary/entryDate）。
// 部门取职位关联需求真源（offer 不持有 deptId，不另建第二份口径）。
function onboardingPrefill(offer: HrOffer, candidate: HrCandidate, deptId: string) {
  return {
    candidateId: candidate.id,
    name: candidate.name,
    phone: candidate.phone,
    deptId,
    postId: offer.postId,
    levelId: offer.levelId,
    plannedEntryDate: offer.entryDate,
    salary: offer.salary
  };
}
function onboardingSnapshot(ob: Pick<HrOnboarding, 'name' | 'plannedEntryDate' | 'salary'>): string {
  return `${ob.name}/入职${ob.plannedEntryDate}/薪资${maskSalary(ob.salary)}`;
}
// 接受→生成/更新待入职记录。幂等按 candidateId：既有待入职按 Offer 真源更新预填后返回，
// 已生效记录原样返回；新建走草稿态（入职单自身审批链 draft→pending→approved→effect 不被 Offer 接受 bypass）。
export function acceptOffer(offerId: string): OfferEffectResult {
  const offer = hdb.offers.find(o => o.id === offerId);
  if (!offer) return { ok: false, msg: 'Offer 不存在' };
  if (offer.status !== 'accepted') return { ok: false, msg: '仅已接受的 Offer 可生成待入职' };
  const candidate = hdb.candidates.find(c => c.id === offer.candidateId);
  if (!candidate) return { ok: false, msg: '候选人不存在，无法生成待入职' };
  const existing = hdb.onboardings.find(ob => ob.candidateId === offer.candidateId);
  // 已生效不回改：入职既成事实，Offer 后续变更不得倒灌档案锚点。
  if (existing && existing.status === 'effected') {
    return { ok: true, msg: '候选人已入职，复用既有入职记录', onboarding: existing };
  }
  const posting = hdb.jobPostings.find(p => p.id === offer.postingId);
  const demand = posting ? hdb.recruitDemands.find(d => d.id === posting.demandId) : undefined;
  if (!demand) return { ok: false, msg: 'Offer 关联职位或需求不存在，无法生成待入职' };
  if (existing) {
    const before = onboardingSnapshot(existing);
    Object.assign(existing, onboardingPrefill(offer, candidate, demand.deptId));
    logChange({
      entity: 'onboarding',
      entityId: existing.id,
      entityName: existing.name,
      field: 'Offer联动更新',
      before,
      after: onboardingSnapshot(existing),
      sourceDoc: offer.id
    });
    return { ok: true, msg: '待入职已存在，按 Offer 真源更新预填', onboarding: existing };
  }
  // 过期门（页面 accept 入口已先拦并转过期，此处兜底直调路径）：过期 Offer 不得再新建待入职。
  // 幂等复用分支不受此门约束——Offer 在有效期内被接受后 expireDate 自然经过，不影响真源同步。
  if (offer.expireDate < localTimestamp().slice(0, 10)) {
    return { ok: false, msg: 'Offer 已过有效期，不可生成待入职' };
  }
  const ob: HrOnboarding = {
    id: nextId('OB'),
    status: 'draft',
    processInstanceId: '',
    approvedBy: '',
    approvedTime: '',
    approvalComment: '',
    createBy: 'HR',
    createTime: localTimestamp(),
    ...onboardingPrefill(offer, candidate, demand.deptId),
    employeeNo: '',
    probationMonths: 3,
    // 清单与 P0 入职种子同口径，HR 可在入职页继续勾选推进。
    checklist: [
      { item: 'IT 账号开通', done: false, owner: 'IT' },
      { item: '工位安排', done: false, owner: '行政' },
      { item: '门禁办理', done: false, owner: '行政' },
      { item: '导师指定', done: false, owner: '部门负责人' }
    ],
    attachments: []
  };
  hdb.onboardings.push(ob);
  logChange({
    entity: 'onboarding',
    entityId: ob.id,
    entityName: ob.name,
    field: 'Offer接受建档',
    before: '',
    after: onboardingSnapshot(ob),
    sourceDoc: offer.id
  });
  logChange({
    entity: 'candidate',
    entityId: candidate.id,
    entityName: candidate.name,
    field: 'Offer接受',
    before: '',
    after: `生成待入职 ${ob.id}`,
    sourceDoc: offer.id
  });
  return { ok: true, msg: `已为 ${candidate.name} 生成待入职记录`, onboarding: ob };
}

// 拒绝/过期→人才库沉淀（消费 candidate.vue 沉淀口径）：source=candidate、姓名/标签对齐——
// 已沉淀者同步原记录并追加跟进（保留盘点/绩效潜力），未沉淀者新建并回填 candidate.talentId；
// talentId 悬空（指向不存在记录）时复用同 id 新建补齐。人才库是独立资产，不随 Offer 删除回收。
export function depositOfferTalent(offerId: string, reason: 'rejected' | 'expired'): { ok: boolean; msg: string } {
  const offer = hdb.offers.find(o => o.id === offerId);
  if (!offer) return { ok: false, msg: 'Offer 不存在' };
  if (offer.status !== reason) return { ok: false, msg: 'Offer 状态与沉淀口径不符' };
  const candidate = hdb.candidates.find(c => c.id === offer.candidateId);
  if (!candidate) return { ok: false, msg: '候选人不存在，无法沉淀人才库' };
  const text = reason === 'rejected' ? 'Offer 拒绝' : 'Offer 过期';
  const follow = { time: localTimestamp(), text: `${text}，沉淀人才库`, by: 'HR' };
  const existing = candidate.talentId ? hdb.talents.find(t => t.id === candidate.talentId) : undefined;
  let talentId: string;
  if (existing) {
    existing.name = candidate.name;
    existing.tags = [...candidate.tags];
    existing.follows.push(follow);
    talentId = existing.id;
  } else {
    const talent: HrTalent = {
      id: candidate.talentId || nextId('TL'),
      name: candidate.name,
      source: 'candidate',
      userId: '',
      tags: [...candidate.tags],
      performance: '',
      potential: '',
      follows: [follow]
    };
    hdb.talents.push(talent);
    candidate.talentId = talent.id;
    talentId = talent.id;
  }
  logChange({
    entity: 'talent',
    entityId: talentId,
    entityName: candidate.name,
    field: reason === 'rejected' ? 'Offer拒绝沉淀' : 'Offer过期沉淀',
    before: '',
    after: `${candidate.name}/来源=候选人`,
    sourceDoc: offer.id
  });
  return { ok: true, msg: `${candidate.name} 已沉淀人才库` };
}
