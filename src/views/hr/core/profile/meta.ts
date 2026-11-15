// 20261115-chenweihua：360°档案页签共享元数据——只读列/行项目列/单据状态文案/可编辑字段白名单。
// 附件只渲染名称列表（T9 遗留口径：不得把 {name,url} JSON 直接铺到页面）。
// NTag/HrStatusTag 仅供脚本 render 使用故手动 import（org.vue 先例）；模板 N* 仍走构建期按需导入（R6）。
import { h } from 'vue';
import { NTag } from 'naive-ui';
import type { HrAttachment } from '@/types/api/hr/core';
import HrStatusTag from '../../components/hr-status-tag.vue';
import type { HrColumn } from '../../components/hr-crud-table.vue';
import type { HrRowColumn } from '../../components/hr-form.vue';

// 20261115-chenweihua：关键字段必须走单据生效联动，档案编辑只放行这六个非关键字段；
// 表单（basic-tab）与保存（profile.vue saveBasic）共用同一白名单，避免两处口径漂移。
export const EDITABLE_BASIC_KEYS = ['education', 'address', 'email', 'phone', 'birthday', 'workStartDate'] as const;

export const EDUCATION_OPTIONS = ['大专', '本科', '硕士', '博士', '其他'].map(v => ({ label: v, value: v }));

export const DOC_STATUS_LABEL: Record<string, string> = {
  draft: '草稿',
  pending: '待审批',
  approved: '已通过',
  rejected: '已驳回',
  cancelled: '已撤销',
  effected: '已生效'
};

function attachmentText(list: HrAttachment[] | undefined): string {
  if (!list?.length) return '—';
  return list.map(a => a.name).join('、');
}
const attachmentColumn: HrColumn = {
  key: 'attachments',
  title: '附件',
  render: (r: any) => attachmentText(r.attachments)
};

export const educationColumns: HrColumn[] = [
  { key: 'school', title: '学校' },
  { key: 'major', title: '专业' },
  { key: 'degree', title: '学历/学位', width: 100 },
  { key: 'startDate', title: '开始日期', width: 110 },
  { key: 'endDate', title: '结束日期', width: 110 }
];
export const educationRowColumns: HrRowColumn[] = [
  { key: 'school', label: '学校' },
  { key: 'major', label: '专业' },
  { key: 'degree', label: '学历/学位' },
  { key: 'startDate', label: '开始日期', type: 'date' },
  { key: 'endDate', label: '结束日期', type: 'date' }
];

export const workExpColumns: HrColumn[] = [
  { key: 'company', title: '单位' },
  { key: 'position', title: '职位', width: 120 },
  { key: 'startDate', title: '开始日期', width: 110 },
  { key: 'endDate', title: '结束日期', width: 110 },
  { key: 'description', title: '工作描述' }
];
export const workExpRowColumns: HrRowColumn[] = [
  { key: 'company', label: '单位' },
  { key: 'position', label: '职位' },
  { key: 'startDate', label: '开始日期', type: 'date' },
  { key: 'endDate', label: '结束日期', type: 'date' },
  { key: 'description', label: '工作描述' }
];

export const familyColumns: HrColumn[] = [
  { key: 'name', title: '姓名', width: 120 },
  { key: 'relation', title: '关系', width: 90 },
  { key: 'phone', title: '联系电话', width: 140 },
  { key: 'workUnit', title: '工作单位' }
];
export const familyRowColumns: HrRowColumn[] = [
  { key: 'name', label: '姓名' },
  { key: 'relation', label: '关系' },
  { key: 'phone', label: '联系电话' },
  { key: 'workUnit', label: '工作单位' }
];

export const certificateColumns: HrColumn[] = [
  { key: 'type', title: '证照类型' },
  { key: 'certNo', title: '证照编号', width: 140 },
  { key: 'issuer', title: '发证机关' },
  { key: 'issueDate', title: '发证日期', width: 110 },
  { key: 'expireDate', title: '到期日期', width: 110 },
  attachmentColumn
];

export const contractColumns: HrColumn[] = [
  { key: 'type', title: '合同类型', width: 110 },
  { key: 'signDate', title: '签订日期', width: 110 },
  { key: 'startDate', title: '开始日期', width: 110 },
  { key: 'endDate', title: '结束日期', width: 110 },
  { key: 'signTimes', title: '签订次数', width: 90 },
  {
    key: 'contractStatus',
    title: '合同状态',
    width: 100,
    render: (r: any) => h(HrStatusTag, { status: r.contractStatus })
  },
  attachmentColumn
];

export const rewardPunishmentColumns: HrColumn[] = [
  {
    key: 'kind',
    title: '类别',
    width: 80,
    render: (r: any) =>
      h(NTag, { type: r.kind === 'reward' ? 'success' : 'error', size: 'small', bordered: false }, () =>
        r.kind === 'reward' ? '奖励' : '处分'
      )
  },
  { key: 'category', title: '项目', width: 120 },
  { key: 'amount', title: '金额', width: 90 },
  { key: 'level', title: '等级', width: 80 },
  { key: 'reason', title: '事由' },
  { key: 'effectDate', title: '生效日期', width: 110 },
  attachmentColumn
];

export const salaryColumns: HrColumn[] = [
  { key: 'effectDate', title: '生效日期', width: 120 },
  { key: 'salary', title: '月薪', width: 120, render: (r: any) => `¥ ${Number(r.salary).toLocaleString()}` },
  { key: 'sourceDoc', title: '来源单据' }
];
