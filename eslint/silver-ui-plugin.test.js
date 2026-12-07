import {RuleTester} from 'eslint';
import tseslint from 'typescript-eslint';
import plugin from './silver-ui-plugin.js';

const requireComponentPropsRule = plugin.rules['require-component-props'];
const booleanPropNamingRule = plugin.rules['boolean-prop-naming'];
const exhaustiveDepsRule = plugin.rules['exhaustive-deps'];
const noDirectColorTokensRule = plugin.rules['no-direct-color-tokens'];
const noRedundantBoxSizingRule = plugin.rules['no-redundant-box-sizing'];
const noRecipeExportsRule = plugin.rules['no-recipe-exports'];
const noRecipeTypeImportsRule = plugin.rules['no-recipe-type-imports'];
const preferIsNonEmptyReactNodeRule =
  plugin.rules['prefer-is-non-empty-react-node'];
const noUselessFragmentWithCommentRule =
  plugin.rules['no-useless-fragment-with-comment'];
const noUselessUndefinedPropRule = plugin.rules['no-useless-undefined-prop'];
const preferHoistedRecipesRule = plugin.rules['prefer-hoisted-recipes'];
const tester = new RuleTester({
  languageOptions: {
    parser: tseslint.parser,
    parserOptions: {
      ecmaFeatures: {jsx: true},
    },
  },
});
const typeAwareLanguageOptions = {
  parser: tseslint.parser,
  parserOptions: {
    ecmaFeatures: {jsx: true},
    projectService: {
      allowDefaultProject: ['src/components/Example/*.tsx'],
    },
    tsconfigRootDir: import.meta.dirname + '/..',
  },
};

tester.run('exhaustive-deps', exhaustiveDepsRule, {
  valid: [
    {
      name: 'allows configured stable hooks to be omitted from dependencies',
      code: `
        function Example({ value }) {
          const latest = useLatest(value);

          useEffect(() => {
            latest.current();
          }, []);
        }
      `,
      options: [{stableHooks: ['useLatest']}],
    },
    {
      name: 'preserves upstream useRef behavior',
      code: `
        function Example({ value }) {
          const latest = useRef(value);

          useEffect(() => {
            latest.current();
          }, []);
        }
      `,
    },
  ],
  invalid: [
    {
      name: 'reports stable hook values without the stableHooks option',
      code: `
        function Example({ value }) {
          const latest = useLatest(value);

          useEffect(() => {
            latest.current();
          }, []);
        }
      `,
      errors: [
        {
          message:
            "React Hook useEffect has a missing dependency: 'latest'. Either include it or remove the dependency array.",
          suggestions: 1,
        },
      ],
    },
  ],
});

