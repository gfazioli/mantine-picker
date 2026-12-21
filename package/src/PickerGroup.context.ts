import { createContext, useContext } from 'react';
import type { PickerBaseProps } from './Picker';

/** The value of a `Picker.Group`: each named Picker's value, keyed by its `name`. */
export type PickerGroupValue = Record<string, any>;

/** Props a `Picker.Group` passes to every Picker inside it; a Picker's own prop wins. */
export const PICKER_GROUP_SHARED_PROPS = [
  'itemHeight',
  'itemWidth',
  'visibleItems',
  'orientation',
  'loop',
  'animate',
  'animationDuration',
  'easingFunction',
  'enable3D',
  'perspective',
  'maxRotation',
  'cylinderRadius',
  'rotateY',
  'withHighlight',
  'withDividers',
  'withMask',
  'maskHeight',
  'maskIntensity',
  'minItemOpacity',
  'minItemScale',
  'maxBlurAmount',
  'momentum',
  'decelerationRate',
  'wheelSensitivity',
  'preventPageScroll',
  'hapticFeedback',
  'disabled',
  'readOnly',
  'size',
] as const satisfies readonly (keyof PickerBaseProps)[];

export type PickerGroupSharedProps = Pick<
  PickerBaseProps,
  (typeof PICKER_GROUP_SHARED_PROPS)[number]
>;

export interface PickerGroupContextValue {
  /** The group's current value (controlled or uncontrolled). */
  value: PickerGroupValue;
  /** Shared props, without the ones left undefined. */
  sharedProps: Partial<PickerGroupSharedProps>;
  /** A named Picker's selection changed. */
  onPickerChange: (name: string, value: unknown) => void;
  /**
   * A named Picker reports the item it shows, so the group's onChange carries every column;
   * `own` when the column has its own `value`, which then wins over the group's.
   */
  registerPicker: (name: string, value: unknown, own: boolean) => void;
  unregisterPicker: (name: string) => void;
  /**
   * A named Picker is one of the group's columns from its first render until it unmounts: only
   * the columns' keys reach the group's onChange. `owner` is the Picker instance, so an instance
   * that unmounts leaves a name that a new instance has taken in the meantime.
   */
  joinGroup: (name: string, owner: object) => void;
  leaveGroup: (name: string, owner: object) => void;
}

export const PickerGroupContext = createContext<PickerGroupContextValue | null>(null);

/** The enclosing `Picker.Group`, or `null` for a Picker on its own. */
export const usePickerGroupContext = () => useContext(PickerGroupContext);
