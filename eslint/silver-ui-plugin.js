import eslintReact from '@eslint-react/eslint-plugin';
import ts from 'typescript';
import noRawMergeRefs from './no-raw-merge-refs.js';

/**
 * Custom ESLint plugin for silver-ui component conventions.
 *
 * Rules:
 * - silver-ui/require-component-props: Components must accept className, style, ref, and data-testid
 * - silver-ui/boolean-prop-naming: Boolean props must start with is or has
 * - silver-ui/no-direct-color-tokens: Source must use semantic color tokens instead of primitive color tokens
 * - silver-ui/exhaustive-deps: React exhaustive deps with silver-ui stable hook support
 * - silver-ui/prefer-is-non-empty-react-node: ReactNode and rendered string slot null checks must use isNonEmptyReactNode
 * - silver-ui/no-recipe-type-imports: Public types must not depend on Panda recipe modules
 * - silver-ui/prefer-hoisted-recipes: Zero-argument recipe calls must be hoisted to module scope
 * - silver-ui/no-raw-merge-refs: Components and hooks must use useMergeRefs with stable inputs
 */

const reactExhaustiveDeps = eslintReact.rules['exhaustive-deps'];

const exhaustiveDeps = {
  ...reactExhaustiveDeps,
  meta: {
    ...reactExhaustiveDeps.meta,
    schema: [
      {
        ...reactExhaustiveDeps.meta.schema[0],
        properties: {
          ...reactExhaustiveDeps.meta.schema[0].properties,
          stableHooks: {
            type: 'array',
            items: {type: 'string'},
          },
        },
      },
    ],
  },
  create(context) {
    const upstreamVisitors = reactExhaustiveDeps.create(context);
    const callExpressionVisitor = upstreamVisitors.CallExpression;
    const stableHookNames = new Set(
      (context.options?.[0]?.stableHooks ?? []).filter(
        hookName => typeof hookName === 'string',
      ),
    );

    if (stableHookNames.size === 0 || callExpressionVisitor == null) {
      return upstreamVisitors;
    }

    let stableHookCallees = null;

    function withStableHooksAsRefs(callback) {
      const replacements = getStableHookCallees();

      for (const callee of replacements) {
        callee.name = 'useRef';
      }

      try {
        return callback();
      } finally {
        for (const callee of replacements) {
          callee.name = callee.originalName;
        }
      }
    }

    function getStableHookCallees() {
      if (stableHookCallees == null) {
        const sourceCode = context.sourceCode || context.getSourceCode();
        stableHookCallees = collectStableHookCallees(
          sourceCode.ast,
          stableHookNames,
        );
      }

      return stableHookCallees;
    }

    return {
      ...upstreamVisitors,
      CallExpression(node) {
        return withStableHooksAsRefs(() => callExpressionVisitor(node));
      },
    };
  },
};

const requireComponentProps = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Require silver-ui components to accept className, style, ref, and data-testid props',
    },
    messages: {
      missingPropDestructure:
        'Component "{{name}}" must destructure "{{prop}}" from props and pass it to the root element.',
    },
    schema: [],
  },
  create(context) {
    const filename = context.filename || context.getFilename();

    const isComponentFile =
      /src\/components\/[^/]+\/[A-Z][^/]*\.tsx$/.test(filename) &&
      !filename.includes('src/components/internal/') &&
      !filename.includes('/internal/') &&
      !filename.includes('.test.') &&
      !filename.includes('.stories.') &&
      !filename.includes('.recipe.') &&
      !filename.endsWith('Provider.tsx');

    if (!isComponentFile) {
      return {};
    }

    let destructuredProps = new Set();
    let componentName = null;

    return {
      // Named function component: export function Button({ ... })
      FunctionDeclaration(node) {
        if (node.id && /^[A-Z]/.test(node.id.name)) {
          componentName = node.id.name;
          const propsParam = node.params[0];
          if (propsParam && propsParam.type === 'ObjectPattern') {
            for (const prop of propsParam.properties) {
              const propName = getDestructuredPropertyName(prop);
              if (propName != null) {
                destructuredProps.add(propName);
              }
            }
          }
        }
      },
      // Arrow function component: export const Button = ({ ... }) => ...
      VariableDeclarator(node) {
        if (
          node.id.type === 'Identifier' &&
          /^[A-Z]/.test(node.id.name) &&
          node.init &&
          (node.init.type === 'ArrowFunctionExpression' ||
            node.init.type === 'FunctionExpression')
        ) {
          componentName = node.id.name;
          const propsParam = node.init.params[0];
          if (propsParam && propsParam.type === 'ObjectPattern') {
            for (const prop of propsParam.properties) {
              const propName = getDestructuredPropertyName(prop);
              if (propName != null) {
                destructuredProps.add(propName);
              }
            }
          }
        }
      },
      'Program:exit'() {
        if (!componentName) {
          return;
        }

        for (const prop of ['className', 'style', 'ref', 'data-testid']) {
          if (!destructuredProps.has(prop)) {
            context.report({
              loc: {line: 1, column: 0},
              messageId: 'missingPropDestructure',
              data: {name: componentName, prop},
            });
          }
        }
      },
    };
  },
};

