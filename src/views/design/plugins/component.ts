import type { App } from 'vue';
import { defineAsyncComponent } from 'vue';
import FileInput from '@/views/design/components/FileInput.vue';
import ColorPicker from '@/views/design/components/ColorPicker/index.vue';
import ColorButton from '@/views/design/components/ColorButton.vue';
import TextColorButton from '@/views/design/components/TextColorButton.vue';
import FullscreenSpin from '@/views/design/components/FullscreenSpin.vue';
import LinePointMarker from '@/views/design/components/LinePointMarker.vue';
import SwipeInput from '@/views/design/components/SwipeInput.vue';
import ImageFillColor from '@/views/design/components/ImageFillColor.vue';

// 2026-09-16 chenweihua：导出/抠图/登录等首开用不到的组件异步注册，缩短 ensureDesignLoaded
const FileUpload = defineAsyncComponent(() => import('@/views/design/components/FileUpload/index.vue'));
const FileExport = defineAsyncComponent(() => import('@/views/design/components/FileExport/index.vue'));
const ImageMatting = defineAsyncComponent(() => import('@/views/design/components/ImageMatting/index.vue'));
const HomePopover = defineAsyncComponent(() => import('@/views/design/components/HomePopover.vue'));
const LoginDialog = defineAsyncComponent(() => import('@/views/design/components/LoginDialog/index.vue'));

const components = {
  FileInput,
  ColorButton,
  TextColorButton,
  ColorPicker,
  FullscreenSpin,
  LinePointMarker,
  SwipeInput,
  FileUpload,
  FileExport,
  ImageMatting,
  ImageFillColor,
  HomePopover,
  LoginDialog
};

export default {
  install(app: App) {
    for (const key of Object.keys(components)) {
      try {
        app.component(key, components[key as keyof typeof components]);
      } catch (e) {
        console.error(`[component] 注册失败 ${key}:`, e);
      }
    }
  }
};
