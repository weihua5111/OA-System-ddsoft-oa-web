/**
 * 群发目标候选项装载
 *
 * 20261026-chenweihua：契约 §2.1 只写了 target_ids 是 id 数组、target_type 是自由字符串，
 * 没有给出取值枚举 —— 与其替后端猜一个枚举值，不如把「按客户」「按联系人」两种口径
 * 摆在界面上让用户选。短信要手机号、邮件要邮箱，联系人是两者共同能落到的粒度。
 */
import { crmContactApi } from '@/service/api/crms';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';

/** 联系人候选项：短信看手机号、邮件看邮箱 */
export interface MassSendContactOption extends CrmPickerOption {
  phone?: string | null;
  email?: string | null;
}

/**
 * 联系人候选项。
 *
 * 20261026-chenweihua：直接调 CRM 请求层而不是管理端用户列表 ——
 * 后者带 system:contact 类权限，普通业务角色必然 403，群发表单会直接选不出人。
 */
export async function fetchMassSendContactOptions(): Promise<MassSendContactOption[]> {
  const rows = await crmContactApi.list();
  return rows.map(row => ({
    label: row.phone ? `${row.contactName}（${row.phone}）` : row.contactName,
    value: row.id,
    name: row.contactName,
    phone: row.phone,
    email: row.email
  }));
}