function getDestructuredPropertyName(prop) {
  if (prop.type !== 'Property') {
    return null;
  }

  if (prop.key.type === 'Identifier') {
    return prop.key.name;
  }

  if (prop.key.type === 'Literal' && typeof prop.key.value === 'string') {
    return prop.key.value;
  }

  return null;
}

function getPropertyName(node) {
  if (node.key.type === 'Identifier') {
    return node.key.name;
  }

  if (node.key.type === 'Literal' && typeof node.key.value === 'string') {
    return node.key.value;
  }

  return null;
}

function collectStableHookCallees(root, stableHookNames) {
  const callees = [];
  const seen = new WeakSet();

  function visit(node) {
    if (node == null || typeof node !== 'object' || seen.has(node)) {
      return;
    }

    seen.add(node);

    if (node.type === 'CallExpression') {
      const callee = getStableHookCallee(node.callee, stableHookNames);
      if (callee != null) {
        callees.push(callee);
      }
    }

    for (const [key, value] of Object.entries(node)) {
      if (
        key === 'parent' ||
        key === 'loc' ||
        key === 'range' ||
        key === 'tokens' ||
        key === 'comments'
      ) {
        continue;
      }

      if (Array.isArray(value)) {
        for (const child of value) {
          visit(child);
        }
      } else {
        visit(value);
      }
    }
  }

  visit(root);
  return callees;
}

function getStableHookCallee(callee, stableHookNames) {
  if (callee.type === 'Identifier' && stableHookNames.has(callee.name)) {
    return {
      originalName: callee.name,
      set name(value) {
        callee.name = value;
      },
    };
  }

  if (
    callee.type === 'MemberExpression' &&
    !callee.computed &&
    callee.property.type === 'Identifier' &&
    stableHookNames.has(callee.property.name)
  ) {
    return {
      name: callee.property.name,
      originalName: callee.property.name,
      set name(value) {
        callee.property.name = value;
      },
    };
  }

  return null;
}

function includesBooleanType(typeAnnotation) {
  if (!typeAnnotation) {
    return false;
  }

  const typeNode =
    typeAnnotation.type === 'TSTypeAnnotation'
      ? typeAnnotation.typeAnnotation
      : typeAnnotation;

  if (typeNode.type === 'TSBooleanKeyword') {
    return true;
  }

  if (typeNode.type === 'TSUnionType') {
    return typeNode.types.some(includesBooleanType);
  }

  if (typeNode.type === 'TSFunctionType') {
    return includesBooleanType(typeNode.returnType);
  }

  if (
    typeNode.type === 'TSLiteralType' &&
    typeof typeNode.literal.value === 'boolean'
  ) {
    return true;
  }

  return false;
}

function isNullishType(typeNode) {
  return (
    typeNode.type === 'TSUndefinedKeyword' ||
    typeNode.type === 'TSNullKeyword' ||
    typeNode.type === 'TSVoidKeyword'
  );
}

function isBooleanLiteralType(typeNode) {
  return (
    typeNode.type === 'TSLiteralType' &&
    typeof typeNode.literal.value === 'boolean'
  );
}

function isPureBooleanType(typeAnnotation) {
  if (!typeAnnotation) {
    return false;
  }

  const typeNode =
    typeAnnotation.type === 'TSTypeAnnotation'
      ? typeAnnotation.typeAnnotation
      : typeAnnotation;

  if (typeNode.type === 'TSBooleanKeyword' || isBooleanLiteralType(typeNode)) {
    return true;
  }

  if (typeNode.type === 'TSUnionType') {
    const semanticTypes = typeNode.types.filter(type => !isNullishType(type));

    return (
      semanticTypes.length > 0 &&
      semanticTypes.every(
        type => type.type === 'TSBooleanKeyword' || isBooleanLiteralType(type),
      )
    );
  }

  return false;
}

function isBooleanFunctionType(typeAnnotation) {
  if (!typeAnnotation) {
    return false;
  }

  const typeNode =
    typeAnnotation.type === 'TSTypeAnnotation'
      ? typeAnnotation.typeAnnotation
      : typeAnnotation;

  return (
    typeNode.type === 'TSFunctionType' && isPureBooleanType(typeNode.returnType)
  );
}