tester.run('require-component-props', requireComponentPropsRule, {
  valid: [
    {
      name: 'function declaration with all required props',
      code: 'export function Button({ className, style, ref, "data-testid": dataTestId, ...rest }) { return <button />; }',
      filename: 'src/components/Button/Button.tsx',
    },
    {
      name: 'arrow function with all required props',
      code: 'export const Button = ({ className, style, ref, "data-testid": dataTestId, ...rest }) => <button />;',
      filename: 'src/components/Button/Button.tsx',
    },
    {
      name: 'non-component file is ignored',
      code: 'export function helper() { return null; }',
      filename: 'src/lib/utils.ts',
    },
    {
      name: 'test file is ignored',
      code: 'export function Button({ children }) { return <button />; }',
      filename: 'src/components/Button/Button.test.tsx',
    },
    {
      name: 'story file is ignored',
      code: 'export function Button({ children }) { return <button />; }',
      filename: 'src/components/Button/Button.stories.tsx',
    },
    {
      name: 'recipe file is ignored',
      code: 'export const buttonRecipe = cva({});',
      filename: 'src/components/Button/Button.recipe.ts',
    },
    {
      name: 'internal components are ignored',
      code: 'export function VisuallyHidden({ children, ref }) { return <span ref={ref}>{children}</span>; }',
      filename: 'src/components/internal/VisuallyHidden.tsx',
    },
  ],
  invalid: [
    {
      name: 'missing className',
      code: 'export function Button({ style, ref }) { return <button />; }',
      filename: 'src/components/Button/Button.tsx',
      errors: [
        {
          messageId: 'missingPropDestructure',
          data: {name: 'Button', prop: 'className'},
        },
        {
          messageId: 'missingPropDestructure',
          data: {name: 'Button', prop: 'data-testid'},
        },
      ],
    },
    {
      name: 'missing style',
      code: 'export function Button({ className, ref }) { return <button />; }',
      filename: 'src/components/Button/Button.tsx',
      errors: [
        {
          messageId: 'missingPropDestructure',
          data: {name: 'Button', prop: 'style'},
        },
        {
          messageId: 'missingPropDestructure',
          data: {name: 'Button', prop: 'data-testid'},
        },
      ],
    },
    {
      name: 'missing ref',
      code: 'export function Button({ className, style }) { return <button />; }',
      filename: 'src/components/Button/Button.tsx',
      errors: [
        {
          messageId: 'missingPropDestructure',
          data: {name: 'Button', prop: 'ref'},
        },
        {
          messageId: 'missingPropDestructure',
          data: {name: 'Button', prop: 'data-testid'},
        },
      ],
    },
    {
      name: 'all required props missing',
      code: 'export function Button({ children }) { return <button />; }',
      filename: 'src/components/Button/Button.tsx',
      errors: [
        {
          messageId: 'missingPropDestructure',
          data: {name: 'Button', prop: 'className'},
        },
        {
          messageId: 'missingPropDestructure',
          data: {name: 'Button', prop: 'style'},
        },
        {
          messageId: 'missingPropDestructure',
          data: {name: 'Button', prop: 'ref'},
        },
        {
          messageId: 'missingPropDestructure',
          data: {name: 'Button', prop: 'data-testid'},
        },
      ],
    },
    {
      name: 'arrow function missing all props',
      code: 'export const Card = ({ children }) => <div />;',
      filename: 'src/components/Card/Card.tsx',
      errors: [
        {
          messageId: 'missingPropDestructure',
          data: {name: 'Card', prop: 'className'},
        },
        {
          messageId: 'missingPropDestructure',
          data: {name: 'Card', prop: 'style'},
        },
        {
          messageId: 'missingPropDestructure',
          data: {name: 'Card', prop: 'ref'},
        },
        {
          messageId: 'missingPropDestructure',
          data: {name: 'Card', prop: 'data-testid'},
        },
      ],
    },
  ],
});

