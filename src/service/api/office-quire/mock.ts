/**
 * 20261111-chenweihua：oa-office quire 表单模式的 mock 契约数据。
 *
 * <p>数据从方案 §13.4 / §5.10 逐字复制，字段名与真实接口完全同形；
 * 由 `VITE_USE_OAQ_MOCK=true` 打开，缺省关闭。合并后保留此文件，P1/P2 仍要用。</p>
 */

/** 文档元信息（§5.10-(2)） */
export const MOCK_META = {
  fileId: '1930000000000000001',
  fileName: '请假单.docx',
  versionNum: 7,
  protected: true,
  protectKind: 'forms',
  hasPassword: true,
  unlocked: false
};

/** 文档内的 4 个内容控件（§5.10-(3)） */
export const MOCK_COMPONENTS = [
  {
    componentId: 'fld_a1b2c3',
    sid: 'oaq_7f3a2c',
    label: '申请编号',
    type: 'oaText',
    required: true,
    config: { maxLength: 64 },
    value: 'SQ-2026-0001'
  },
  {
    componentId: 'fld_b2c3d4',
    sid: 'oaq_2b8e11',
    label: '请假事由',
    type: 'oaTextarea',
    required: true,
    config: { maxLength: 500 },
    value: ''
  },
  {
    componentId: 'fld_c3d4e5',
    sid: 'oaq_5f0a93',
    label: '开始日期',
    type: 'oaDate',
    required: true,
    config: {},
    value: '2026-11-12'
  },
  {
    componentId: 'fld_d4e5f6',
    sid: 'oaq_9c1d4e',
    label: '紧急程度',
    type: 'oaSwitch',
    required: false,
    config: { onText: '紧急', offText: '普通' },
    value: 'true'
  }
];
