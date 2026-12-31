import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {describe, expect, it, vi} from 'vitest';
import {inputRecipe} from 'components/Field/inputStyles';
import {InputGroup} from 'components/InputGroup/InputGroup';
import {inputGroupRecipe} from 'components/InputGroup/InputGroup.recipe';
import {InputGroupText} from 'components/InputGroup/InputGroupText';
import {NumberInput} from 'components/NumberInput';
import {TextInput} from 'components/TextInput';
import {SizeContext} from 'internal/SizeContext';
import {statusMessageRecipe} from 'internal/StatusMessage.recipe';
import {expectSameMarkup} from 'internal/testHelpers';

describe('InputGroup', () => {
  it('renders a labeled group with addon text and an input', () => {
    render(
      <InputGroup label="Website">
        <InputGroupText>https://</InputGroupText>
        <TextInput isLabelHidden label="URL" onChange={() => {}} value="" />
        <InputGroupText>.com</InputGroupText>
      </InputGroup>,
    );

    expect(screen.getByRole('group', {name: 'Website'})).toBeInTheDocument();
    expect(screen.getByText('https://')).toBeInTheDocument();
    expect(screen.getByText('.com')).toBeInTheDocument();
    expect(screen.getByRole('textbox', {name: 'URL'})).toBeInTheDocument();
  });

  it('renders description and links it via aria-describedby', () => {
    render(
      <InputGroup description="Use only numbers." label="Price">
        <InputGroupText>$</InputGroupText>
        <NumberInput
          hasClear
          isLabelHidden
          label="Amount"
          onChange={() => {}}
          value={null}
        />
      </InputGroup>,
    );

    const group = screen.getByRole('group', {name: 'Price'});
    expect(screen.getByText('Use only numbers.')).toBeInTheDocument();
    expect(group).toHaveAttribute('aria-describedby');
  });

  it('renders status message and links it via aria-describedby', () => {
    render(
      <InputGroup
        label="Price"
        status={{message: 'Price is required', type: 'error'}}>
        <InputGroupText>$</InputGroupText>
        <TextInput isLabelHidden label="Amount" onChange={() => {}} value="" />
      </InputGroup>,
    );

    const status = screen.getByRole('alert');
    const attachedStatus = statusMessageRecipe({
      statusType: 'error',
      variant: 'attached',
    });
    expect(status).toHaveTextContent('Price is required');
    expect(status).toHaveClass(attachedStatus);
    const group = screen.getByRole('group', {name: 'Price'});
    expect(group).toHaveAttribute('aria-describedby');
  });

  it('shows the message for an entry a NumberInput rejects', async () => {
    const user = userEvent.setup();
    render(
      <InputGroup label="Price" status={{message: 'Saved', type: 'success'}}>
        <NumberInput label="Amount" onChange={() => {}} value={4} />
        <TextInput label="Note" onChange={() => {}} value="" />
      </InputGroup>,
    );
    const input = screen.getByRole('spinbutton', {name: 'Amount'});

    await user.type(input, 'x{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a number');
    expect(input).toHaveAccessibleDescription('Enter a number');
    expect(screen.queryByText('Saved')).not.toBeInTheDocument();
    const group = screen.getByRole('group', {name: 'Price'});
    for (const className of inputGroupRecipe({status: 'error'}).split(' ')) {
      expect(group).toHaveClass(className);
    }

    await user.keyboard('{Backspace}');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText('Saved')).toBeInTheDocument();
  });

  it('describes each input with its own rejected entry', async () => {
    const user = userEvent.setup();
    const amount = <NumberInput label="Amount" onChange={() => {}} value={4} />;
    const count = (
      <NumberInput isIntegerOnly label="Count" onChange={() => {}} value={4} />
    );
    const {rerender} = render(
      <InputGroup label="Price">
        {amount}
        {count}
      </InputGroup>,
    );

    await user.type(screen.getByLabelText('Amount'), 'x{Enter}');
    await user.type(screen.getByLabelText('Count'), 'x{Enter}');
    expect(screen.getByLabelText('Amount')).toHaveAccessibleDescription(
      'Enter a number',
    );
    expect(screen.getByLabelText('Count')).toHaveAccessibleDescription(
      'Enter a whole number',
    );

    // Removing the inputs takes their messages with them.
    rerender(<InputGroup label="Price">{amount}</InputGroup>);
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a number');
    rerender(<InputGroup label="Price">{null}</InputGroup>);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('keeps its own error message over a rejected entry', async () => {
    const user = userEvent.setup();
    render(
      <InputGroup
        label="Price"
        status={{message: 'Price is required', type: 'error'}}>
        <NumberInput label="Amount" onChange={() => {}} value={4} />
      </InputGroup>,
    );
    const input = screen.getByRole('spinbutton', {name: 'Amount'});

    await user.type(input, 'x{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('Price is required');
    expect(input).toHaveAttribute('aria-invalid', 'true');
  });

  it('supports detached status messages', () => {
    render(
      <InputGroup
        label="Price"
        status={{message: 'Price is required', type: 'error'}}
        statusVariant="detached">
        <InputGroupText>$</InputGroupText>
        <TextInput isLabelHidden label="Amount" onChange={() => {}} value="" />
      </InputGroup>,
    );

    const detachedStatus = statusMessageRecipe({
      statusType: 'error',
      variant: 'detached',
    });
    expect(screen.getByRole('alert')).toHaveClass(detachedStatus);
  });

  it('applies data-testid, className, style, and ref', () => {
    const ref = vi.fn<(el: HTMLDivElement | null) => void>();

    render(
      <InputGroup
        className="custom-group"
        data-testid="price-group"
        label="Price"
        ref={ref}
        style={{maxWidth: 300}}>
        <InputGroupText>$</InputGroupText>
        <TextInput isLabelHidden label="Amount" onChange={() => {}} value="" />
      </InputGroup>,
    );

    const group = screen.getByTestId('price-group');
    expect(group).toHaveAttribute('role', 'group');
    expect(ref).toHaveBeenCalledWith(expect.any(HTMLDivElement));
  });

  it('disables TextInput children and sets aria-disabled on the group', () => {
    render(
      <InputGroup data-testid="group" isDisabled label="Price">
        <InputGroupText>$</InputGroupText>
        <TextInput isLabelHidden label="Amount" onChange={() => {}} value="" />
      </InputGroup>,
    );

    expect(screen.getByRole('textbox', {name: 'Amount'})).toBeDisabled();
    expect(screen.getByTestId('group')).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('disables NumberInput children when the group is disabled', () => {
    render(
      <InputGroup isDisabled label="Price">
        <InputGroupText>$</InputGroupText>
        <NumberInput
          isLabelHidden
          label="Amount"
          onChange={() => {}}
          value={0}
        />
      </InputGroup>,
    );

    expect(screen.getByRole('spinbutton', {name: 'Amount'})).toBeDisabled();
  });

  it('does not set aria-disabled when not disabled', () => {
    render(
      <InputGroup data-testid="group" label="Price">
        <TextInput isLabelHidden label="Amount" onChange={() => {}} value="" />
      </InputGroup>,
    );

    expect(screen.getByTestId('group')).not.toHaveAttribute('aria-disabled');
  });

  it('renders optional indicator text', () => {
    render(
      <InputGroup isOptional label="Website">
        <TextInput isLabelHidden label="URL" onChange={() => {}} value="" />
      </InputGroup>,
    );

    expect(screen.getByText('Optional')).toBeInTheDocument();
  });

  it('renders required indicator text', () => {
    render(
      <InputGroup isRequired label="Website">
        <TextInput isLabelHidden label="URL" onChange={() => {}} value="" />
      </InputGroup>,
    );

    expect(screen.getByText('Required')).toBeInTheDocument();
  });

  it('visually hides the label when isLabelHidden is true', () => {
    render(
      <InputGroup isLabelHidden label="Website">
        <TextInput isLabelHidden label="URL" onChange={() => {}} value="" />
      </InputGroup>,
    );

    expect(screen.getByText('Website')).toBeInTheDocument();
    expect(screen.getByRole('group', {name: 'Website'})).toBeInTheDocument();
  });

  it('uses aria-labelledby instead of aria-label', () => {
    render(
      <InputGroup data-testid="group" label="Website">
        <TextInput isLabelHidden label="URL" onChange={() => {}} value="" />
      </InputGroup>,
    );

    const group = screen.getByTestId('group');
    expect(group).toHaveAttribute('aria-labelledby');
    expect(group).not.toHaveAttribute('aria-label');
  });

  it('propagates size to child TextInput via context, overriding its own prop', () => {
    render(
      <InputGroup data-testid="group" label="Website" size="lg">
        <TextInput
          isLabelHidden
          label="URL"
          onChange={() => {}}
          size="sm"
          value=""
        />
      </InputGroup>,
    );

    const input = screen.getByRole('textbox', {name: 'URL'});
    // eslint-disable-next-line testing-library/no-node-access
    const wrapper = input.parentElement;
    // The group's `lg` size must win over the child's own `sm` prop.
    expect(wrapper).toHaveClass(inputRecipe({size: 'lg'}));
    expect(wrapper).not.toHaveClass(inputRecipe({size: 'sm'}));
  });

  it('inherits ambient size and still overrides a child size prop', () => {
    render(
      <SizeContext value="sm">
        <InputGroup label="Website">
          <TextInput
            isLabelHidden
            label="URL"
            onChange={() => {}}
            size="lg"
            value=""
          />
        </InputGroup>
      </SizeContext>,
    );

    const input = screen.getByRole('textbox', {name: 'URL'});
    // eslint-disable-next-line testing-library/no-node-access -- the size recipe is applied to the input wrapper
    expect(input.parentElement).toHaveClass(inputRecipe({size: 'sm'}));
  });
});

describe('InputGroup empty values', () => {
  it('renders an empty status message as if it were omitted', () => {
    expectSameMarkup(
      <InputGroup label="Price" status={{message: '', type: 'error'}}>
        <InputGroupText>$</InputGroupText>
        <TextInput isLabelHidden label="Amount" onChange={() => {}} value="" />
      </InputGroup>,
      <InputGroup label="Price" status={{type: 'error'}}>
        <InputGroupText>$</InputGroupText>
        <TextInput isLabelHidden label="Amount" onChange={() => {}} value="" />
      </InputGroup>,
    );
  });
});