tester.run('boolean-prop-naming', booleanPropNamingRule, {
  valid: [
    {
      name: 'allows is and has boolean prop prefixes',
      code: `
        interface ButtonProps {
          isDisabled?: boolean;
          hasIcon?: boolean;
          label: string;
        }
      `,
    },
    {
      name: 'allows boolean unions with is and has prefixes',
      code: `
        type TooltipProps = {
          isOpen?: boolean | undefined;
          hasHoverIndication?: 'auto' | boolean;
        };
      `,
    },
    {
      name: 'ignores mixed boolean unions without boolean prefixes',
      code: `
        type TooltipProps = {
          hoverIndication?: 'auto' | boolean;
        };
      `,
    },
    {
      name: 'allows is and has prefixes on non-Props interfaces',
      code: `
        interface TruncationState {
          isTruncated: boolean;
        }
      `,
    },
    {
      name: 'allows getIs and getHas predicate function properties',
      code: `
        interface AccordionContextValue {
          getIsOpen: (value: string) => boolean;
          getHasItem: (value: string) => true | false;
        }
      `,
    },
    {
      name: 'ignores non-boolean props',
      code: `
        interface LinkProps {
          target?: string;
          label: string;
        }
      `,
    },
    {
      name: 'allows is and has prefixes on function parameters',
      code: `
        function toggle(isOpen: boolean) {}
      `,
    },
    {
      name: 'allows is and has prefixes on arrow function parameters',
      code: `
        const toggle = (hasItems: boolean) => {};
      `,
    },
    {
      name: 'ignores non-boolean function parameters',
      code: `
        function foo(name: string, count: number) {}
      `,
    },
    {
      name: 'ignores destructured function parameters',
      code: `
        function foo({ isDisabled }: { isDisabled: boolean }) {}
      `,
    },
    {
      name: 'ignores untyped prefixed function parameters',
      code: `
        const onOpenChange = isOpen => {};
      `,
    },
    {
      name: 'allows is prefix on parameters with defaults',
      code: `
        function foo(isActive: boolean = true) {}
      `,
    },
  ],
  invalid: [
    {
      name: 'reports boolean interface props without is or has',
      code: `
        interface ButtonProps {
          disabled?: boolean;
        }
      `,
      errors: [
        {
          messageId: 'invalidBooleanProp',
          data: {name: 'disabled'},
        },
      ],
    },
    {
      name: 'reports boolean type literal props without is or has',
      code: `
        type LinkProps = {
          external?: boolean | undefined;
        };
      `,
      errors: [
        {
          messageId: 'invalidBooleanProp',
          data: {name: 'external'},
        },
      ],
    },
    {
      name: 'reports boolean literal unions without is or has',
      code: `
        interface ToggleProps {
          selected?: true | false;
        }
      `,
      errors: [
        {
          messageId: 'invalidBooleanProp',
          data: {name: 'selected'},
        },
      ],
    },
    {
      name: 'reports boolean props on non-Props interfaces',
      code: `
        interface TruncationState {
          truncated: boolean;
        }
      `,
      errors: [
        {
          messageId: 'invalidBooleanProp',
          data: {name: 'truncated'},
        },
      ],
    },
    {
      name: 'reports boolean predicate props without getIs or getHas',
      code: `
        interface AccordionContextValue {
          isOpen: (value: string) => boolean;
          hasItem: (value: string) => true | false;
        }
      `,
      errors: [
        {
          messageId: 'invalidBooleanPredicateProp',
          data: {name: 'isOpen'},
        },
        {
          messageId: 'invalidBooleanPredicateProp',
          data: {name: 'hasItem'},
        },
      ],
    },
    {
      name: 'reports boolean function parameters without is or has',
      code: `
        function foo(foobar: boolean) {}
      `,
      errors: [
        {
          messageId: 'invalidBooleanParam',
          data: {name: 'foobar'},
        },
      ],
    },
    {
      name: 'reports boolean arrow function parameters without is or has',
      code: `
        const check = (valid: boolean) => {};
      `,
      errors: [
        {
          messageId: 'invalidBooleanParam',
          data: {name: 'valid'},
        },
      ],
    },
    {
      name: 'reports boolean parameters with defaults without is or has',
      code: `
        function foo(active: boolean = true) {}
      `,
      errors: [
        {
          messageId: 'invalidBooleanParam',
          data: {name: 'active'},
        },
      ],
    },
    {
      name: 'reports is-prefixed props without boolean types',
      code: `
        interface MeterProps {
          isFoo?: number;
        }
      `,
      errors: [
        {
          messageId: 'invalidPrefixedProp',
          data: {name: 'isFoo'},
        },
      ],
    },
    {
      name: 'reports has-prefixed props without boolean types',
      code: `
        interface CardProps {
          hasTitle?: string;
        }
      `,
      errors: [
        {
          messageId: 'invalidPrefixedProp',
          data: {name: 'hasTitle'},
        },
      ],
    },
    {
      name: 'reports is-prefixed literal props without boolean types',
      code: `
        type BadgeProps = {
          isVariant?: 'success' | 'error';
        };
      `,
      errors: [
        {
          messageId: 'invalidPrefixedProp',
          data: {name: 'isVariant'},
        },
      ],
    },
    {
      name: 'reports is-prefixed function parameters without boolean types',
      code: `
        function foo(isCount: number) {}
      `,
      errors: [
        {
          messageId: 'invalidPrefixedParam',
          data: {name: 'isCount'},
        },
      ],
    },
    {
      name: 'reports has-prefixed parameters with defaults without boolean types',
      code: `
        function foo(hasCount: number = 1) {}
      `,
      errors: [
        {
          messageId: 'invalidPrefixedParam',
          data: {name: 'hasCount'},
        },
      ],
    },
  ],
});

