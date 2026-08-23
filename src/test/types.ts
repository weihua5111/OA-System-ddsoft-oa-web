import type { VueWrapper } from '@vue/test-utils';
import type { MountingOptions, Vue } from 'vue';

// 全局测试类型声明

declare global {
  namespace Vi {
    interface Jest {
      fn: typeof vi.fn;
      spyOn: typeof vi.spyOn;
    }
  }
}

declare module '@vue/test-utils' {
  interface VueWrapper<T = Vue> {
    findComponent<T = Vue>(selector: string | object): VueWrapper<T>;
  }
}

declare module '*.vue' {
  import type { DefineComponent } from 'vue';
  const component: DefineComponent<object, object, unknown>;
  export default component;
}