const booleanPropNaming = {
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Require boolean props and parameters to start with is or has, and require is/has-prefixed props and parameters to be boolean-compatible',
    },
    messages: {
      invalidBooleanProp:
        'Boolean prop "{{name}}" must start with "is" or "has".',
      invalidBooleanPredicateProp:
        'Boolean predicate prop "{{name}}" must start with "getIs" or "getHas".',
      invalidBooleanParam:
        'Boolean parameter "{{name}}" must start with "is" or "has".',
      invalidPrefixedProp:
        'Prop "{{name}}" starts with "is" or "has" and must include a boolean type.',
      invalidPrefixedParam:
        'Parameter "{{name}}" starts with "is" or "has" and must include a boolean type.',
    },
    schema: [],
  },
  create(context) {
    function hasBooleanPrefix(name) {
      return /^(is|has)[A-Z]/.test(name);
    }

    function hasBooleanPredicatePrefix(name) {
      return /^get(Is|Has)[A-Z]/.test(name);
    }

    function checkFunctionParams(node) {
      for (const param of node.params) {
        const identifier =
          param.type === 'Identifier'
            ? param
            : param.type === 'AssignmentPattern' &&
                param.left.type === 'Identifier'
              ? param.left
              : null;

        if (identifier == null || identifier.typeAnnotation == null) {
          continue;
        }

        const isBoolean = isPureBooleanType(identifier.typeAnnotation);
        const isBooleanCompatible = includesBooleanType(
          identifier.typeAnnotation,
        );
        const isPrefixed = hasBooleanPrefix(identifier.name);

        if (isBoolean && !isPrefixed) {
          context.report({
            node: identifier,
            messageId: 'invalidBooleanParam',
            data: {name: identifier.name},
          });
        }

        if (isPrefixed && !isBooleanCompatible) {
          context.report({
            node: identifier,
            messageId: 'invalidPrefixedParam',
            data: {name: identifier.name},
          });
        }
      }
    }

    return {
      TSPropertySignature(node) {
        const name = getPropertyName(node);
        if (name == null || name.startsWith('aria-')) {
          return;
        }

        const isBoolean = isPureBooleanType(node.typeAnnotation);
        const isBooleanCompatible = includesBooleanType(node.typeAnnotation);
        const isBooleanFunction = isBooleanFunctionType(node.typeAnnotation);
        const isPrefixed = hasBooleanPrefix(name);
        const isPredicatePrefixed = hasBooleanPredicatePrefix(name);

        if (isBooleanFunction && !isPredicatePrefixed) {
          context.report({
            node: node.key,
            messageId: 'invalidBooleanPredicateProp',
            data: {name},
          });
          return;
        }

        if (isBoolean && !isBooleanFunction && !isPrefixed) {
          context.report({
            node: node.key,
            messageId: 'invalidBooleanProp',
            data: {name},
          });
        }

        if (isPrefixed && !isBooleanCompatible) {
          context.report({
            node: node.key,
            messageId: 'invalidPrefixedProp',
            data: {name},
          });
        }
      },
      FunctionDeclaration: checkFunctionParams,
      FunctionExpression: checkFunctionParams,
      ArrowFunctionExpression: checkFunctionParams,
    };
  },
};

const primitiveColorFamilies = [
  'silver-neutral',
  'silver-primary',
  'red',
  'green',
  'yellow',
  'blue',
  'cyan',
  'teal',
  'orange',
  'pink',
  'purple',
].join('|');

const primitiveColorTokenPattern = new RegExp(
  `(?:^|[^A-Za-z0-9_-])((?:${primitiveColorFamilies})\\.(?:50|[1-9][0-9]{2}))(?:$|[^A-Za-z0-9_-])`,
);
const primitiveColorCssVarPattern = /var\(--silver-colors-[^)]+\)/;
const rawColorPattern = /#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/;
const namedColorPattern = /^(?:white|black)$/;
const namedColorReferencePattern = /\bcolors\.(?:white|black)\b/;

function findDirectColor(value) {
  if (typeof value !== 'string') {
    return null;
  }

  const primitiveColorTokenMatch = primitiveColorTokenPattern.exec(value);
  if (primitiveColorTokenMatch != null) {
    return primitiveColorTokenMatch[1];
  }

  const primitiveColorCssVarMatch = primitiveColorCssVarPattern.exec(value);
  if (primitiveColorCssVarMatch != null) {
    return primitiveColorCssVarMatch[0];
  }

  const rawColorMatch = rawColorPattern.exec(value);
  if (rawColorMatch != null) {
    return rawColorMatch[0];
  }

  if (namedColorPattern.test(value)) {
    return value;
  }

  const namedColorReferenceMatch = namedColorReferencePattern.exec(value);
  if (namedColorReferenceMatch != null) {
    return namedColorReferenceMatch[0];
  }

  return null;
}

const noDirectColorTokens = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow primitive or raw color values in source; use semantic color tokens instead',
    },
    messages: {
      directColor:
        'Use a semantic color token instead of direct color "{{color}}".',
    },
    schema: [],
  },
  create(context) {
    function checkString(node, value) {
      const color = findDirectColor(value);
      if (color == null) {
        return;
      }

      context.report({
        node,
        messageId: 'directColor',
        data: {color},
      });
    }

    return {
      Literal(node) {
        checkString(node, node.value);
      },
      TemplateElement(node) {
        checkString(node, node.value.cooked);
      },
    };
  },
};

function isNullLiteral(node) {
  return node.type === 'Literal' && node.value === null;
}

function hasReactNodeType(context, node) {
  const services = context.sourceCode.parserServices;
  if (services?.program == null || services.esTreeNodeToTSNodeMap == null) {
    return false;
  }

  const checker = services.program.getTypeChecker();
  const tsNode = services.esTreeNodeToTSNodeMap.get(node);
  const type = checker.getTypeAtLocation(tsNode);

  return isReactNodeType(type, checker);
}