tester.run('no-direct-color-tokens', noDirectColorTokensRule, {
  valid: [
    {
      name: 'allows semantic color tokens',
      code: `
        const styles = {
          root: css({
            bg: 'bg.selected',
            color: 'status.error.fg',
            borderColor: 'surface.red.fg',
            boxShadow: '0 0 0 2px token(colors.primary.subtle)',
          }),
        };
      `,
    },
    {
      name: 'allows semantic color token references in token helpers',
      code: `
        const style = {
          backgroundColor: 'token(colors.bg.selected)',
          color: 'token(colors.fg.onPrimary)',
        };
      `,
    },
    {
      name: 'allows non-color strings',
      code: `
        const label = 'red alert';
        const icon = 'icon.md';
      `,
    },
  ],
  invalid: [
    {
      name: 'reports primitive palette tokens',
      code: `
        const styles = {
          root: css({
            bg: 'red.600',
            color: 'silver-neutral.200',
          }),
        };
      `,
      errors: [
        {
          messageId: 'directColor',
          data: {color: 'red.600'},
        },
        {
          messageId: 'directColor',
          data: {color: 'silver-neutral.200'},
        },
      ],
    },
    {
      name: 'reports primitive token helper references',
      code: `
        const style = {
          backgroundColor: 'token(colors.blue.100)',
        };
      `,
      errors: [
        {
          messageId: 'directColor',
          data: {color: 'blue.100'},
        },
      ],
    },
    {
      name: 'reports primitive css variable references',
      code: `
        const style = {
          backgroundColor: 'var(--silver-colors-primary-50)',
        };
      `,
      errors: [
        {
          messageId: 'directColor',
          data: {color: 'var(--silver-colors-primary-50)'},
        },
      ],
    },
    {
      name: 'reports raw color literals',
      code: `
        const styles = {
          root: css({
            bg: '#fff',
            color: 'rgba(0, 0, 0, 0.4)',
          }),
        };
      `,
      errors: [
        {
          messageId: 'directColor',
          data: {color: '#fff'},
        },
        {
          messageId: 'directColor',
          data: {color: 'rgba('},
        },
      ],
    },
    {
      name: 'reports named primitive colors',
      code: `
        const styles = {
          root: css({
            bg: 'white',
            color: '{colors.black}',
          }),
        };
      `,
      errors: [
        {
          messageId: 'directColor',
          data: {color: 'white'},
        },
        {
          messageId: 'directColor',
          data: {color: 'colors.black'},
        },
      ],
    },
  ],
});

