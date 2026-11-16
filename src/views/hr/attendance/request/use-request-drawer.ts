// 20261116-chenweihua：假勤单据抽屉模型适配（P1 Task 8，request.vue 超 500 行拆分子组件目录）。
// 职责：sections 按 kind 动态（编辑态输入字段/只读态展示字段）、drawerModel 编辑/只读双态适配、
// hours 实时预览与余额提示、表单写回（调休 '0'/'1' 互转 + 加班倍率/调休资格同步）。
// 依赖：demo/store、demo/attendance-effects、components/hr-form 类型。被依赖：attendance/request.vue。
// 口径：datetime 以 text 承载（HrForm 无 datetime 类型且引擎零改动，班次页先例）；
// hours 预览内嵌 section 标题（抽屉无扩展插槽的零引擎改动口径，编辑/只读同口径可见）。
import { computed } from 'vue';
import type { Ref } from 'vue';
import type { HrAttRequest } from '@/types/api/hr/attendance';
import type { HrField, HrSection } from '../../components/hr-form.vue';
import { hdb } from '../../demo/store';
import { balanceOf, dayKindOf, normalizeDatetime, overtimeRateOf, requestHours } from '../../demo/attendance-effects';

const DAY_LABEL = { workday: '工作日', restday: '休息日', holiday: '法定节假日' } as const;
const KIND_LABEL: Record<HrAttRequest['kind'], string> = {
  leave: '请假',
  businessTrip: '出差',
  outing: '外出',
  overtime: '加班',
  punchFix: '补卡'
};
// 布尔语义选项转 '0'/'1' 字符串（NSelect 值类型不含 boolean，入职清单先例）。
const COMP_OPTIONS = [
  { label: '计薪（2倍）', value: '0' },
  { label: '调休（1:1）', value: '1' }
];

