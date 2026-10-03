import { isArray, isFunction, isObject, isString } from 'lodash-es';
import type { ExtendedKeyboardEvent } from 'mousetrap';
import mousetrap from 'mousetrap';
import { runWhenIdle } from '@/views/design/utils/async';
import { createDecorator } from './instantiation/instantiation';
import { InstantiationType, registerSingleton } from './instantiation/extensions';

export const IKeybindingService = createDecorator<Keybinding>('Keybinding');

type Callback = (e: ExtendedKeyboardEvent, combo: string) => void;

export class Keybinding extends mousetrap {
  declare readonly _serviceBrand: undefined;

  public mod = /Mac|iPod|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';

  constructor() {
    super();
  }

  /**
   * Overwrites default Mousetrap.bind method to optionally accept
   * an object to bind multiple key events in a single call
   *
   * You can pass it in like:
   *
   * Mousetrap.bind({
   *     'a': function() { //console.log('a'); },
   *     'b': function() { //console.log('b'); }
   * });
   *
   * And can optionally pass in 'keypress', 'keydown', or 'keyup'
   * as a second argument
   *
   */
  override bind(keys: string | string[], callback: Callback, action?: string): this;
  override bind(keys: { [key: string]: Callback }, action?: string): this;
  override bind(
    keys: string | string[] | { [key: string]: Callback },
    callbackOrAction?: string | Callback,
    action?: string
  ) {
    if ((isString(keys) || isArray(keys)) && isFunction(callbackOrAction)) {
      return super.bind(keys, callbackOrAction, action);
    }

    if (isObject(keys) && !isArray(keys) && (!callbackOrAction || isString(callbackOrAction))) {
      for (const key in keys) {
        super.bind(key, keys[key], callbackOrAction);
      }
    }

    return this;
  }

  override trigger(keys: string, action?: string | undefined) {
    runWhenIdle(() => {
      super.trigger(keys, action);
    });
    return this;
  }
}

registerSingleton(IKeybindingService, Keybinding, InstantiationType.Eager);