tester.run('prefer-is-non-empty-react-node', preferIsNonEmptyReactNodeRule, {
  valid: [
    {
      name: 'allows isNonEmptyReactNode checks',
      code: `
        import type {ReactNode} from 'react';
        import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';

        export function Example({children}: {children?: ReactNode}) {
          return isNonEmptyReactNode(children) ? <div>{children}</div> : null;
        }
      `,
      filename: 'src/components/Example/Example.tsx',
      languageOptions: typeAwareLanguageOptions,
    },
    {
      name: 'ignores string null checks that do not guard rendering the string',
      code: `
        export function Example({href, label}: {href?: string; label?: string}) {
          const id = label != null ? 'example-label' : undefined;
          return href != null ? <a aria-describedby={id} href="/">Go</a> : null;
        }
      `,
      filename: 'src/components/Example/Example.tsx',
      languageOptions: typeAwareLanguageOptions,
    },
    {
      name: 'ignores strings passed to non-slot attributes',
      code: `
        export function Example({href}: {href?: string}) {
          return href != null ? <a href={href}>Go</a> : null;
        }
      `,
      filename: 'src/components/Example/Example.tsx',
      languageOptions: typeAwareLanguageOptions,
    },
    {
      name: 'ignores string literal unions, which cannot be empty',
      code: `
        export function Example({text}: {text: 'Optional' | 'Required' | null}) {
          return text != null ? <span>{text}</span> : null;
        }
      `,
      filename: 'src/components/Example/Example.tsx',
      languageOptions: typeAwareLanguageOptions,
    },
    {
      name: 'ignores non-string, non-ReactNode null checks',
      code: `
        export function Example({count}: {count?: number}) {
          return count != null ? <span>{count}</span> : null;
        }
      `,
      filename: 'src/components/Example/Example.tsx',
      languageOptions: typeAwareLanguageOptions,
    },
  ],
  invalid: [
    {
      name: 'replaces loose positive ReactNode null checks and adds import',
      code: `import type {ReactNode} from 'react';

export function Example({children}: {children?: ReactNode}) {
  return children != null ? <div>{children}</div> : null;
}
`,
      output: `import type {ReactNode} from 'react';
import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';

export function Example({children}: {children?: ReactNode}) {
  return isNonEmptyReactNode(children) ? <div>{children}</div> : null;
}
`,
      filename: 'src/components/Example/Example.tsx',
      languageOptions: typeAwareLanguageOptions,
      errors: [
        {messageId: 'preferIsNonEmptyReactNode', data: {name: 'children'}},
      ],
    },
    {
      name: 'replaces negative ReactNode null checks with negated utility',
      code: `
        import type {ReactNode} from 'react';
        import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';

        export function Example({children}: {children?: ReactNode}) {
          return children == null ? null : <div>{children}</div>;
        }
      `,
      output: `
        import type {ReactNode} from 'react';
        import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';

        export function Example({children}: {children?: ReactNode}) {
          return !isNonEmptyReactNode(children) ? null : <div>{children}</div>;
        }
      `,
      filename: 'src/components/Example/Example.tsx',
      languageOptions: typeAwareLanguageOptions,
      errors: [
        {messageId: 'preferIsNonEmptyReactNode', data: {name: 'children'}},
      ],
    },
    {
      name: 'replaces React.ReactNode strict null checks',
      code: `import type React from 'react';

export function Example({slot}: {slot?: React.ReactNode}) {
  if (slot !== null) {
    return <div>{slot}</div>;
  }
  return null;
}
`,
      output: `import type React from 'react';
import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';

export function Example({slot}: {slot?: React.ReactNode}) {
  if (isNonEmptyReactNode(slot)) {
    return <div>{slot}</div>;
  }
  return null;
}
`,
      filename: 'src/components/Example/Example.tsx',
      languageOptions: typeAwareLanguageOptions,
      errors: [{messageId: 'preferIsNonEmptyReactNode', data: {name: 'slot'}}],
    },
    {
      name: 'replaces null checks on a string slot rendered as JSX content',
      code: `
        import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';

        export function Example({label}: {label?: string}) {
          return label != null ? <div>{label}</div> : null;
        }
      `,
      output: `
        import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';

        export function Example({label}: {label?: string}) {
          return isNonEmptyReactNode(label) ? <div>{label}</div> : null;
        }
      `,
      filename: 'src/components/Example/Example.tsx',
      languageOptions: typeAwareLanguageOptions,
      errors: [{messageId: 'preferIsNonEmptyReactNode', data: {name: 'label'}}],
    },
    {
      name: 'replaces negative null checks on a string slot in the alternate branch',
      code: `
        import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';

        export function Example({item}: {item: {title?: string}}) {
          return item.title == null ? null : <h2>{item.title}</h2>;
        }
      `,
      output: `
        import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';

        export function Example({item}: {item: {title?: string}}) {
          return !isNonEmptyReactNode(item.title) ? null : <h2>{item.title}</h2>;
        }
      `,
      filename: 'src/components/Example/Example.tsx',
      languageOptions: typeAwareLanguageOptions,
      errors: [
        {messageId: 'preferIsNonEmptyReactNode', data: {name: 'item.title'}},
      ],
    },
    {
      name: 'replaces string null checks guarding a JSX attribute in an if statement',
      code: `
        import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';

        export function Example({tooltip}: {tooltip?: string}) {
          if (tooltip != null) {
            return <Tip content={tooltip}>Go</Tip>;
          }
          return null;
        }
      `,
      output: `
        import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';

        export function Example({tooltip}: {tooltip?: string}) {
          if (isNonEmptyReactNode(tooltip)) {
            return <Tip content={tooltip}>Go</Tip>;
          }
          return null;
        }
      `,
      filename: 'src/components/Example/Example.tsx',
      languageOptions: typeAwareLanguageOptions,
      errors: [
        {messageId: 'preferIsNonEmptyReactNode', data: {name: 'tooltip'}},
      ],
    },
    {
      name: 'replaces string null checks inside an && chain',
      code: `
        import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';

        export function Example({isOpen, units}: {isOpen: boolean; units?: string | null}) {
          return isOpen && units != null && <span>{units}</span>;
        }
      `,
      output: `
        import isNonEmptyReactNode from 'internal/isNonEmptyReactNode';

        export function Example({isOpen, units}: {isOpen: boolean; units?: string | null}) {
          return isOpen && isNonEmptyReactNode(units) && <span>{units}</span>;
        }
      `,
      filename: 'src/components/Example/Example.tsx',
      languageOptions: typeAwareLanguageOptions,
      errors: [{messageId: 'preferIsNonEmptyReactNode', data: {name: 'units'}}],
    },
  ],
});

