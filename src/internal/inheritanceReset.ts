// Reset default properties to prevent inheritance leak.
//
// Surfaces shown in the top layer (native dialogs, popover layers) remain DOM
// descendants of the subtree that renders them, so inherited text properties
// still cascade in from the trigger's ancestors — e.g. a Dialog launched from
// a centered EmptyState action slot would otherwise center its text, and a
// HoverCard in an italic table row would render italic.
export const inheritanceReset = {
  fontStyle: 'normal',
  fontWeight: 'normal',
  textAlign: 'start',
  textTransform: 'none',
  whiteSpace: 'normal',
  color: 'fg',

  '--silver-text-color': 'initial',
  '--silver-text-color-muted': 'initial',
  '--silver-button-primary-bg': 'initial',
  '--silver-button-primary-fg': 'initial',
  '--silver-button-primary-bg-hover': 'initial',
  '--silver-button-primary-bg-active': 'initial',
  '--silver-button-secondary-bg': 'initial',
  '--silver-button-secondary-fg': 'initial',
  '--silver-button-secondary-bg-hover': 'initial',
  '--silver-button-secondary-bg-active': 'initial',
  '--silver-button-focus-color': 'initial',
} as const;
