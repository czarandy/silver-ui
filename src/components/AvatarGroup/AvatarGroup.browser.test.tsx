import {render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import {Avatar} from 'components/Avatar';
import {AvatarGroup} from 'components/AvatarGroup/AvatarGroup';
import {AvatarGroupOverflow} from 'components/AvatarGroup/AvatarGroupOverflow';

const SIZES = ['tiny', 'small', 96] as const;
// Past the 2px border, so text touching the border does not count as padded.
const MIN_TEXT_INSET = 3;

function renderOverflow(
  size: (typeof SIZES)[number],
  count: number,
  onClick?: () => void,
) {
  render(
    <AvatarGroup size={size}>
      <Avatar data-testid="avatar" name="Ada Lovelace" />
      <AvatarGroupOverflow
        count={count}
        data-testid="overflow"
        onClick={onClick}
      />
    </AvatarGroup>,
  );
  const overflow = screen.getByTestId('overflow');
  const text = document.createRange();
  text.selectNodeContents(overflow);
  return {
    avatar: screen.getByTestId('avatar').getBoundingClientRect(),
    overflow: overflow.getBoundingClientRect(),
    text: text.getBoundingClientRect(),
  };
}

describe.each([
  ['static', undefined],
  ['clickable', vi.fn()],
])('%s AvatarGroupOverflow geometry', (_, onClick) => {
  it.each(SIZES)('matches the avatar for short counts at size %s', size => {
    const {avatar, overflow} = renderOverflow(size, 99, onClick);

    expect(overflow.width).toBeCloseTo(avatar.width, 1);
    expect(overflow.height).toBeCloseTo(avatar.height, 1);
  });

  it.each(SIZES)('grows to contain long counts at size %s', size => {
    const {avatar, overflow, text} = renderOverflow(size, 12345, onClick);

    expect(overflow.width).toBeGreaterThan(avatar.width);
    expect(overflow.height).toBeCloseTo(avatar.height, 1);
    expect(text.left - overflow.left).toBeGreaterThan(MIN_TEXT_INSET);
    expect(overflow.right - text.right).toBeGreaterThan(MIN_TEXT_INSET);
  });
});

describe('AvatarGroupOverflow in a narrow group', () => {
  it('keeps custom content on one line without shrinking', () => {
    render(
      <AvatarGroup style={{width: 60}}>
        <Avatar name="Ada Lovelace" />
        <AvatarGroupOverflow count={12} data-testid="overflow">
          View all members
        </AvatarGroupOverflow>
      </AvatarGroup>,
    );

    const overflow = screen.getByTestId('overflow');
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth);
    expect(overflow.scrollHeight).toBeLessThanOrEqual(overflow.clientHeight);
  });
});