tester.run('no-redundant-box-sizing', noRedundantBoxSizingRule, {
  valid: [
    {
      name: 'allows boxSizing: content-box (intentional override)',
      code: `
        const styles = css({
          boxSizing: 'content-box',
        });
      `,
    },
    {
      name: 'allows non-boxSizing properties',
      code: `
        const styles = css({
          display: 'flex',
          position: 'relative',
        });
      `,
    },
  ],
  invalid: [
    {
      name: 'reports standalone boxSizing: border-box',
      code: `
        const styles = css({
          boxSizing: 'border-box',
          display: 'flex',
        });
      `,
      output: `
        const styles = css({
          display: 'flex',
        });
      `,
      errors: [{messageId: 'redundant'}],
    },
    {
      name: 'reports boxSizing: border-box as the only property',
      code: `
        const styles = css({
          boxSizing: 'border-box',
        });
      `,
      output: `
        const styles = css({
        });
      `,
      errors: [{messageId: 'redundant'}],
    },
    {
      name: 'reports boxSizing: border-box at the end of object',
      code: `
        const styles = css({
          display: 'flex',
          boxSizing: 'border-box',
        });
      `,
      output: `
        const styles = css({
          display: 'flex',
        });
      `,
      errors: [{messageId: 'redundant'}],
    },
    {
      name: 'reports boxSizing: border-box even with all: unset',
      code: `
        const styles = css({
          all: 'unset',
          boxSizing: 'border-box',
          display: 'flex',
        });
      `,
      output: `
        const styles = css({
          all: 'unset',
          display: 'flex',
        });
      `,
      errors: [{messageId: 'redundant'}],
    },
  ],
});

tester.run('no-recipe-exports', noRecipeExportsRule, {
  valid: [
    {
      name: 'barrel exports the component and its prop types',
      code: "export {Divider, type DividerProps, type DividerOrientation} from './Divider';",
      filename: 'src/components/Divider/index.ts',
    },
    {
      name: 'singular *Variant union type is allowed',
      code: "export {Divider, type DividerVariant} from './Divider';",
      filename: 'src/components/Divider/index.ts',
    },
    {
      name: 'root barrel re-exporting only component + props',
      code: "export {Switch, type SwitchProps} from './components/Switch';",
      filename: 'src/index.ts',
    },
  ],
  invalid: [
    {
      name: 're-export from a recipe module',
      code: "export {dividerRecipe, type DividerVariants} from './Divider.recipe';",
      filename: 'src/components/Divider/index.ts',
      errors: [{messageId: 'recipeModuleReexport'}],
    },
    {
      name: 'wildcard re-export from a recipe module',
      code: "export * from './Divider.recipe';",
      filename: 'src/components/Divider/index.ts',
      errors: [{messageId: 'recipeModuleReexport'}],
    },
    {
      name: 'recipe name re-exported via a component barrel',
      code: "export {Blockquote, blockquoteRecipe, type BlockquoteProps} from './components/Blockquote';",
      filename: 'src/index.ts',
      errors: [
        {messageId: 'recipeNamedExport', data: {name: 'blockquoteRecipe'}},
      ],
    },
    {
      name: 'recipe *Variants type re-exported via a component barrel',
      code: "export {Skeleton, type SkeletonVariants} from './components/Skeleton';",
      filename: 'src/index.ts',
      errors: [
        {messageId: 'recipeNamedExport', data: {name: 'SkeletonVariants'}},
      ],
    },
  ],
});