function isReactNodeType(type, checker) {
  if (type.aliasSymbol?.escapedName === 'ReactNode') {
    return true;
  }

  if (checker.typeToString(type) === 'ReactNode') {
    return true;
  }

  return false;
}

function getTypeChecker(context) {
  const services = context.sourceCode.parserServices;
  if (services?.program == null || services.esTreeNodeToTSNodeMap == null) {
    return null;
  }
  return services.program.getTypeChecker();
}

/**
 * A plain `string` slot (optionally nullable). String literal unions such as
 * `'Optional' | 'Required'` can't be empty, so they don't count.
 */
function hasStringSlotType(context, node) {
  const checker = getTypeChecker(context);
  if (checker == null) {
    return false;
  }

  const tsNode =
    context.sourceCode.parserServices.esTreeNodeToTSNodeMap.get(node);
  const type = checker.getTypeAtLocation(tsNode);
  const parts = type.isUnion() ? type.types : [type];
  const nullish = ts.TypeFlags.Null | ts.TypeFlags.Undefined;
  const stringLike =
    ts.TypeFlags.String |
    ts.TypeFlags.StringLiteral |
    ts.TypeFlags.TemplateLiteral;
  const nonNullishParts = parts.filter(part => (part.flags & nullish) === 0);

  return (
    nonNullishParts.length > 0 &&
    nonNullishParts.every(part => (part.flags & stringLike) !== 0) &&
    nonNullishParts.some(
      part =>
        (part.flags & (ts.TypeFlags.String | ts.TypeFlags.TemplateLiteral)) !==
        0,
    )
  );
}

/**
 * The branch a null comparison guards: what runs when the value is present.
 */
function getGuardedBranch(node, isPositiveCheck) {
  let test = node;
  while (
    isPositiveCheck &&
    test.parent?.type === 'LogicalExpression' &&
    test.parent.operator === '&&'
  ) {
    // `value != null && <X/>`, or `a && value != null && <X/>`, which parses
    // as `(a && value != null) && <X/>`.
    if (test.parent.left === test) {
      return test.parent.right;
    }
    test = test.parent;
  }

  const parent = test.parent;
  if (
    parent != null &&
    (parent.type === 'ConditionalExpression' ||
      parent.type === 'IfStatement') &&
    parent.test === test
  ) {
    return isPositiveCheck ? parent.consequent : parent.alternate;
  }

  return null;
}

// Props that render their value as visible or announced content. Other
// attributes (href, name, src, ...) don't render an empty element for ''.
const SLOT_ATTRIBUTE_NAMES = new Set([
  'content',
  'description',
  'heading',
  'label',
  'subheading',
  'subtitle',
  'superheading',
  'title',
  'tooltip',
]);

function isRenderedPosition(container) {
  const parent = container.parent;
  if (parent?.type === 'JSXElement' || parent?.type === 'JSXFragment') {
    return true;
  }

  return (
    parent?.type === 'JSXAttribute' &&
    parent.name.type === 'JSXIdentifier' &&
    SLOT_ATTRIBUTE_NAMES.has(parent.name.name)
  );
}

/**
 * Whether `branch` renders `text` as JSX content or as a slot prop's value.
 */
function rendersExpression(sourceCode, branch, text) {
  if (branch == null) {
    return false;
  }

  const visitorKeys = sourceCode.visitorKeys;
  const stack = [branch];
  while (stack.length > 0) {
    const current = stack.pop();
    if (
      current.type === 'JSXExpressionContainer' &&
      current.expression.type !== 'JSXEmptyExpression' &&
      sourceCode.getText(current.expression) === text &&
      isRenderedPosition(current)
    ) {
      return true;
    }

    for (const key of visitorKeys[current.type] ?? []) {
      const child = current[key];
      if (Array.isArray(child)) {
        stack.push(...child.filter(Boolean));
      } else if (child != null && typeof child.type === 'string') {
        stack.push(child);
      }
    }
  }

  return false;
}

function getImportSource() {
  // The 'internal/*' alias is the import style no-restricted-imports enforces,
  // so the fix must insert it rather than a relative path.
  return 'internal/isNonEmptyReactNode';
}

function hasIsNonEmptyReactNodeImport(program) {
  return program.body.some(
    node =>
      node.type === 'ImportDeclaration' &&
      node.specifiers.some(
        specifier =>
          specifier.type === 'ImportDefaultSpecifier' &&
          specifier.local.name === 'isNonEmptyReactNode',
      ),
  );
}

function hasIsNonEmptyReactNodeBinding(program) {
  return program.body.some(node => {
    if (
      node.type === 'FunctionDeclaration' &&
      node.id?.name === 'isNonEmptyReactNode'
    ) {
      return true;
    }

    if (node.type !== 'VariableDeclaration') {
      return false;
    }

    return node.declarations.some(
      declaration =>
        declaration.id.type === 'Identifier' &&
        declaration.id.name === 'isNonEmptyReactNode',
    );
  });
}

