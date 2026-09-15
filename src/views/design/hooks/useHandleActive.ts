import { computed, ref, watchEffect } from 'vue';
import type { WritableComputedRef } from 'vue';
import { isDefined } from '@vueuse/core';
import { storeToRefs } from 'pinia';
import { isEqual, isNumber } from 'lodash-es';
import type { Object as FabricObject, ObjectRef, Rect, Textbox } from 'fabric';
import NP from 'number-precision';
import { clampAngle, toFixed } from '@/views/design/utils/common';
import { check } from '@/views/design/utils/check';
import { useMainStore } from '@/views/design/store';
import { mm2px, px2mm } from '@/views/design/utils/image';
import useCanvas from '@/views/design/views/Canvas/useCanvas';

export default () => {
  const mainStore = useMainStore();
  const { unitMode, canvasObject } = storeToRefs(mainStore);

  /** 20260915-chenweihua-每次现取，禁止 setup 闭包住仍为 null 的 canvas（否则 X/Y/W/H 永久 disabled） */
  const getCanvas = () => {
    const [c] = useCanvas();
    return c || null;
  };

  const handleUnit = (val: number) => {
    return unitMode.value === 0 ? px2mm(val) : val;
  };
  const handleInput = (val: number) => {
    return unitMode.value === 0 ? mm2px(val) : val;
  };
  const handleActive = <K extends keyof ObjectRef, T = ObjectRef[K] | undefined>(
    key: K
  ): WritableComputedRef<{
    modelValue: T;
    onSwipe: (value: T) => void;
    onChange: (value: T) => void;
  }> => {
    const modelValue = ref();

    // input组件在修改后不回车确认？切换object时会触发onChange,导致修改覆盖object值
    let lockChange = false;

    watchEffect(() => {
      // 依赖选中对象，画布晚于面板就绪时仍能刷新
      void canvasObject.value;
      const canvas = getCanvas();
      if (!canvas || !isDefined(canvas.activeObject) || !canvas.activeObject.value) {
        modelValue.value = undefined;
        return;
      }

      const activeObject = canvas.activeObject.value as FabricObject & Textbox & Rect;
      // 锁定修改
      lockChange = true;

      let value;
      switch (key) {
        case 'width':
          // 20260318-chenweihua：和 left/top 一样取原始属性，避免 getWidth() 考虑 scale 导致不一致
          value = handleUnit(activeObject.width);
          break;

        case 'height':
          // 20260318-chenweihua：和 left/top 一样取原始属性，避免 getHeight() 考虑 scale 导致不一致
          value = handleUnit(activeObject.height);
          break;

        case 'opacity':
          value = NP.times(activeObject.opacity, 100);
          break;

        case 'angle':
          value = clampAngle(activeObject.angle);
          break;

        case 'left':
          value = handleUnit(activeObject.left);
          break;

        case 'top':
          value = handleUnit(activeObject.top);
          break;

        case 'fontSize':
          if (check.isTextObject(activeObject)) {
            // 字体大小
            let lastStyle = activeObject.getStyleAtPosition(0).fontSize;
            let allSameStyle = true;
            for (let i = 1; i < activeObject.text.length; i++) {
              const thisStyle = activeObject.getStyleAtPosition(i).fontSize;
              if (!isEqual(thisStyle, lastStyle)) {
                allSameStyle = false;
                break;
              }
              lastStyle = thisStyle;
            }
            if (!allSameStyle) {
              value = '多个值';
            } else {
              value = activeObject.fontSize;
            }
          } else {
            value = activeObject[key];
          }
          break;

        default:
          // @ts-ignore
          value = activeObject[key];
          break;
      }

      modelValue.value = isNumber(value) ? toFixed(value) : value;
      requestAnimationFrame(() => (lockChange = false));
    });

    const setObjectValue = (obj: FabricObject, newValue: any) => {
      if (key === 'opacity') {
        newValue = NP.divide(newValue, 100);
      }
      if (obj.get(key) !== newValue) {
        obj.set(key, newValue);
      }
    };

    /**
     * 修改值
     */
    const changeValue = (newValue: T, type: 'swipe' | 'change') => {
      const canvas = getCanvas();
      if (!canvas) return;
      const activeObject = canvas.activeObject.value as FabricObject & Textbox;
      if (lockChange || !isDefined(activeObject)) return;
      if (['width', 'height', 'left', 'top', 'angle'].includes(key)) {
        const currentObject = activeObject;
        activeObject.canvas?.discardActiveObject();

        // 20260318-chenweihua：检查是否锁定宽高比，lockUniScaling 为 true，或者 lockScalingX 和 lockScalingY 都为 true
        const isUniScaling =
          activeObject.lockUniScaling === true ||
          (activeObject.lockScalingX === true && activeObject.lockScalingY === true);

        // 20260318-chenweihua：处理锁定宽高比的情况
        if ((key === 'width' || key === 'height') && isUniScaling) {
          const currentWidth = Number(activeObject.width) * activeObject.scaleX;
          const currentHeight = Number(activeObject.height) * activeObject.scaleY;
          const ratio = currentWidth && currentHeight ? currentHeight / currentWidth : 1;

          if (key === 'width') {
            const newWidth = Number(newValue);
            const newHeight = newWidth * ratio;
            activeObject.set({ width: newWidth, scaleX: 1, height: newHeight, scaleY: 1 });
          } else {
            const newHeight = Number(newValue);
            const newWidth = newHeight / ratio;
            activeObject.set({ height: newHeight, scaleY: 1, width: newWidth, scaleX: 1 });
          }
        } else if (key === 'width') {
          activeObject.set({ width: Number(newValue), scaleX: 1 });
        } else if (key === 'height') {
          activeObject.set({ height: Number(newValue), scaleY: 1 });
        } else if (key === 'left') {
          activeObject.set({ left: Number(newValue) });
        } else if (key === 'top') {
          activeObject.set({ top: Number(newValue) });
        } else if (key === 'angle') {
          // 20260318-chenweihua：对于XYWH一致：用户输入的角度直接设置，不经过其他换算
          activeObject.set({ angle: Number(newValue) });
        }
        activeObject.canvas?.setActiveObject(currentObject);
        if (type === 'change' && activeObject.group?.updateLayout) {
          activeObject.group.updateLayout();
        }
      } else if (
        activeObject.isType<Textbox | Text>('Text', 'Textbox') &&
        ['fontSize'].includes(key) &&
        activeObject.selectionEnd - activeObject.selectionStart > 0
      ) {
        activeObject.setSelectionStyles({
          fontSize: newValue
        });
      }
      // 组
      else if (
        check.isCollection(activeObject) &&
        !['left', 'top', 'visible', 'globalCompositeOperation', 'opacity'].includes(key)
      ) {
        activeObject.forEachObject(obj => {
          setObjectValue(obj, newValue);
        });
      }
      // 其他
      else {
        setObjectValue(activeObject, newValue);
      }

      canvas.requestRenderAll();
    };

    const isInputDisabled = () => {
      const canvas = getCanvas();
      return !canvas || !isDefined(canvas.activeObject.value);
    };

    return computed({
      get() {
        // 跟踪选中态，避免 canvas 晚初始化后 disabled 卡死
        void canvasObject.value;
        return {
          disabled: isInputDisabled(),
          modelValue: modelValue.value as T,
          onSwipe: (value: T) => {
            changeValue(value, 'swipe');
          },
          onChange: (value: T) => {
            changeValue(value, 'change');
            const canvas = getCanvas();
            if (!canvas || !isDefined(canvas.activeObject)) return;
            canvas.fire('object:modified', { target: canvas.activeObject.value });
          }
        };
      },
      set() {
        void canvasObject.value;
        return {
          disabled: isInputDisabled(),
          modelValue: modelValue.value as T,
          onSwipe: (value: T) => {
            changeValue(value, 'swipe');
          },
          onChange: (value: T) => {
            changeValue(value, 'change');
            const canvas = getCanvas();
            if (!canvas || !isDefined(canvas.activeObject)) return;
            canvas.fire('object:modified', { target: canvas.activeObject.value });
          }
        };
      }
    });
  };

  return {
    handleActive,
    handleInput,
    handleUnit
  };
};
