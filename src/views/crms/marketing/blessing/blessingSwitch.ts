/**
 * 自动祝福总开关（原型《祝福记录》《客户关怀》页签行右侧那两个开关）
 *
 * 20261102-chenweihua：开关对应后端 `fe_crm_blessing_config.enabled`，
 * 两页共用同一个开关，写的是同一条记录 —— 抽成一个组合式函数，
 * 两页各写一份必然出现「一边开着另一边关着」。
 *
 * <p><b>切换开关必须先读再写</b>：后端保存是按档位 upsert 的**全量覆盖**
 * （save() 会把命令里的每一个字段写进实体），只提交 enabled 会把
 * 短信内容、邮件正文这些已经配好的东西清成 null。
 * 所以这里先 GET 一份现值，改掉 enabled 再整份提交。
 */
import { ref } from 'vue';
import { useMessage } from 'naive-ui';
import { crmBlessingConfigApi } from '@/service/api/crms';
import type { CrmBlessingConfig, CrmBlessingKind } from '@/types/api/crms';

/** 祝福配置 → 保存命令（整份带回，只改 enabled） */
function toSavePayload(config: CrmBlessingConfig, enabled: boolean) {
  return {
    configKind: config.configKind,
    scopeType: config.scopeType,
    contactMode: config.contactMode,
    customerFilters: config.customerFilters ?? {},
    smsEnabled: config.smsEnabled,
    smsContent: config.smsContent,
    emailEnabled: config.emailEnabled,
    senderEmail: config.senderEmail,
    emailTitle: config.emailTitle,
    emailContent: config.emailContent,
    sendTime: config.sendTime,
    enabled
  };
}

/**
 * 自动祝福总开关。
 *
 * @returns 开关状态与操作方法
 */
export function useBlessingAutoSwitches() {
  const message = useMessage();

  /** 生日档是否已启用 */
  const birthdayEnabled = ref(false);
  /** 节假日档是否已启用 */
  const holidayEnabled = ref(false);
  /** 读取中 */
  const loading = ref(false);

  /** 读一档的开关状态 */
  async function readEnabled(kind: CrmBlessingKind): Promise<boolean> {
    const config = await crmBlessingConfigApi.get(kind);
    return config?.enabled ?? false;
  }

  /** 读两个开关 */
  async function load(): Promise<void> {
    loading.value = true;
    try {
      const [birthday, holiday] = await Promise.all([readEnabled('birthday'), readEnabled('holiday')]);
      birthdayEnabled.value = birthday;
      holidayEnabled.value = holiday;
    } catch {
      // 20261102-chenweihua：请求层已冒泡；开关保持原值，不假装读到了。
    } finally {
      loading.value = false;
    }
  }

  /**
   * 切换某一档的总开关。
   *
   * @param kind 祝福种类
   * @param value 目标状态
   */
  async function setEnabled(kind: CrmBlessingKind, value: boolean): Promise<void> {
    loading.value = true;
    try {
      const config = await crmBlessingConfigApi.get(kind);
      await crmBlessingConfigApi.save(toSavePayload(config, value));
      if (kind === 'birthday') birthdayEnabled.value = value;
      else holidayEnabled.value = value;
      message.success(value ? '已启用自动祝福' : '已停用自动祝福');
    } catch {
      // 20261102-chenweihua：请求层已冒泡；开关值保持原样，不做假切换。
    } finally {
      loading.value = false;
    }
  }

  return { birthdayEnabled, holidayEnabled, loading, load, setEnabled };
}
