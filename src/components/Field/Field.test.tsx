import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {Mail} from 'lucide-react';
import {describe, expect, it, vi} from 'vitest';
import {Field, getNecessity} from 'components/Field/Field';
import {fieldRecipe} from 'components/Field/Field.recipe';
import {
  inputRecipe,
  inputStyles,
  statusBorderColor,
} from 'components/Field/inputStyles';
import {assertNonNull, expectSameMarkup} from 'internal/testHelpers';
import {token} from 'styled-system/tokens';

describe('Field', () => {
  it('renders label, description, and status', () => {
    render(
      <Field
        description="Helpful copy"
        inputId="email"
        label="Email"
        status={{type: 'error', message: 'Required'}}>
        <input id="email" />
      </Field>,
    );

    expect(screen.getByText('Email')).toBeInTheDocument();
    expect(screen.getByText('Helpful copy')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Required');
  });

  it('applies root props', () => {
    const ref = vi.fn<(element: HTMLDivElement | null) => void>();

    render(
      <Field
        className="custom-field"
        data-testid="field"
        inputId="name"
        label="Name"
        ref={ref}
        style={{color: 'red'}}>
        <input id="name" />
      </Field>,
    );

    const field = screen.getByTestId('field');
    expect(field).toHaveClass('custom-field');
    expect(field).toHaveStyle({color: 'rgb(255, 0, 0)'});
    expect(ref).toHaveBeenCalledWith(expect.any(HTMLDivElement));
  });

  it('does not pass htmlFor to span when labelAs is span', () => {
    const {container} = render(
      <Field
        inputId="group1"
        label="Options"
        labelAs="span"
        labelId="opt-label">
        <div aria-labelledby="opt-label" role="radiogroup" />
      </Field>,
    );

    // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access
    const labelSpan = assertNonNull(container.querySelector('#opt-label'));
    expect(labelSpan.tagName).toBe('SPAN');
    expect(labelSpan).not.toHaveAttribute('for');
  });

  it('uses the default cursor for a read-only field label', () => {
    render(
      <Field inputId="name" isReadOnly label="Name">
        <input id="name" readOnly />
      </Field>,
    );

    const cursorClass = assertNonNull(
      assertNonNull(fieldRecipe({isReadOnly: true}).label)
        .split(' ')
        .find(className => className.includes('cursor_default')),
    );
    // eslint-disable-next-line testing-library/no-node-access -- the recipe class is applied to the label surrounding its text
    expect(screen.getByText('Name').parentElement).toHaveClass(cursorClass);
  });

  it('shows Optional indicator when isOptional is true', () => {
    render(
      <Field inputId="opt" isOptional label="Name">
        <input id="opt" />
      </Field>,
    );

    expect(screen.getByText('Optional')).toHaveClass('silver-fs_xs');
  });

  it('shows Required indicator when isRequired is true', () => {
    render(
      <Field inputId="req" isRequired label="Name">
        <input id="req" />
      </Field>,
    );

    expect(screen.getByText('Required')).toHaveClass('silver-fs_xs');
  });

  it('baseline-aligns label text and necessity indicators while centering icons', () => {
    const {container} = render(
      <Field
        inputId="alignment"
        isRequired
        label="Name"
        labelIcon={Mail}
        labelTooltip="Why we need this">
        <input id="alignment" />
      </Field>,
    );
    const classes = fieldRecipe();

    // eslint-disable-next-line testing-library/no-node-access -- verifying alignment classes on the label and its icon children
    expect(screen.getByText('Name').parentElement).toHaveClass(
      classes.label ?? '',
    );
    // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access -- icons are intentionally hidden from the accessibility tree
    const icons = container.querySelectorAll('svg');
    expect(icons).toHaveLength(2);
    expect(icons[0]).toHaveClass(classes.labelIcon ?? '');
    // eslint-disable-next-line testing-library/no-node-access -- the label and info button share the label group
    expect(screen.getByText('Name').parentElement?.parentElement).toHaveClass(
      classes.labelGroup ?? '',
    );
    expect(classes.label).toContain('silver-ai_baseline');
    expect(classes.labelIcon).toContain('silver-as_center');
    expect(classes.labelGroup).toContain('silver-ai_center');
  });

  describe('labelTooltip', () => {
    it('renders an info button beside the label, outside it', () => {
      render(
        <Field inputId="email" label="Email" labelTooltip="Why we ask">
          <input id="email" />
        </Field>,
      );

      const button = screen.getByRole('button', {name: 'More information'});
      // eslint-disable-next-line testing-library/no-node-access -- checking the button is not inside the <label>
      const label = assertNonNull(screen.getByText('Email').closest('label'));
      expect(label).not.toContainElement(button);
      // eslint-disable-next-line testing-library/no-node-access -- the label and info button share the label group
      expect(label.parentElement).toContainElement(button);
      expect(screen.getByText('Why we ask')).toBeInTheDocument();
    });

    it('keeps the info button out of the control’s accessible name', () => {
      render(
        <Field inputId="email" label="Email" labelTooltip="Why we ask">
          <input id="email" />
        </Field>,
      );

      expect(screen.getByRole('textbox')).toHaveAccessibleName('Email');
    });

    it('does not focus or click the control when the info button is pressed', async () => {
      const user = userEvent.setup();
      const onClick = vi.fn();
      render(
        <Field inputId="email" label="Email" labelTooltip="Why we ask">
          <input id="email" onClick={onClick} />
        </Field>,
      );

      const button = screen.getByRole('button', {name: 'More information'});
      await user.click(button);

      expect(screen.getByRole('textbox')).not.toHaveFocus();
      expect(onClick).not.toHaveBeenCalled();
      expect(button).toHaveAttribute('aria-expanded', 'true');
    });

    it('keeps the info button beside the label when labelEnd is set', () => {
      render(
        <Field
          inputId="email"
          label="Email"
          labelEnd={<a href="#help">Help</a>}
          labelTooltip="Why we ask">
          <input id="email" />
        </Field>,
      );

      const button = screen.getByRole('button', {name: 'More information'});
      const link = screen.getByRole('link', {name: 'Help'});
      // eslint-disable-next-line testing-library/no-node-access -- the label and info button share the label group
      const group = assertNonNull(button.parentElement);
      expect(group).toContainElement(screen.getByText('Email'));
      expect(group).not.toContainElement(link);
    });

    it('is not rendered while the label is hidden', () => {
      render(
        <Field
          inputId="email"
          isLabelHidden
          label="Email"
          labelTooltip="Why we ask">
          <input id="email" />
        </Field>,
      );

      expect(
        screen.queryByRole('button', {name: 'More information'}),
      ).not.toBeInTheDocument();
      expect(screen.queryByText('Why we ask')).not.toBeInTheDocument();
    });
  });

  describe('labelEnd', () => {
    it('renders at the end of the label row, outside the label', () => {
      const classes = fieldRecipe();
      render(
        <Field
          description="Helpful copy"
          inputId="password"
          label="Password"
          labelEnd={<a href="#reset">Forgot password?</a>}>
          <input id="password" />
        </Field>,
      );

      const link = screen.getByRole('link', {name: 'Forgot password?'});
      // eslint-disable-next-line testing-library/no-node-access -- verifying the label row structure
      const labelEnd = assertNonNull(link.parentElement);
      // eslint-disable-next-line testing-library/no-node-access -- verifying the label row structure
      const labelRow = assertNonNull(labelEnd.parentElement);
      const label = assertNonNull(
        // eslint-disable-next-line testing-library/no-node-access -- the label element wraps the label text
        screen.getByText('Password').closest('label'),
      );

      expect(labelEnd).toHaveClass(classes.labelEnd ?? '');
      expect(labelRow).toHaveClass(classes.labelRow ?? '');
      // eslint-disable-next-line testing-library/no-node-access -- checking the row holds the label then the end content
      expect(Array.from(labelRow.children)).toEqual([label, labelEnd]);
      expect(label).not.toContainElement(link);
      expect(labelRow).not.toContainElement(screen.getByText('Helpful copy'));
      expect(classes.labelRow).toContain('silver-ai_baseline');
      expect(classes.labelEnd).toContain('silver-ms_auto');
    });

    it('keeps the label accessible name and click-to-focus', async () => {
      const user = userEvent.setup();
      render(
        <Field
          inputId="password"
          label="Password"
          labelEnd={<a href="#reset">Forgot password?</a>}>
          <input id="password" />
        </Field>,
      );

      const input = screen.getByRole('textbox', {name: 'Password'});
      await user.click(screen.getByText('Password'));
      expect(input).toHaveFocus();

      await user.click(screen.getByRole('link', {name: 'Forgot password?'}));
      expect(input).not.toHaveFocus();
    });

    it('stays visible on its own row when the label is hidden', () => {
      const classes = fieldRecipe();
      render(
        <Field
          data-testid="field"
          inputId="password"
          isLabelHidden
          label="Password"
          labelEnd={<a href="#reset">Forgot password?</a>}>
          <input id="password" />
        </Field>,
      );

      const link = screen.getByRole('link', {name: 'Forgot password?'});
      // eslint-disable-next-line testing-library/no-node-access -- verifying the end content is a direct child of the root
      const labelEnd = assertNonNull(link.parentElement);
      expect(labelEnd).toHaveClass(classes.labelEnd ?? '');
      // eslint-disable-next-line testing-library/no-node-access -- verifying the end content is outside the visually hidden wrapper
      expect(labelEnd.parentElement).toBe(screen.getByTestId('field'));
      expect(
        screen.getByRole('textbox', {name: 'Password'}),
      ).toBeInTheDocument();
    });

    it('does not wrap the label in a row without end content', () => {
      render(
        <Field data-testid="field" inputId="email" label="Email">
          <input id="email" />
        </Field>,
      );

      // eslint-disable-next-line testing-library/no-node-access -- the label stays a direct child of the root
      expect(screen.getByText('Email').closest('label')?.parentElement).toBe(
        screen.getByTestId('field'),
      );
    });
  });

  describe('getNecessity', () => {
    it('returns isOptional when isOptional is true', () => {
      expect(getNecessity(true, undefined)).toEqual({isOptional: true});
    });

    it('returns isRequired when isRequired is true', () => {
      expect(getNecessity(undefined, true)).toEqual({isRequired: true});
    });

    it('returns empty object when neither is set', () => {
      expect(getNecessity(undefined, undefined)).toEqual({});
    });

    it('returns isOptional when both are true (isOptional wins)', () => {
      expect(getNecessity(true, true)).toEqual({isOptional: true});
    });

    it('returns empty object when both are false', () => {
      expect(getNecessity(false, false)).toEqual({});
    });
  });

  describe('focus shadow tokens', () => {
    it('renders every focus ring as an inset shadow', () => {
      expect(token('shadows.focus')).toMatch(/^inset /);
      expect(token('shadows.focus.error')).toMatch(/^inset /);
      expect(token('shadows.focus.warning')).toMatch(/^inset /);
      expect(token('shadows.focus.success')).toMatch(/^inset /);
    });
  });

  describe('input inline spacing', () => {
    it('uses 12px inline padding and offsets terminal clear buttons by 8px', () => {
      expect(inputRecipe()).toContain('silver-ps_3');
      expect(inputRecipe()).toContain('silver-pe_3');
      expect(inputStyles.clearButton).toContain('silver-me_-2');
    });

    it('insets a leading icon button by its block inset at every size', () => {
      const classesFor = (size: 'sm' | 'md' | 'lg') =>
        inputRecipe({hasStartButton: true, size}).split(' ');

      expect(classesFor('sm')).toContain('silver-ps_0');
      expect(classesFor('md')).toContain(
        'silver-ps_calc(({sizes.component.md}_-_{sizes.component.sm})_/_2_-_{borderWidths.default})',
      );
      expect(classesFor('lg')).toContain(
        'silver-ps_calc(({sizes.component.lg}_-_{sizes.component.sm})_/_2_-_{borderWidths.default})',
      );
      for (const size of ['sm', 'md', 'lg'] as const) {
        expect(classesFor(size)).not.toContain('silver-ps_3');
        expect(classesFor(size)).toContain('silver-gap_1');
        expect(classesFor(size)).not.toContain('silver-gap_2');
      }
    });

    it('insets a leading icon by its block inset at every size', () => {
      for (const size of ['sm', 'md', 'lg'] as const) {
        const classes = inputRecipe({hasStartIcon: true, size}).split(' ');
        expect(classes).toContain(
          `silver-ps_calc(({sizes.component.${size}}_-_{sizes.icon.sm})_/_2_-_{borderWidths.default})`,
        );
        expect(classes).not.toContain('silver-ps_3');
      }
    });
  });

  describe('focus border color', () => {
    // Regression: `_hover` and `_focusWithin` set border-color at equal
    // specificity, so hovering a focused input used to swap the focus border
    // for the hover color. The recipe must re-assert the focus border under
    // `:focus-within:hover` so it wins while hovered.
    it('keeps the primary border when a focused input is hovered', () => {
      expect(inputRecipe()).toContain('focusWithin:hover:silver-bd-c_primary');
    });

    it.each([
      ['error', 'focusWithin:hover:silver-bd-c_status.error.border'],
      ['warning', 'focusWithin:hover:silver-bd-c_status.warning.border'],
      ['success', 'focusWithin:hover:silver-bd-c_status.success.border'],
    ] as const)(
      'keeps the %s status border when a focused input is hovered',
      (status, expectedClass) => {
        expect(inputRecipe({status})).toContain(expectedClass);
      },
    );
  });

  describe('disabled hover', () => {
    // Returns the recipe's one plain `:hover` border-color utility, so the
    // assertions below cannot be satisfied by the `:focus-within:hover`
    // classes that share the same token suffix.
    function hoverBorderClass(className: string): string | undefined {
      return className
        .split(' ')
        .find(name => name.startsWith('hover:silver-bd-c_'));
    }

    // Regression: the wrapper is a plain <div>, so `:hover` matches even when
    // the control inside is disabled. Hovering used to darken the border and
    // falsely signal interactivity.
    it('keeps the resting border when a disabled input is hovered', () => {
      expect(hoverBorderClass(inputRecipe())).toBe(
        'hover:silver-bd-c_fg.muted',
      );
      expect(hoverBorderClass(inputRecipe({isDisabled: true}))).toBe(
        'hover:silver-bd-c_border.emphasized',
      );
    });

    it.each(['error', 'warning', 'success'] as const)(
      'keeps the %s status border when a disabled input is hovered',
      status => {
        expect(hoverBorderClass(inputRecipe({status}))).toBe(
          `hover:silver-bd-c_status.${status}.borderHover`,
        );
        expect(hoverBorderClass(inputRecipe({isDisabled: true, status}))).toBe(
          `hover:silver-bd-c_${statusBorderColor[status]}`,
        );
      },
    );
  });
});

describe('Field empty values', () => {
  it('renders an empty status message as if it were omitted', () => {
    expectSameMarkup(
      <Field
        inputId="email"
        label="Email"
        status={{message: '', type: 'error'}}>
        <input id="email" />
      </Field>,
      <Field inputId="email" label="Email" status={{type: 'error'}}>
        <input id="email" />
      </Field>,
    );
  });
});