function getImportFix(fixer, context, program, shouldAddImport) {
  if (!shouldAddImport) {
    return [];
  }

  const sourceCode = context.sourceCode || context.getSourceCode();
  const imports = program.body.filter(
    node => node.type === 'ImportDeclaration',
  );
  const importText = `import isNonEmptyReactNode from '${getImportSource()}';\n`;

  if (imports.length === 0) {
    return [fixer.insertTextBeforeRange([0, 0], importText)];
  }

  const lastImport = imports.at(-1);
  const tokenAfter = sourceCode.getTokenAfter(lastImport, {
    includeComments: true,
  });
  if (tokenAfter == null) {
    return [fixer.insertTextAfter(lastImport, `\n${importText}`)];
  }

  return [
    fixer.replaceTextRange(
      [lastImport.range[1], tokenAfter.range[0]],
      `\n${importText}\n`,
    ),
  ];
}

const preferIsNonEmptyReactNode = {
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Require isNonEmptyReactNode for ReactNode null checks, and for null checks on string slots that guard rendering them, so boolean and empty-string values are excluded from JSX rendering branches',
    },
    fixable: 'code',
    messages: {
      preferIsNonEmptyReactNode:
        'Use isNonEmptyReactNode({{name}}) instead of comparing a rendered slot to null, so an empty string counts as absent.',
    },
    schema: [],
  },
  create(context) {
    const filename = context.filename || context.getFilename();
    if (
      /src\/internal\/isNonEmptyReactNode\.ts$/.test(
        filename.replaceAll('\\', '/'),
      )
    ) {
      return {};
    }

    let programNode = null;
    let needsImport = false;
    let canAddImport = false;

    return {
      Program(node) {
        programNode = node;
        const alreadyImported = hasIsNonEmptyReactNodeImport(node);
        canAddImport = alreadyImported || !hasIsNonEmptyReactNodeBinding(node);
        needsImport = !alreadyImported && canAddImport;
      },
      BinaryExpression(node) {
        if (!['!=', '!==', '==', '==='].includes(node.operator)) {
          return;
        }

        const comparedNode = isNullLiteral(node.left)
          ? node.right
          : isNullLiteral(node.right)
            ? node.left
            : null;

        if (comparedNode == null) {
          return;
        }

        const sourceCode = context.sourceCode || context.getSourceCode();
        const comparedText = sourceCode.getText(comparedNode);
        const isPositiveCheck =
          node.operator === '!=' || node.operator === '!==';

        // A `string` slot only needs the check where its guarded branch
        // renders it: '' would otherwise render an empty element.
        if (
          !hasReactNodeType(context, comparedNode) &&
          !(
            hasStringSlotType(context, comparedNode) &&
            rendersExpression(
              sourceCode,
              getGuardedBranch(node, isPositiveCheck),
              comparedText,
            )
          )
        ) {
          return;
        }
        const replacement = isPositiveCheck
          ? `isNonEmptyReactNode(${comparedText})`
          : `!isNonEmptyReactNode(${comparedText})`;
        const shouldAddImport = needsImport && canAddImport;

        context.report({
          node,
          messageId: 'preferIsNonEmptyReactNode',
          data: {name: comparedText},
          fix(fixer) {
            const fixes = [fixer.replaceText(node, replacement)];
            fixes.push(
              ...getImportFix(fixer, context, programNode, shouldAddImport),
            );
            needsImport = false;
            return fixes;
          },
        });
      },
    };
  },
};

/**
 * Disallow redundant boxSizing: 'border-box' declarations.
 *
 * The Panda CSS preflight resets all elements to border-box, so explicit
 * declarations are unnecessary. Non-border-box values (e.g. content-box) are
 * still allowed as intentional overrides.
 */
const noRedundantBoxSizing = {
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Disallow redundant boxSizing: border-box (already set by preflight). ' +
        'Allows non-border-box values like content-box.',
    },
    fixable: 'code',
    messages: {
      redundant:
        "Redundant boxSizing: 'border-box' — already set by the Panda CSS preflight reset.",
    },
    schema: [],
  },
  create(context) {
    return {
      Property(node) {
        // Match boxSizing: 'border-box'
        if (
          getPropertyName(node) !== 'boxSizing' ||
          node.value.type !== 'Literal' ||
          node.value.value !== 'border-box'
        ) {
          return;
        }

        context.report({
          node,
          messageId: 'redundant',
          fix(fixer) {
            const sourceCode = context.sourceCode || context.getSourceCode();
            const text = sourceCode.getText();
            const tokenAfter = sourceCode.getTokenAfter(node);

            // Determine the range to remove: the whole line including the
            // trailing comma and surrounding whitespace/newlines.
            let start = node.range[0];
            let end = node.range[1];

            // Include trailing comma
            if (tokenAfter && tokenAfter.value === ',') {
              end = tokenAfter.range[1];
            }

            // Extend backward to consume leading whitespace up to (and
            // including) the preceding newline so the entire line vanishes.
            while (
              start > 0 &&
              (text[start - 1] === ' ' || text[start - 1] === '\t')
            ) {
              start--;
            }
            if (start > 0 && text[start - 1] === '\n') {
              start--;
            }

            return fixer.removeRange([start, end]);
          },
        });
      },
    };
  },
};