tester.run('no-recipe-type-imports', noRecipeTypeImportsRule, {
  valid: [
    {
      name: 'allows component implementation to import recipe values',
      code: "import {buttonRecipe} from './Button.recipe';",
      filename: 'src/components/Button/Button.tsx',
    },
    {
      name: 'allows public types from plain types modules',
      code: "import type {ButtonSize} from './Button.types';",
      filename: 'src/components/Button/Button.tsx',
    },
    {
      name: 'allows value imports from another component recipe',
      code: "import {buttonRecipe} from '../Button/Button.recipe';",
      filename: 'src/components/ToggleButton/ToggleButton.tsx',
    },
  ],
  invalid: [
    {
      name: 'reports mixed value and type imports from recipe modules',
      code: "import {buttonRecipe, type ButtonVariants} from './Button.recipe';",
      filename: 'src/components/Button/Button.tsx',
      errors: [{messageId: 'recipeTypeImport'}],
    },
    {
      name: 'reports type-only imports from recipe modules',
      code: "import type {ButtonVariants} from './Button.recipe';",
      filename: 'src/components/Button/Button.tsx',
      errors: [{messageId: 'recipeTypeImport'}],
    },
    {
      name: 'reports type re-exports from recipe modules',
      code: "export type {ButtonVariants} from './Button.recipe';",
      filename: 'src/components/Button/Button.types.ts',
      errors: [{messageId: 'recipeTypeImport'}],
    },
  ],
});

tester.run(
  'no-useless-fragment-with-comment',
  noUselessFragmentWithCommentRule,
  {
    valid: [
      {
        // Handled by @eslint-react/jsx-no-useless-fragment, not this rule.
        name: 'single element, no comment',
        code: 'const x = <><Foo /></>;',
      },
      {
        name: 'comment plus two renderable children',
        code: 'const x = <>{/* note */}<Foo /><Bar /></>;',
      },
      {
        name: 'comment but no renderable child',
        code: 'const x = <>{/* note */}</>;',
      },
      {
        name: 'comment beside a value expression container (may be load-bearing)',
        code: 'const x = <>{/* note */}{value}</>;',
      },
      {
        name: 'comment inside a non-fragment element',
        code: 'const x = <div>{/* note */}<Foo /></div>;',
      },
    ],
    invalid: [
      {
        name: 'comment before single element in expression position',
        code: 'const x = <>{/* note */}<Foo /></>;',
        output: 'const x = /* note */<Foo />;',
        errors: [{messageId: 'uselessFragment'}],
      },
      {
        name: 'comment after single element in expression position',
        code: 'const x = <><Foo />{/* note */}</>;',
        output: 'const x = <Foo />/* note */;',
        errors: [{messageId: 'uselessFragment'}],
      },
      {
        name: 'fragment is a JSX child — comment braces are kept',
        code: 'const x = <div><>{/* note */}<Foo /></></div>;',
        output: 'const x = <div>{/* note */}<Foo /></div>;',
        errors: [{messageId: 'uselessFragment'}],
      },
      {
        name: 'multiline fragment in expression position',
        code: 'const x = (\n  <>\n    {/* note */}\n    <Foo />\n  </>\n);',
        output: 'const x = (\n  /* note */\n    <Foo />\n);',
        errors: [{messageId: 'uselessFragment'}],
      },
    ],
  },
);

tester.run('no-useless-undefined-prop', noUselessUndefinedPropRule, {
  valid: [
    {
      name: 'prop with a real value',
      code: 'const x = <Foo bar={value} />;',
    },
    {
      name: 'prop omitted entirely',
      code: 'const x = <Foo />;',
    },
    {
      name: 'undefined as a ternary branch',
      code: 'const x = <Foo bar={cond ? value : undefined} />;',
    },
    {
      name: 'undefined override after a spread',
      code: 'const x = <Foo {...props} bar={undefined} />;',
    },
    {
      name: 'undefined override after a spread, with an attr between',
      code: 'const x = <Foo {...props} a={1} bar={undefined} />;',
    },
  ],
  invalid: [
    {
      name: 'lone undefined prop',
      code: 'const x = <Foo bar={undefined} />;',
      output: 'const x = <Foo />;',
      errors: [{messageId: 'uselessUndefinedProp', data: {name: 'bar'}}],
    },
    {
      name: 'undefined prop between other props',
      code: 'const x = <Foo a={1} bar={undefined} c={2} />;',
      output: 'const x = <Foo a={1} c={2} />;',
      errors: [{messageId: 'uselessUndefinedProp', data: {name: 'bar'}}],
    },
    {
      name: 'spread comes after, so undefined is still useless',
      code: 'const x = <Foo bar={undefined} {...props} />;',
      output: 'const x = <Foo {...props} />;',
      errors: [{messageId: 'uselessUndefinedProp', data: {name: 'bar'}}],
    },
    {
      name: 'multiline attribute',
      code: 'const x = (\n  <Foo\n    bar={undefined}\n    c={2}\n  />\n);',
      output: 'const x = (\n  <Foo\n    c={2}\n  />\n);',
      errors: [{messageId: 'uselessUndefinedProp', data: {name: 'bar'}}],
    },
  ],
});