export function useRequestDrawer(current: Ref<HrAttRequest | null>, canRequest: Ref<boolean>) {
  const editable = computed(() => current.value?.status === 'draft' || current.value?.status === 'rejected');
  const empMap = computed(() => new Map(hdb.employees.map(e => [e.id, e])));
  function nameOf(userId: string): string {
    const e = empMap.value.get(userId);
    return e ? `${e.name}（${e.employeeNo}）` : userId;
  }
  const employeeOptions = computed(() =>
    hdb.employees.map(e => ({ label: `${e.name}（${e.employeeNo}）`, value: e.id }))
  );
  // hours 实时预览：随起止时间/类型写回即时重算。
  const hoursPreview = computed(() => (current.value ? requestHours(current.value) : 0));
  const balanceHint = computed(() => {
    const doc = current.value;
    if (!doc || doc.kind !== 'leave' || !doc.leaveTypeId || !normalizeDatetime(doc.startTime)) return '';
    const b = balanceOf(doc.userId, doc.leaveTypeId, Number(doc.startTime.slice(0, 4)));
    if (!b) return '';
    return `，剩余 ${Math.round((b.quota - b.used - b.frozen) * 100) / 100} 天`;
  });

  // sections 按 kind 动态；只读态给展示字段（名称/时长/倍率），编辑态给输入字段。
  const sections = computed<HrSection[]>(() => {
    const doc = current.value;
    if (!doc) return [];
    if (!editable.value) {
      const fields: HrField[] = [
        { key: 'userId', label: '员工', type: 'text' },
        { key: 'kind', label: '单据类型', type: 'text' }
      ];
      if (doc.kind === 'leave') {
        fields.push(
          { key: 'leaveTypeId', label: '假期类型', type: 'text' },
          { key: 'agentId', label: '代理人', type: 'text' }
        );
      }
      if (doc.kind === 'punchFix') fields.push({ key: 'startTime', label: '补卡时间', type: 'text' });
      else
        fields.push(
          { key: 'startTime', label: '开始时间', type: 'text' },
          { key: 'endTime', label: '结束时间', type: 'text' }
        );
      fields.push({ key: 'hours', label: '时长', type: 'text' });
      if (doc.kind === 'overtime') {
        fields.push(
          { key: 'overtimeRate', label: '加班倍率', type: 'text' },
          { key: 'compensatory', label: '调休', type: 'text' }
        );
      }
      fields.push({ key: 'reason', label: doc.kind === 'punchFix' ? '备注' : '事由', type: 'text' });
      if (doc.kind !== 'punchFix') fields.push({ key: 'attachments', label: '附件', type: 'text' });
      return [{ title: '单据信息', fields }];
    }
    const base: HrField[] = [
      { key: 'userId', label: '员工', type: 'select', required: true, options: employeeOptions.value }
    ];
    // datetime 以 text 承载（HrForm 无 datetime 类型且引擎不得修改，班次页同口径），提交时归一化校验。
    const timeFields: HrField[] = [
      {
        key: 'startTime',
        label: doc.kind === 'punchFix' ? '补卡时间(YYYY-MM-DD HH:mm)' : '开始时间(YYYY-MM-DD HH:mm)',
        type: 'text',
        required: true
      }
    ];
    if (doc.kind !== 'punchFix')
      timeFields.push({ key: 'endTime', label: '结束时间(YYYY-MM-DD HH:mm)', type: 'text', required: true });
    const attachSection: HrSection = {
      title: '附件',
      fields: [{ key: 'attachments', label: '附件', type: 'attachment' }]
    };
    if (doc.kind === 'leave') {
      return [
        {
          title: `请假信息（自动时长 ${hoursPreview.value} 小时${balanceHint.value}）`,
          fields: [
            ...base,
            {
              key: 'leaveTypeId',
              label: '假期类型',
              type: 'select',
              required: true,
              options: hdb.leaveTypes.map(t => ({ label: t.name, value: t.id }))
            },
            ...timeFields,
            { key: 'reason', label: '事由', type: 'textarea', required: true },
            {
              key: 'agentId',
              label: '代理人',
              type: 'select',
              options: employeeOptions.value.filter(o => o.value !== doc.userId)
            }
          ]
        },
        attachSection
      ];
    }
    if (doc.kind === 'overtime') {
      const dk = dayKindOf(doc.startTime.slice(0, 10));
      const fields: HrField[] = [...base, ...timeFields, { key: 'reason', label: '事由', type: 'textarea' }];
      // 调休仅休息日可选（劳动法 §44：休息日可安排补休替代 2 倍工资；法定假 3 倍不得以调休替代）。
      if (dk === 'restday' && normalizeDatetime(doc.startTime)) {
        fields.push({ key: 'compensatory', label: '休息日补偿方式', type: 'select', options: COMP_OPTIONS });
      }
      return [
        { title: `加班信息（${DAY_LABEL[dk]} ×${overtimeRateOf(dk)}，自动时长 ${hoursPreview.value} 小时）`, fields }
      ];
    }
    if (doc.kind === 'punchFix') {
      return [
        { title: '补卡信息', fields: [...base, ...timeFields, { key: 'reason', label: '备注', type: 'textarea' }] }
      ];
    }
    return [
      {
        title: `起止与时长（自动 ${hoursPreview.value} 小时）`,
        fields: [...base, ...timeFields, { key: 'reason', label: '事由', type: 'textarea', required: true }]
      },
      attachSection
    ];
  });

  // 抽屉编辑/只读共用 modelValue：编辑态给单据行字段（调休转 '0'/'1'）；只读态给展示值（名称/时长/倍率）。
  const drawerModel = computed<Record<string, any>>(() => {
    const doc = current.value;
    if (!doc) return {};
    const m: Record<string, any> = { ...doc };
    if (editable.value) {
      if (doc.kind === 'overtime') m.compensatory = doc.compensatory ? '1' : '0';
      return m;
    }
    m.userId = nameOf(doc.userId);
    m.kind = KIND_LABEL[doc.kind];
    m.leaveTypeId = hdb.leaveTypes.find(t => t.id === doc.leaveTypeId)?.name ?? '—';
    m.agentId = doc.agentId ? nameOf(doc.agentId) : '—';
    m.hours = `${doc.hours} 小时`;
    m.overtimeRate = `${doc.overtimeRate} 倍`;
    m.compensatory = doc.compensatory ? '是' : '否';
    m.reason = doc.reason || '—';
    m.attachments = doc.attachments.map(a => a.name).join('、') || '—';
    return m;
  });
  function onModelUpdate(v: Record<string, any>) {
    const doc = current.value;
    // R29：表单写回也是写入口，独立复核申请权，不信任抽屉可编辑态。
    if (!doc || !editable.value || !canRequest.value) return;
    Object.keys(v).forEach(k => {
      if (k === 'compensatory') {
        doc.compensatory = v[k] === '1';
        return;
      }
      (doc as Record<string, any>)[k] = v[k];
    });
    // 加班：起始日变化即同步倍率与调休资格（非休息日强制 false，规则层 overtimeConvert 同口径）。
    if (doc.kind === 'overtime') {
      const dk = dayKindOf(doc.startTime.slice(0, 10));
      doc.overtimeRate = overtimeRateOf(dk);
      if (dk !== 'restday') doc.compensatory = false;
    }
  }
  return { editable, employeeOptions, hoursPreview, balanceHint, sections, drawerModel, onModelUpdate };
}