/**
 * Disallow exporting Panda recipes (and their *Variants types) from barrel
 * files. Recipes are an internal implementation detail — components import them
 * directly from their "*.recipe" module. Re-exporting them from an index.ts
 * leaks them into the public API.
 *
 * Flags:
 * - Re-exporting from a "*.recipe" module: `export { x } from './X.recipe'`
 * - Exporting any name ending in `Recipe` or `Variants` (plural): the recipe
 *   function and its `RecipeVariantProps` type. Singular `*Variant` union types
 *   (e.g. `DividerVariant`) are intentionally allowed.
 */
const noRecipeExports = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow exporting Panda recipes or their *Variants types from barrel (index) files; they are an internal implementation detail.',
    },
    messages: {
      recipeModuleReexport:
        'Do not re-export from a recipe module ("{{source}}"). Recipes are internal — import them directly from the "*.recipe" file where needed.',
      recipeNamedExport:
        'Do not export "{{name}}" from a barrel. Recipes and their *Variants types are an internal implementation detail; keep them out of index.ts.',
    },
    schema: [],
  },
  create(context) {
    const recipeSourcePattern = /\.recipe(\.[cm]?[jt]s)?$/;
    const recipeNamePattern = /(Recipe|Variants)$/;

    function reportRecipeSource(node) {
      if (node.source != null && recipeSourcePattern.test(node.source.value)) {
        context.report({
          node,
          messageId: 'recipeModuleReexport',
          data: {source: node.source.value},
        });
        return true;
      }
      return false;
    }

    return {
      ExportAllDeclaration(node) {
        reportRecipeSource(node);
      },
      ExportNamedDeclaration(node) {
        // `export ... from './X.recipe'` — flag the whole statement.
        if (reportRecipeSource(node)) {
          return;
        }
        // `export { fooRecipe, type FooVariants }` (with or without `from`).
        for (const specifier of node.specifiers) {
          const name = specifier.exported?.name;
          if (name != null && recipeNamePattern.test(name)) {
            context.report({
              node: specifier,
              messageId: 'recipeNamedExport',
              data: {name},
            });
          }
        }
      },
    };
  },
};

/**
 * Disallow importing types from Panda recipe modules.
 *
 * Component implementation files may import the recipe value, e.g.
 * `import {buttonRecipe} from './Button.recipe'`, because value-only imports do
 * not appear in generated declaration files. Type imports from recipe modules
 * are different: they pull `*.recipe.d.ts` into the public declaration graph,
 * which exposes Panda's generated `styled-system/*` types to package
 * consumers.
 */
const noRecipeTypeImports = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow type imports from Panda recipe modules; public component types should live in plain *.types modules.',
    },
    messages: {
      recipeTypeImport:
        'Do not import types from recipe module "{{source}}". Move public variant types to a plain "*.types" module instead.',
    },
    schema: [],
  },
  create(context) {
    const recipeSourcePattern = /\.recipe(?:\.[cm]?[jt]sx?)?$/;

    function isRecipeSource(source) {
      return typeof source === 'string' && recipeSourcePattern.test(source);
    }

    function report(node, source) {
      context.report({
        node,
        messageId: 'recipeTypeImport',
        data: {source},
      });
    }

    return {
      ExportNamedDeclaration(node) {
        if (node.source == null || !isRecipeSource(node.source.value)) {
          return;
        }

        if (node.exportKind === 'type') {
          report(node, node.source.value);
          return;
        }

        for (const specifier of node.specifiers) {
          if (specifier.exportKind === 'type') {
            report(specifier, node.source.value);
          }
        }
      },
      ImportDeclaration(node) {
        if (!isRecipeSource(node.source.value)) {
          return;
        }

        if (node.importKind === 'type') {
          report(node, node.source.value);
          return;
        }

        for (const specifier of node.specifiers) {
          if (specifier.importKind === 'type') {
            report(specifier, node.source.value);
          }
        }
      },
    };
  },
};

/**
 * Disallow fragments whose only renderable child is a single element but that
 * also contain JSX comments.
 *
 * `@eslint-react/jsx-no-useless-fragment` (and the eslint-plugin-react rule it
 * descends from) treats a JSX comment as a real child, so a single-element
 * fragment escapes detection the moment a JSX comment is added. The fragment is
 * still useless — the comment can live as a plain JS comment instead.
 *
 * The autofix peels the opening/closing fragment tags away. When the fragment
 * sits in expression position (return value, assignment, ternary, ...) each JSX
 * comment is converted to a bare block comment by removing its braces, since a
 * JSX comment is only valid as a JSX child. When the fragment is itself a JSX
 * child the comment braces are kept so the comment stays a JSX comment in its
 * new home.
 */
