// Custom properties that tinted surfaces (Alert, Toast) set to retint the Text
// and Button inside them. Text.recipe.ts and Button.recipe.ts read each one as
// `var(--name, <theme default>)`, so resetting it to `initial` restores the
// theme default. inheritanceResetStyles.test.ts fails when either recipe reads one
// that is missing here.
export const surfaceThemeProperties = [
  '--silver-text-color',
  '--silver-text-color-muted',
  '--silver-button-primary-bg',
  '--silver-button-primary-fg',
  '--silver-button-primary-border',
  '--silver-button-primary-bg-hover',
  '--silver-button-primary-bg-active',
  '--silver-button-outline-fg',
  '--silver-button-outline-border',
  '--silver-button-outline-bg-hover',
  '--silver-button-outline-bg-active',
  '--silver-button-secondary-bg',
  '--silver-button-secondary-fg',
  '--silver-button-secondary-bg-hover',
  '--silver-button-secondary-bg-active',
  '--silver-button-focus-color',
] as const;

type SurfaceThemeProperty = (typeof surfaceThemeProperties)[number];

// Reset default properties to prevent inheritance leak.
//
// Surfaces shown in the top layer (native dialogs, popover layers) remain DOM
// descendants of the subtree that renders them, so inherited text properties
// still cascade in from the trigger's ancestors — e.g. a Dialog launched from
// a centered EmptyState action slot would otherwise center its text, a
// HoverCard in an italic table row would render italic, and a Popover opened
// from an Alert would take the Alert's tinted text and button colors.
//
// Panda extracts these styles only through panda.config.ts, which defines the
// `inheritanceReset` and `layerReset` recipes from them: a component recipe
// that spread this object would get class names with no CSS rules behind them,
// so eslint.config.js blocks importing this module elsewhere in src.
export const inheritanceResetStyles = {
  fontStyle: 'normal',
  fontWeight: 'normal',
  textAlign: 'start',
  textTransform: 'none',
  whiteSpace: 'normal',
  color: 'fg',
  ...(Object.fromEntries(
    surfaceThemeProperties.map(property => [property, 'initial']),
  ) as Record<SurfaceThemeProperty, 'initial'>),
} as const;
