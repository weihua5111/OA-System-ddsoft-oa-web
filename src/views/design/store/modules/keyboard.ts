import { defineStore } from 'pinia';
import { CanvasElement, TextboxElement } from '@/views/design/types/canvas';
import { ElementNames } from '@/views/design/types/elements';
import useCommon from '@/views/design/views/Canvas/useCommon';
import { useMainStore } from './main';

export interface KeyboardState {
  ctrlKeyState: boolean;
  shiftKeyState: boolean;
  spaceKeyState: boolean;
}

export const useKeyboardStore = defineStore('keyboard', {
  state: (): KeyboardState => ({
    ctrlKeyState: false, // ctrl按键按下状态
    shiftKeyState: false, // shift按键按下状态
    spaceKeyState: false // space按键按下状态
  }),

  getters: {
    ctrlOrShiftKeyActive(state) {
      return state.ctrlKeyState || state.shiftKeyState;
    }
  },

  actions: {
    setCtrlKeyState(active: boolean) {
      this.ctrlKeyState = active;
    },
    setShiftKeyState(active: boolean) {
      this.shiftKeyState = active;
    },
    setSpaceKeyState(active: boolean) {
      this.spaceKeyState = active;
    }
  }
});