const noUselessFragmentWithComment = {
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Disallow fragments that wrap a single element alongside only comments; the fragment is unnecessary.',
    },
    fixable: 'code',
    messages: {
      uselessFragment:
        'Fragment wraps a single element and only comments — remove the fragment.',
    },
    schema: [],
  },
  create(context) {
    function isCommentContainer(child) {
      return (
        child.type === 'JSXExpressionContainer' &&
        child.expression.type === 'JSXEmptyExpression'
      );
    }

    return {
      JSXFragment(node) {
        const renderableChildren = [];
        const commentContainers = [];
        let hasOtherChild = false;

        for (const child of node.children) {
          if (child.type === 'JSXText') {
            if (child.value.trim() !== '') {
              hasOtherChild = true;
            }
          } else if (isCommentContainer(child)) {
            commentContainers.push(child);
          } else if (
            child.type === 'JSXElement' ||
            child.type === 'JSXFragment'
          ) {
            renderableChildren.push(child);
          } else {
            // Expression containers with a value, spreads, etc. The fragment may
            // be load-bearing (e.g. a keyed list) — leave it alone.
            hasOtherChild = true;
          }
        }

        if (
          hasOtherChild ||
          renderableChildren.length !== 1 ||
          commentContainers.length === 0
        ) {
          return;
        }

        const isJsxChild =
          node.parent != null &&
          (node.parent.type === 'JSXElement' ||
            node.parent.type === 'JSXFragment');

        context.report({
          node,
          messageId: 'uselessFragment',
          fix(fixer) {
            const sourceCode = context.sourceCode || context.getSourceCode();
            const innerStart = node.openingFragment.range[1];
            let text = sourceCode
              .getText()
              .slice(innerStart, node.closingFragment.range[0]);

            // In expression position a JSX comment is invalid, so unwrap each
            // comment container by removing its surrounding braces, turning the
            // JSX comment into a plain block comment. Remove from right to left
            // so earlier offsets stay valid.
            if (!isJsxChild) {
              const bracePositions = [];
              for (const container of commentContainers) {
                bracePositions.push(container.range[1] - 1 - innerStart);
                bracePositions.push(container.range[0] - innerStart);
              }
              bracePositions.sort((a, b) => b - a);
              for (const position of bracePositions) {
                text = text.slice(0, position) + text.slice(position + 1);
              }
            }

            return fixer.replaceText(node, text.trim());
          },
        });
      },
    };
  },
};

/**
 * Disallow JSX props explicitly set to the bare identifier `undefined`, e.g.
 * `bar={undefined}`.
 *
 * In React, passing `undefined` is equivalent to omitting the prop: it does not
 * distinguish "present but undefined" from "absent" when rendering, and default
 * parameter values treat both the same. So a literal `bar={undefined}` is just
 * noise — omit it.
 *
 * Two intentional patterns are left alone:
 * - An expression result, e.g. `bar={cond ? value : undefined}`, where a branch
 *   genuinely needs to evaluate to undefined and omitting is not an option.
 * - An override after a spread, e.g. `<Foo {...props} bar={undefined} />`, which
 *   force-clears a value that the spread might otherwise supply.
 *
 * The autofix removes the attribute (and its leading whitespace).
 */
const noUselessUndefinedProp = {
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Disallow JSX props set to a bare `undefined`; omit the prop instead (unless it follows a spread).',
    },
    fixable: 'code',
    messages: {
      uselessUndefinedProp:
        'Prop "{{name}}" is set to `undefined`, which is the same as omitting it. Remove it.',
    },
    schema: [],
  },
  create(context) {
    return {
      JSXAttribute(node) {
        if (
          node.value == null ||
          node.value.type !== 'JSXExpressionContainer' ||
          node.value.expression.type !== 'Identifier' ||
          node.value.expression.name !== 'undefined'
        ) {
          return;
        }

        // Allow overriding a spread: `<Foo {...props} bar={undefined} />`.
        const attributes = node.parent.attributes;
        const index = attributes.indexOf(node);
        const hasSpreadBefore = attributes
          .slice(0, index)
          .some(attribute => attribute.type === 'JSXSpreadAttribute');
        if (hasSpreadBefore) {
          return;
        }

        const name =
          node.name.type === 'JSXIdentifier' ? node.name.name : 'prop';

        context.report({
          node,
          messageId: 'uselessUndefinedProp',
          data: {name},
          fix(fixer) {
            const sourceCode = context.sourceCode || context.getSourceCode();
            const tokenBefore = sourceCode.getTokenBefore(node);
            return fixer.removeRange([tokenBefore.range[1], node.range[1]]);
          },
        });
      },
    };
  },
};

/**
 * Disallow calling a zero-argument Panda recipe inside a function body when it
 * could be hoisted to module scope.
 *
 * A recipe called with no arguments (e.g. `blockquoteRecipe()`) returns a
 * constant class-name map that never varies. Calling it inside a component
 * render (or any hook/callback) recomputes that constant on every invocation.
 * The repo convention hoists these to module scope so the map is built once.
 *
 * Recipe identifiers are detected by their import: any binding imported from a
 * "*.recipe" module. Calls WITH arguments are left alone — they depend on
 * props/variants and must stay in render. Calls already at module scope are
 * fine.
 *
 * The autofix only handles the simple `const x = fooRecipe();` declaration
 * form: it moves that declaration to module scope, directly after the import
 * block, and removes the in-body line. Inline calls (e.g. inside a `cx(...)`
 * argument or `fooRecipe().slot`) are reported without a fix.
 */
