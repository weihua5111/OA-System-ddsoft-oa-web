import { App } from 'vue'

import FileInput from '@/views/design/components/FileInput.vue'
import ColorPicker from '@/views/design/components/ColorPicker/index.vue'
import ColorButton from '@/views/design/components/ColorButton.vue'
import TextColorButton from '@/views/design/components/TextColorButton.vue'
import FullscreenSpin from '@/views/design/components/FullscreenSpin.vue'
import LinePointMarker from '@/views/design/components/LinePointMarker.vue'
import SwipeInput from '@/views/design/components/SwipeInput.vue'
import FileUpload from '@/views/design/components/FileUpload/index.vue'
import FileExport from '@/views/design/components/FileExport/index.vue'
import ImageMatting from '@/views/design/components/ImageMatting/index.vue'
import ImageFillColor from '@/views/design/components/ImageFillColor.vue'
import HomePopover from '@/views/design/components/HomePopover.vue'
import LoginDialog from '@/views/design/components/LoginDialog/index.vue'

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
}

export default {
  install(app: App) {
    for (const key of Object.keys(components)) {
      try {
        app.component(key, components[key as keyof typeof components])
      } catch (e) {
        console.error(`[component] 注册失败 ${key}:`, e)
      }
    }
  }
}
