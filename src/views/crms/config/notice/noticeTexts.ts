/**
 * 系统公告的栏目与文案常量
 *
 * 20261030-chenweihua：
 * 原型《系统公告》的「所属栏目」给的是「内部分享 / 企业动态」这类栏目名，
 * 而平台的通知公告表只有 noticeType 一个字段（1 通知 / 2 公告 / 3 公示）。
 * ⇒ 这里把栏目名与平台类型显式列成一张映射表：
 *   ① 页面上能选到原型的栏目名；
 *   ② 提交时能落成平台认识的 noticeType；
 *   ③ 列表「所属栏目」列能反查回栏目名。
 * 平台表本身没有栏目列这件事写在页面的「已知差距」里，不假装有。
 */

/** 公告栏目选项（原型：内部分享 / 企业动态；平台：通知 / 公告 / 公示） */
export const CRM_NOTICE_COLUMN_OPTIONS = [
  { label: '内部分享', value: '内部分享' },
  { label: '企业动态', value: '企业动态' },
  { label: '通知', value: '通知' },
  { label: '公告', value: '公告' },
  { label: '公示', value: '公示' }
] as const;

/** 栏目名 → 平台通知公告表的 noticeType */
export const CRM_NOTICE_COLUMN_TO_TYPE: Record<string, string> = {
  内部分享: '1',
  企业动态: '2',
  通知: '1',
  公告: '2',
  公示: '3'
};

/** 平台 noticeType → 栏目名（列表「所属栏目」列反查用） */
export const CRM_NOTICE_TYPE_TO_COLUMN: Record<string, string> = {
  '1': '内部分享',
  '2': '企业动态',
  '3': '公示'
};

/** 接收人员范围 */
export const CRM_NOTICE_RECEIVER_OPTIONS = [
  { label: '全体成员', value: 'all' },
  { label: '指定人员', value: 'designated' }
] as const;

/** 提醒方式（原型：系统消息 / 邮件通知 / 短信通知） */
export const CRM_NOTICE_NOTIFY_OPTIONS = ['系统消息', '邮件通知', '短信通知'] as const;

/** 其它设置（原型：允许评论 / 允许下载附件） */
export const CRM_NOTICE_OTHER_OPTIONS = ['允许评论', '允许下载附件'] as const;

/** 附件格式与体量限制（原型原文） */
export const CRM_NOTICE_ATTACHMENT_HINT = '支持格式：.rar .zip .doc .docx .pdf ，单个文件不能超过20MB';

/** 栏目名长度上限（原型：不能超过20个字） */
export const CRM_NOTICE_COLUMN_MAX_LENGTH = 20;

/** 公告标题长度上限（原型：不能超过20个字） */
export const CRM_NOTICE_TITLE_MAX_LENGTH = 20;

/** 接收人员为「全体成员」时的文案 */
export const CRM_NOTICE_ALL_MEMBER = '全体成员';

/** 详情页「浏览次数」标签 */
export const CRM_NOTICE_VIEW_COUNT_LABEL = '浏览次数：';

/** 详情页的浏览记录表头 */
export const CRM_NOTICE_VIEW_RECORD_COLUMNS = ['部门', '人员', '浏览时间'] as const;
