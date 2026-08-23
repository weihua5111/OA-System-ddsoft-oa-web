/**
 * API 类型定义
 * 用于解决 import { request } from '@/service/request' 的类型推断问题
 */
declare namespace defs {
  namespace flowengine {
    // 系统配置相关
    interface SystemConfig {
      [key: string]: unknown;
    }

    interface OaPlanning {
      id?: number;
      name?: string;
      type?: string;
      [key: string]: unknown;
    }

    interface TaskNoticeItem {
      id?: number;
      type?: string;
      [key: string]: unknown;
    }

    interface TaskAuth {
      [key: string]: unknown;
    }

    interface CheckInOption {
      [key: string]: unknown;
    }

    interface RegisterSettings {
      [key: string]: unknown;
    }

    interface AppVersion {
      [key: string]: unknown;
    }

    interface DemoUser {
      [key: string]: unknown;
    }

    interface PaymentConfig {
      [key: string]: unknown;
    }

    interface CompanyConfig {
      [key: string]: unknown;
    }

    interface OrderSetting {
      [key: string]: unknown;
    }

    interface WeiboConfig {
      [key: string]: unknown;
    }

    interface ProcessConfig {
      [key: string]: unknown;
    }

    interface StyleConfig {
      [key: string]: unknown;
    }

    interface BootPageSwitch {
      [key: string]: unknown;
    }

    interface SmsConfig {
      [key: string]: unknown;
    }

    interface Carousel {
      id?: number;
      name?: string;
      [key: string]: unknown;
    }

    interface MarketConfig {
      id?: number;
      [key: string]: unknown;
    }

    interface MenuTab {
      id?: number;
      name?: string;
      [key: string]: unknown;
    }

    interface MajorApp {
      id?: number;
      name?: string;
      [key: string]: unknown;
    }

    interface QuicklyApp {
      id?: number;
      name?: string;
      [key: string]: unknown;
    }

    interface BusinessEntrance {
      id?: number;
      name?: string;
      [key: string]: unknown;
    }

    interface BusinessEntry {
      id?: number;
      name?: string;
      [key: string]: unknown;
    }

    interface SystemBackendConfig {
      id?: number;
      name?: string;
      [key: string]: unknown;
    }

    interface ProjectTaskConfig {
      [key: string]: unknown;
    }

    interface TaskFormConfig {
      [key: string]: unknown;
    }

    interface ProjectFormConfig {
      [key: string]: unknown;
    }

    interface PersonalFlowConfig {
      [key: string]: unknown;
    }

    interface QuickComment {
      id?: number;
      content?: string;
      [key: string]: unknown;
    }

    interface FlowNotifyConfig {
      [key: string]: unknown;
    }

    interface SignPreference {
      [key: string]: unknown;
    }
  }
}
