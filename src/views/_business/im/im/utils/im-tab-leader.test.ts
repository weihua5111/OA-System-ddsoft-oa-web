import { afterEach, describe, expect, it } from 'vitest';
import { isImForceSelfConnect } from './im-tab-leader';

describe('im-tab-leader force self connect', () => {
  afterEach(() => {
    localStorage.removeItem('imForceSelfConnect');
  });

  it('defaults to false', () => {
    localStorage.removeItem('imForceSelfConnect');
    expect(isImForceSelfConnect()).toBe(false);
  });

  it('enabled when imForceSelfConnect=1', () => {
    localStorage.setItem('imForceSelfConnect', '1');
    expect(isImForceSelfConnect()).toBe(true);
  });
});
