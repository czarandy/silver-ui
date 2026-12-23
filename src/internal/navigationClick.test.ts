import {afterEach, describe, expect, it} from 'vitest';
import {isPlainNavigationClick} from 'internal/navigationClick';

function createClick(
  init?: MouseEventInit,
  markup = '<a href="#home"><span>Home</span></a>',
): MouseEvent {
  document.body.innerHTML = markup;
  const event = new MouseEvent('click', {
    bubbles: true,
    cancelable: true,
    ...init,
  });
  document.querySelector('span')?.dispatchEvent(event);
  return event;
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('isPlainNavigationClick', () => {
  it('accepts an unmodified primary click', () => {
    expect(isPlainNavigationClick(createClick())).toBe(true);
  });

  it('accepts a click outside a link', () => {
    expect(
      isPlainNavigationClick(
        createClick({}, '<button><span>Home</span></button>'),
      ),
    ).toBe(true);
  });

  it.each([
    {metaKey: true},
    {ctrlKey: true},
    {shiftKey: true},
    {altKey: true},
    {button: 1},
  ])('rejects a click with %o', init => {
    expect(isPlainNavigationClick(createClick(init))).toBe(false);
  });

  it('rejects a cancelled click', () => {
    const event = createClick();
    event.preventDefault();
    expect(isPlainNavigationClick(event)).toBe(false);
  });

  it('rejects a click inside a new-tab link', () => {
    expect(
      isPlainNavigationClick(
        createClick(
          {},
          '<a href="#home" target="_blank"><span>Home</span></a>',
        ),
      ),
    ).toBe(false);
  });
});
