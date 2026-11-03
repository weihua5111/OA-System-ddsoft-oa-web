/**
 * 客户属性候选项（抄 Axure 注释原文）
 *
 * 20261028-chenweihua：原型《客户关怀》的筛选行与《生日自动祝福功能设置》《节假日自动祝福功能设置》
 * 的「客户属性」都在用同一套客户维度取值：客户类型 / 客户状态 / 客户星级 / 客户来源 / 企业规模 / 关注状态。
 * 这几处取值抄 Axure 注释原文，**不套用后端自己的枚举文案** ——
 * 原型用的是另一套业务口径（客户状态是「了解产品 / 正在跟进 / 正在试用…」，
 * 后端枚举是「潜在客户 / 跟进中 / 成交客户 / 已流失」），
 * 两套词混在一页上，用户会以为是同一个东西的两种叫法。
 *
 * <p>后端 BP-10 接上这套配置时，需要在这里做一次「原型文案 → 后端码」的映射。
 */

/** 客户类型（企业客户 / 个人客户） */
export const CRM_CUSTOMER_TYPE_OPTIONS: { label: string; value: string }[] = [
  { label: '企业客户', value: 'enterprise' },
  { label: '个人客户', value: 'individual' }
];

/** 客户状态 */
export const CRM_CUSTOMER_STATUS_OPTIONS: { label: string; value: string }[] = [
  { label: '了解产品', value: 'know' },
  { label: '正在跟进', value: 'following' },
  { label: '正在试用', value: 'trying' },
  { label: '准备购买', value: 'ready_buy' },
  { label: '准备付款', value: 'ready_pay' },
  { label: '已经购买', value: 'bought' },
  { label: '暂时搁置', value: 'paused' }
];

/** 客户星级（原型用五颗星表示） */
export const CRM_CUSTOMER_LEVEL_OPTIONS: { label: string; value: string }[] = [
  { label: '★★★★★', value: '5' },
  { label: '★★★★', value: '4' },
  { label: '★★★', value: '3' },
  { label: '★★', value: '2' },
  { label: '★', value: '1' }
];

/** 客户来源 */
export const CRM_CUSTOMER_SOURCE_OPTIONS: { label: string; value: string }[] = [
  { label: '电话营销', value: 'phone' },
  { label: '主动来电', value: 'incoming' },
  { label: '客户介绍', value: 'customer_intro' },
  { label: '朋友介绍', value: 'friend_intro' },
  { label: '独立开发', value: 'self' },
  { label: '网络搜索', value: 'search' },
  { label: '广告杂志', value: 'ad' },
  { label: '展会促销', value: 'exhibition' },
  { label: '其它途径', value: 'other' }
];

/** 企业规模 */
export const CRM_CUSTOMER_SCALE_OPTIONS: { label: string; value: string }[] = [
  { label: '10人以内', value: 'under_10' },
  { label: '10-20人', value: '10_20' },
  { label: '21人-50人', value: '21_50' },
  { label: '51人-200人', value: '51_200' },
  { label: '201人-500人', value: '201_500' },
  { label: '500人以上', value: 'over_500' }
];

/** 关注状态 */
export const CRM_CUSTOMER_FOCUS_OPTIONS: { label: string; value: string }[] = [
  { label: '重点关注', value: 'key' },
  { label: '非重点关注', value: 'normal' }
];

/** 发送时间（原型是 09:00 ~ 23:00 整点） */
export const CRM_CARE_SEND_TIME_OPTIONS: { label: string; value: string }[] = [
  '09:00',
  '10:00',
  '11:00',
  '12:00',
  '13:00',
  '14:00',
  '15:00',
  '16:00',
  '17:00',
  '18:00',
  '19:00',
  '20:00',
  '21:00',
  '22:00',
  '23:00'
].map(item => ({ label: item, value: item }));
