export {};

declare global {
  export interface Window {
    /** NProgress instance */
    NProgress?: import('nprogress').NProgress;
    /** Loading bar instance */
    $loadingBar?: import('naive-ui').LoadingBarProviderInst;
    /** Dialog instance */
    $dialog?: import('naive-ui').DialogProviderInst;
    /**
     * Message instance
     * 20261202-chenweihua：由 AppProvider 在 setup 里无条件赋值（app-provider.vue:18），
     * 声明成可选会让全部调用点被迫写 `window.$message?.`，这里改为必填。
     */
    $message: import('naive-ui').MessageProviderInst;
    /** Notification instance */
    $notification?: import('naive-ui').NotificationProviderInst;
    /** Content loading */
    $loading?: {
      loading: import('vue').Ref<boolean>;
      description: import('vue').Ref<string>;
      startLoading: (description?: string) => void;
      endLoading: () => void;
    };
    /**
     * DEV 环境 IM 调试钩子（src/main.ts 中挂载，仅 import.meta.env.DEV 时存在）。
     * 类型按 main.ts 实际调用的 store 方法最小声明，避免为调试对象引入 any。
     */
    __IM_DEBUG__?: {
      getStore: () => ImDebugSystemDesignStore | undefined;
      getStorage: () => unknown;
      clearStorage: () => void;
      getConfig: () => unknown;
      setConfig: (config: unknown) => void;
      saveNow: () => void;
    };
    /** Vue DevTools 注入的 pinia 实例获取函数（main.ts 调试钩子使用） */
    __pinia__?: (app?: unknown) => { systemDesignStore?: ImDebugSystemDesignStore } | undefined;
    /** Vue DevTools 全局钩子（main.ts 调试钩子读取 apps[0]） */
    __VUE_DEVTOOLS_GLOBAL_HOOK__?: { apps?: unknown[] };
  }

  /** __IM_DEBUG__ 实际访问到的 systemDesign store 方法（仅声明调试钩子用到的成员） */
  interface ImDebugSystemDesignStore {
    getPersistConfig: () => unknown;
    updatePersistConfig: (config: unknown) => void;
    saveStateToStorage: () => void;
  }

  /** Build time of the project */
  export const BUILD_TIME: string;

  /** API response type definitions namespace */
  export namespace defs {
    export namespace flowengine {
      // 基础类型
      export interface SystemConfig extends Record<string, any> {}
      export interface HomeLogoItem extends Record<string, any> {}
      export interface NavigationItem extends Record<string, any> {}
      export interface RegisterSettings extends Record<string, any> {}
      export interface AppVersion extends Record<string, any> {}
      export interface PaymentConfig extends Record<string, any> {}
      export interface CompanyConfig extends Record<string, any> {}
      export interface OrderSetting extends Record<string, any> {}
      export interface WeiboConfig extends Record<string, any> {}
      export interface ProcessConfig extends Record<string, any> {}
      export interface TaskNoticeItem extends Record<string, any> {}
      export interface TaskUserRule extends Record<string, any> {}
      export interface TaskAuth extends Record<string, any> {}
      export interface CheckInLocationItem extends Record<string, any> {}
      export interface CheckInTimeGroup extends Record<string, any> {}
      export interface CheckInUserItem extends Record<string, any> {}
      export interface CheckInRemind extends Record<string, any> {}
      export interface CheckInMatch extends Record<string, any> {}
      export interface CheckInAddrItem extends Record<string, any> {}
      export interface CheckInOption extends Record<string, any> {}
      export interface DemoModeConfig extends Record<string, any> {}
      export interface DemoUser extends Record<string, any> {}
      export interface CssSettingItem extends Record<string, any> {}
      export interface StyleConfig extends Record<string, any> {}
      export interface Application extends Record<string, any> {}
      export interface Carousel extends Record<string, any> {}
      export interface BootPageSwitch extends Record<string, any> {}
      export interface SmsMember extends Record<string, any> {}
      export interface SmsConfig extends Record<string, any> {}
      export interface OaPlanning extends Record<string, any> {}

      // 新增的类型定义
      export interface ClockConfig extends Record<string, any> {}
      export interface TaskSettingConfig extends Record<string, any> {}
      export interface SystemSettingConfig extends Record<string, any> {}
      export interface UrlConfig extends Record<string, any> {}
      export interface LoginUrlConfig extends Record<string, any> {}
      export interface AppUrlConfig extends Record<string, any> {}
      export interface WageConfig extends Record<string, any> {}
      export interface ContractConfig extends Record<string, any> {}
      export interface RecordConfig extends Record<string, any> {}
      export interface PcDesktopConfig extends Record<string, any> {}
      export interface MobileAppConfig extends Record<string, any> {}
      export interface DeviceLicenseConfig extends Record<string, any> {}
      export interface LoginPageConfig extends Record<string, any> {}
      export interface InterfaceConfig extends Record<string, any> {}
      export interface AddressPermissionConfig extends Record<string, any> {}
      export interface ImMsgSetting extends Record<string, any> {}
      export interface ImSizeConfig extends Record<string, any> {}
      export interface MsgSaveTimeConfig extends Record<string, any> {}
      export interface RecallSetConfig extends Record<string, any> {}
      export interface ImConfig extends Record<string, any> {}
      export interface MajorAppConfig extends Record<string, any> {}
      export interface QuicklyAppConfig extends Record<string, any> {}
      export interface BusinessConfig extends Record<string, any> {}
    }
  }
}