tester.run('prefer-hoisted-recipes', preferHoistedRecipesRule, {
  valid: [
    {
      name: 'zero-arg recipe call already at module scope',
      code: `import {fooRecipe} from 'components/Foo/Foo.recipe';

const styles = fooRecipe();
`,
    },
    {
      name: 'recipe call with variant args stays in render',
      code: `import {fooRecipe} from 'components/Foo/Foo.recipe';

export function Foo({size}) {
  const classes = fooRecipe({size});
  return <div className={classes.root} />;
}
`,
    },
    {
      name: 'call to an identifier not imported from a recipe module is ignored',
      code: `import {helper} from 'utils/helper';

export function Foo() {
  const value = helper();
  return <div className={value} />;
}
`,
    },
    {
      name: 'a locally defined recipe (not imported) is ignored',
      code: `import {cva} from 'styled-system/css';

const fooRecipe = cva({});

export function Foo() {
  const classes = fooRecipe();
  return <div className={classes.root} />;
}
`,
    },
  ],
  invalid: [
    {
      name: 'hoists a simple declaration from the component body',
      code: `import {fooRecipe} from 'components/Foo/Foo.recipe';

export function Foo() {
  const classes = fooRecipe();
  return <div className={classes.root} />;
}
`,
      output: `import {fooRecipe} from 'components/Foo/Foo.recipe';

const classes = fooRecipe();

export function Foo() {
  return <div className={classes.root} />;
}
`,
      errors: [{messageId: 'hoistRecipeCall', data: {name: 'fooRecipe'}}],
    },
    {
      name: 'hoists a declaration and removes the trailing blank line',
      code: `import {fooRecipe} from 'components/Foo/Foo.recipe';

export function Foo() {
  const classes = fooRecipe();

  return <div className={classes.root} />;
}
`,
      output: `import {fooRecipe} from 'components/Foo/Foo.recipe';

const classes = fooRecipe();

export function Foo() {
  return <div className={classes.root} />;
}
`,
      errors: [{messageId: 'hoistRecipeCall', data: {name: 'fooRecipe'}}],
    },
    {
      name: 'hoists a declaration out of a nested callback',
      code: `import {fooRecipe} from 'components/Foo/Foo.recipe';

export function Foo() {
  const render = () => {
    const classes = fooRecipe();
    return classes.root;
  };
  return render();
}
`,
      output: `import {fooRecipe} from 'components/Foo/Foo.recipe';

const classes = fooRecipe();

export function Foo() {
  const render = () => {
    return classes.root;
  };
  return render();
}
`,
      errors: [{messageId: 'hoistRecipeCall', data: {name: 'fooRecipe'}}],
    },
    {
      name: 'reports an inline recipe call inside cx without a fix',
      code: `import {fooRecipe} from 'components/Foo/Foo.recipe';
import {cx} from 'utils/cx';

export function Foo({className}) {
  return <div className={cx(fooRecipe(), className)} />;
}
`,
      output: null,
      errors: [{messageId: 'hoistRecipeCall', data: {name: 'fooRecipe'}}],
    },
    {
      name: 'reports a member access on a recipe call without a fix',
      code: `import {fooRecipe} from 'components/Foo/Foo.recipe';

export function Foo() {
  return <div className={fooRecipe().root} />;
}
`,
      output: null,
      errors: [{messageId: 'hoistRecipeCall', data: {name: 'fooRecipe'}}],
    },
    {
      name: 'does not autofix when a module-scope binding already uses the name',
      code: `import {fooRecipe} from 'components/Foo/Foo.recipe';

const classes = 'existing';

export function Foo() {
  const classes = fooRecipe();
  return <div className={classes.root} />;
}
`,
      output: null,
      errors: [{messageId: 'hoistRecipeCall', data: {name: 'fooRecipe'}}],
    },
  ],
});
