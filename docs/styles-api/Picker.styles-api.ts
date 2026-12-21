import type { PickerFactory, PickerGroupFactory } from '@gfazioli/mantine-picker';
import type { StylesApiData } from '../components/styles-api.types';

export const PickerStylesApi: StylesApiData<PickerFactory> = {
  selectors: {
    root: 'Root element',
    wrapper:
      'Element that holds the highlight, mask, dividers and container, and the sections of a vertical picker (a horizontal one has them beside it)',
    container: 'Scrollable listbox that holds the items',
    item: 'Item element',
    mask: 'Gradient fade over the edges',
    highlight: 'Background behind the selected item',
    dividers: 'Lines around the selected item',
    section: 'Left and right section',
  },

  vars: {
    root: {
      '--picker-height': 'Height of the picker: item height × visible items, computed in CSS',
      '--picker-item-height': 'Height of each item, set per breakpoint by `itemHeight`',
      '--picker-visible-items': 'Number of visible items, set per breakpoint by `visibleItems`',
      '--picker-item-width':
        'Width of each item when horizontal, set per breakpoint by `itemWidth`',
      '--picker-width': 'Width of a horizontal picker: item width × visible items, computed in CSS',
      '--picker-animation-duration': 'Animation speed duration',
      '--picker-animation-easing': 'Animation easing',
      '--picker-perspective': 'Perspective for 3D effect',
      '--picker-rotate-y': 'Rotation on Y axis',
      '--picker-mask-height': 'Height of the mask',
      '--picker-mask-intensity': 'Intensity of the mask',
    },

    // container: null,
  },

  modifiers: [
    { modifier: 'data-disabled', selector: 'root', condition: '`disabled` prop is `true`' },
    { modifier: 'data-readonly', selector: 'root', condition: '`readOnly` prop is `true`' },
    { modifier: 'data-3d', selector: 'root', condition: '`enable3D` prop is `true`' },
    { modifier: 'data-focused', selector: 'root', condition: 'Picker has focus' },
    {
      modifier: 'data-focus-ring',
      selector: 'root',
      condition: '`theme.focusRing`: `auto`, `always` or `never`',
    },
    {
      modifier: 'data-orientation',
      selector: 'root',
      condition: 'Value of the `orientation` prop: `vertical` or `horizontal`',
    },
    { modifier: 'data-selected', selector: 'item', condition: 'Item is the selected one' },
    {
      modifier: 'data-dragging',
      selector: ['container', 'item'],
      condition: 'The user is dragging the wheel',
    },
    { modifier: 'data-wheeling', selector: 'item', condition: 'The mouse wheel is scrolling' },
    { modifier: 'data-momentum', selector: 'item', condition: 'Momentum scrolling after a drag' },
    { modifier: 'data-position', selector: 'section', condition: '`left` or `right`' },
  ],
};

export const PickerGroupStylesApi: StylesApiData<PickerGroupFactory> = {
  selectors: {
    root: 'Root element, a flex row (a column when the shared orientation is horizontal)',
    separator: 'Content rendered between two columns by the `separator` prop',
  },

  vars: {
    root: {
      '--picker-group-gap': 'Space between the columns, set by `gap`',
    },
  },

  modifiers: [
    {
      modifier: 'data-orientation',
      selector: 'root',
      condition: 'The shared `orientation`: `vertical` or `horizontal`',
    },
  ],
};