const preferHoistedRecipes = {
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Disallow calling a zero-argument Panda recipe inside a function; hoist it to module scope so the class map is computed once.',
    },
    fixable: 'code',
    messages: {
      hoistRecipeCall:
        'Recipe "{{name}}" is called with no arguments inside a function, recomputing a constant on every call. Hoist it to module scope.',
    },
    schema: [],
  },
  create(context) {
    const recipeSourcePattern = /\.recipe(?:\.[cm]?[jt]sx?)?$/;
    const recipeNames = new Set();
    let programNode = null;
    let lastImport = null;

    function getEnclosingFunction(node) {
      let current = node.parent;
      while (current != null) {
        if (
          current.type === 'FunctionDeclaration' ||
          current.type === 'FunctionExpression' ||
          current.type === 'ArrowFunctionExpression'
        ) {
          return current;
        }
        current = current.parent;
      }
      return null;
    }

    // A hoist is only safe when the declared name is bound exactly once in the
    // whole file. Any other binding of the same name — a module-scope const, an
    // import, or a shadowing declaration in an enclosing function — would make
    // the moved reference resolve to a different variable once its in-place
    // declaration is removed.
    function isNameBoundOnce(name) {
      const sourceCode = context.sourceCode || context.getSourceCode();
      let count = 0;
      const stack = [sourceCode.getScope(programNode)];

      while (stack.length > 0) {
        const scope = stack.pop();
        for (const variable of scope.variables) {
          if (variable.name === name) {
            count += variable.defs.length;
            if (count > 1) {
              return false;
            }
          }
        }
        stack.push(...scope.childScopes);
      }

      return count === 1;
    }

    return {
      Program(node) {
        programNode = node;
      },
      ImportDeclaration(node) {
        lastImport = node;

        if (
          typeof node.source.value !== 'string' ||
          !recipeSourcePattern.test(node.source.value)
        ) {
          return;
        }

        for (const specifier of node.specifiers) {
          if (
            specifier.type === 'ImportSpecifier' ||
            specifier.type === 'ImportDefaultSpecifier'
          ) {
            recipeNames.add(specifier.local.name);
          }
        }
      },
      CallExpression(node) {
        if (
          node.arguments.length !== 0 ||
          node.callee.type !== 'Identifier' ||
          !recipeNames.has(node.callee.name)
        ) {
          return;
        }

        if (getEnclosingFunction(node) == null) {
          return;
        }

        const name = node.callee.name;
        const declarator = node.parent;
        const declaration =
          declarator.type === 'VariableDeclarator' ? declarator.parent : null;
        const isSimpleDeclaration =
          declarator.type === 'VariableDeclarator' &&
          declarator.init === node &&
          declarator.id.type === 'Identifier' &&
          declaration != null &&
          declaration.type === 'VariableDeclaration' &&
          declaration.kind === 'const' &&
          declaration.declarations.length === 1 &&
          lastImport != null &&
          isNameBoundOnce(declarator.id.name);

        context.report({
          node,
          messageId: 'hoistRecipeCall',
          data: {name},
          fix: isSimpleDeclaration
            ? fixer => {
                const sourceCode =
                  context.sourceCode || context.getSourceCode();
                const text = sourceCode.getText();
                const declarationText = sourceCode.getText(declaration);

                // Remove the in-body declaration, its indentation, and a single
                // trailing blank line so no gap is left after the opening brace.
                let start = declaration.range[0];
                while (
                  start > 0 &&
                  (text[start - 1] === ' ' || text[start - 1] === '\t')
                ) {
                  start--;
                }

                let end = declaration.range[1];
                if (text[end] === '\r') {
                  end++;
                }
                if (text[end] === '\n') {
                  end++;
                }

                let probe = end;
                while (text[probe] === ' ' || text[probe] === '\t') {
                  probe++;
                }
                if (text[probe] === '\r') {
                  probe++;
                }
                if (text[probe] === '\n') {
                  end = probe + 1;
                }

                return [
                  fixer.insertTextAfter(lastImport, `\n\n${declarationText}`),
                  fixer.removeRange([start, end]),
                ];
              }
            : null,
        });
      },
    };
  },
};

const plugin = {
  meta: {
    name: 'eslint-plugin-silver-ui',
    version: '0.1.0',
  },
  rules: {
    'boolean-prop-naming': booleanPropNaming,
    'exhaustive-deps': exhaustiveDeps,
    'no-direct-color-tokens': noDirectColorTokens,
    'no-raw-merge-refs': noRawMergeRefs,
    'no-recipe-exports': noRecipeExports,
    'no-recipe-type-imports': noRecipeTypeImports,
    'no-redundant-box-sizing': noRedundantBoxSizing,
    'no-useless-fragment-with-comment': noUselessFragmentWithComment,
    'no-useless-undefined-prop': noUselessUndefinedProp,
    'prefer-hoisted-recipes': preferHoistedRecipes,
    'prefer-is-non-empty-react-node': preferIsNonEmptyReactNode,
    'require-component-props': requireComponentProps,
  },
};

export default plugin;
