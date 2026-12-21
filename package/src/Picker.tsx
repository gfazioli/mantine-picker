import {
  Box,
  createVarsResolver,
  filterProps,
  MantineGradient,
  MantineSize,
  polymorphicFactory,
  Text,
  useProps,
  useRandomClassName,
  useMantineTheme,
  useStyles,
  type BoxProps,
  type PolymorphicFactory,
  type StyleProp,
  type StylesApiProps,
  type TextProps,
} from '@mantine/core';
import { useIsomorphicEffect, useMergedRef, useUncontrolled } from '@mantine/hooks';
import React, { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { PickerGroup } from './PickerGroup';
import { usePickerGroupContext } from './PickerGroup.context';
import { PickerMediaVariables } from './PickerMediaVariables';
import { useResolvedSize } from './use-resolved-size';
import classes from './Picker.module.css';

// Index arithmetic shared by the wheel: wrap into [0, length) in loop mode, clamp to it otherwise.
const wrapIndex = (index: number, length: number) => ((index % length) + length) % length;
const clampIndex = (index: number, length: number) => Math.max(0, Math.min(length - 1, index));
const resolveIndex = (index: number, length: number, wraps: boolean) =>
  wraps ? wrapIndex(index, length) : clampIndex(index, length);

// Cancel the frame a loop has requested, if any: true when there was one.
const cancelFrame = (ref: React.MutableRefObject<number | null>) => {
  if (ref.current === null) {
    return false;
  }
  cancelAnimationFrame(ref.current);
  ref.current = null;
  return true;
};

// Momentum runs on time: its velocity is in items per 60 Hz frame, as the drag measures it.
const FRAME_MS = 1000 / 60;
// A pointer with no move for this long before the release has stopped: it leaves no momentum
// (Android's VelocityTracker assumes the same 40 ms).
const STOPPED_POINTER_MS = 40;

// A press that travels less than this is a tap: it selects the item under the pointer.
const TAP_SLOP_PX = 6;
// A touch tap is followed by the mouse events the browser makes of it: a mouse press this soon
// after a touch is one of them, and the touch has already been handled.
const TOUCH_MOUSE_MS = 1000;
// With enable3D, each item sits this much further back per item away from the centre.
const ITEM_DEPTH_PX = 20;

// The pointer coordinate on the scroll axis.
const axisPoint = (point: { clientX: number; clientY: number }, horizontal: boolean) =>
  horizontal ? point.clientX : point.clientY;

// Growth of the prepend shift since the previous call, for the loops that carry their own
// position across frames (momentum, animateToPosition).
function createShiftReader(shiftRef: React.RefObject<number>) {
  let seen = shiftRef.current;
  return () => {
    const shift = shiftRef.current - seen;
    seen = shiftRef.current;
    return shift;
  };
}

export type PickerStylesNames =
  | 'root'
  | 'wrapper'
  | 'container'
  | 'item'
  | 'mask'
  | 'highlight'
  | 'dividers'
  | 'section';

export type PickerCssVariables = {
  root:
    | '--picker-height'
    | '--picker-item-height'
    | '--picker-visible-items'
    | '--picker-item-width'
    | '--picker-width'
    | '--picker-animation-duration'
    | '--picker-animation-easing'
    | '--picker-perspective'
    | '--picker-rotate-y'
    | '--picker-mask-height'
    | '--picker-mask-intensity';
};

type TextTruncate = 'end' | 'start' | boolean;

export interface PickerBaseProps<T = string | number> {
  /**
   * Array of items to display in the picker
   */
  data: T[];

  /**
   * Currently selected value (controlled mode)
   */
  value?: T;

  /**
   * Initial selected value for uncontrolled mode. Ignored when `value` is provided.
   */
  defaultValue?: T;

  /**
   * Key of this Picker's value inside a `Picker.Group`: the group's `value`, `defaultValue`
   * and `onChange` object hold it under this name
   */
  name?: string;

  /**
   * Callback function called when value changes (called in both controlled and uncontrolled mode)
   */
  onChange?: (value: T) => void;

  /**
   * Called when the wheel, or the item it is turning to, comes within `loadMoreThreshold` items of
   * an edge, so the app can append (`'end'`) or prepend (`'start'`) items to `data`. It fires
   * once per edge for each length of `data`, and only with `loop={false}`. The item on screen
   * stays put when items are prepended.
   */
  onLoadMore?: (direction: 'start' | 'end') => void;

  /**
   * How many items from an edge `onLoadMore` is called
   * @default 3
   */
  loadMoreThreshold?: number;

  /**
   * Called when any scroll interaction begins: drag, mouse wheel, keyboard nav, or programmatic animation.
   */
  onScrollStart?: () => void;

  /**
   * Called when all scroll interactions have settled: momentum ends, animation completes, or the wheel debounce expires.
   * By then `onChange` has reported the item the wheel settled on, so a popover can close here.
   */
  onScrollEnd?: () => void;

  /**
   * Trigger a short `navigator.vibrate()` pulse on supported devices whenever the selected item changes,
   * giving the picker a native iOS/Android feel. Pass `true` for the default 15ms duration, or a number to
   * set a custom duration in milliseconds. No-op on desktop or unsupported browsers.
   * @default false
   */
  hapticFeedback?: boolean | number;

  /**
   * Whether to animate the scroll to the selected value on mount
   * @default true
   */
  animate?: boolean;

  /**
   * Animation duration in milliseconds
   * @default 300
   */
  animationDuration?: number;

  /**
   * Easing function for animations
   * @default "linear"
   */
  easingFunction?: string;

  /**
   * Whether to loop through the items when reaching the end
   * @default true
   */
  loop?: boolean;

  /**
   * Height of each item in pixels, or an object of values per breakpoint,
   * e.g. `{ base: 32, md: 40 }`, resolved in CSS
   * @default 40
   */
  itemHeight?: StyleProp<number>;

  /**
   * Direction the wheel scrolls in: `vertical` (a column) or `horizontal` (a row, dragged
   * sideways, ArrowLeft and ArrowRight, the 3D cylinder turning around the vertical axis)
   * @default "vertical"
   */
  orientation?: 'vertical' | 'horizontal';

  /**
   * Width of each item in pixels when `orientation="horizontal"`, or an object of values per
   * breakpoint, resolved in CSS; `itemHeight` stays the height of the row
   * @default 60
   */
  itemWidth?: StyleProp<number>;

  /**
   * Number of visible items, or an object of values per breakpoint,
   * e.g. `{ base: 3, md: 5 }`, resolved in CSS
   * @default 3
   */
  visibleItems?: StyleProp<number>;

  /**
   * Custom render function for items
   */
  renderItem?: (item: T) => React.ReactNode;

  /**
   * Whether to prevent page scrolling when the mouse is over the picker. A picker with fewer
   * than two items, which has nothing to turn, leaves the page free.
   * @default true
   */
  preventPageScroll?: boolean;

  /**
   * Whether the picker is disabled
   * @default false
   */
  disabled?: boolean;

  /**
   * Whether the picker is read-only (disables interaction but maintains visual appearance)
   * @default false
   */
  readOnly?: boolean;

  /**
   * Minimum opacity for non-selected items
   * @default 0.3
   */
  minItemOpacity?: number;

  /**
   * Minimum scale for non-selected items
   * @default 0.85
   */
  minItemScale?: number;

  /**
   * Maximum blur amount for non-selected items (in pixels)
   * @default 0
   */
  maxBlurAmount?: number;

  /**
   * ID for the component, necessary for accessibility
   */
  id?: string;

  /**
   * Label for the component, necessary for accessibility
   */
  label?: string;

  /**
   * Additional description for the component, useful for accessibility
   */
  description?: string;

  /**
   * Keyboard navigation hint
   */
  keyboardHint?: string;

  /**
   * If true, the component can receive focus
   * @default true
   */
  focusable?: boolean;

  /**
   * Mouse wheel sensitivity (higher = more sensitive)
   * @default 1
   */
  wheelSensitivity?: number;

  /**
   * Whether to include the highlight for the selected item
   * @default true
   */
  withHighlight?: boolean;

  /**
   * Whether to include dividers above and below the selected item
   * @default true
   */
  withDividers?: boolean;

  /**
   * Whether to include the gradient mask at the top and bottom
   * @default false
   */
  withMask?: boolean;

  /** Controls `font-size` and `line-height`, `'md'` by default */
  size?: MantineSize | (string & {});

  /** Number of lines after which Text will be truncated */
  lineClamp?: number;

  /** Side on which Text must be truncated, if `true`, text is truncated from the start */
  truncate?: TextTruncate;

  /** Sets `line-height` to 1 for centering, `false` by default */
  inline?: boolean;

  /** Determines whether font properties should be inherited from the parent, `false` by default */
  inherit?: boolean;

  /** Gradient configuration, ignored when `variant` is not `gradient`, `theme.defaultGradient` by default */
  gradient?: MantineGradient;

  /**
   * Enable 3D effect similar to iOS
   * @default true
   */
  enable3D?: boolean;

  /**
   * Perspective value for 3D effect (in pixels)
   * @default 300
   */
  perspective?: number;

  /**
   * Maximum rotation angle for items (in degrees)
   * @default 60
   */
  maxRotation?: number;

  /**
   * Cylinder radius factor (affects the curvature of the 3D effect)
   * @default 4
   */
  cylinderRadius?: number;

  /**
   * Momentum factor for inertia effect after drag
   * @default 0.95
   */
  momentum?: number;

  /**
   * Deceleration rate for momentum scrolling: the share of its speed the glide keeps every 60th of
   * a second, at any refresh rate
   * @default 0.95
   */
  decelerationRate?: number;

  /**
   * Height of the mask gradient at top and bottom (in percentage)
   * @default 55
   */
  maskHeight?: number;

  /**
   * Intensity of the mask gradient (in percentage)
   * @default 10
   */
  maskIntensity?: number;

  /**
   * Content to display on the left side of the picker
   */
  leftSection?: React.ReactNode;

  /**
   * Content to display on the right side of the picker
   */
  rightSection?: React.ReactNode;

  /**
   * Width of the left section in pixels
   * @default "auto"
   */
  leftSectionWidth?: number | string;

  /**
   * Width of the right section in pixels
   * @default "auto"
   */
  rightSectionWidth?: number | string;

  /**
   * Rotation angle for the items around the Y-axis (in degrees)
   * @default 0
   */
  rotateY?: number;
}

export interface PickerProps<T = string | number>
  extends BoxProps, PickerBaseProps<T>, StylesApiProps<PickerFactory> {}

export type PickerFactory = PolymorphicFactory<{
  props: PickerProps;
  defaultComponent: 'div';
  defaultRef: HTMLDivElement;
  stylesNames: PickerStylesNames;
  vars: PickerCssVariables;
  staticComponents: {
    Group: typeof PickerGroup;
  };
}>;

const defaultProps: Partial<PickerProps> = {
  animate: true,
  animationDuration: 300,
  loop: true,
  itemHeight: 40,
  itemWidth: 60,
  orientation: 'vertical',
  visibleItems: 3,
  preventPageScroll: true,
  disabled: false,
  readOnly: false,
  minItemOpacity: 0.3,
  minItemScale: 0.85,
  maxBlurAmount: 0,
  easingFunction: 'linear',
  focusable: true,
  wheelSensitivity: 1,
  withHighlight: true,
  withDividers: true,
  withMask: false,
  enable3D: true,
  perspective: 300,
  maxRotation: 60,
  cylinderRadius: 4,
  momentum: 0.95,
  decelerationRate: 0.95,
  maskHeight: 55,
  maskIntensity: 10,
  leftSectionWidth: 'auto',
  rightSectionWidth: 'auto',
  rotateY: 0,
  loadMoreThreshold: 3,
};

// We are modifying the varsResolver to ensure it correctly sets the CSS variables.
const varsResolver = createVarsResolver<PickerFactory>(
  (
    _,
    { animationDuration, easingFunction, perspective, maskHeight, maskIntensity, rotateY, enable3D }
  ) => {
    // --picker-item-height and --picker-visible-items come from PickerMediaVariables (they can be
    // responsive, and an inline style would beat its media queries); --picker-height is their
    // product, computed in Picker.module.css.
    return {
      root: {
        '--picker-height': undefined,
        '--picker-item-height': undefined,
        '--picker-visible-items': undefined,
        '--picker-item-width': undefined,
        '--picker-width': undefined,
        '--picker-animation-duration': `${animationDuration || 300}ms`,
        '--picker-animation-easing': easingFunction || 'ease-out',
        '--picker-perspective': `${perspective || 300}px`,
        '--picker-mask-height': `${maskHeight || 45}%`,
        '--picker-mask-intensity': `${maskIntensity || 60}%`,
        '--picker-rotate-y': enable3D ? `${rotateY || 0}deg` : '0deg',
      },
    };
  }
);

/**
 * Picker Component
 *
 * A component that replicates the iOS picker with smooth scrolling, 3D rotation effect, and animations.
 */
export const Picker = polymorphicFactory<PickerFactory>((_props) => {
  const { ref, ...restProps } = _props as typeof _props & { ref?: React.Ref<HTMLDivElement> };
  // Inside a Picker.Group the group's shared props come first and this Picker's own props win;
  // undefined ones are dropped so they do not hide the group's.
  const group = usePickerGroupContext();
  const props = useProps(
    'Picker',
    defaultProps,
    group ? ({ ...group.sharedProps, ...filterProps(restProps) } as typeof restProps) : restProps
  );

  const {
    data,
    value,
    defaultValue,
    name,
    onChange,
    onLoadMore,
    loadMoreThreshold,
    onScrollStart,
    onScrollEnd,
    hapticFeedback,
    animate,
    animationDuration,
    easingFunction,
    loop,
    itemHeight,
    itemWidth,
    orientation,
    visibleItems,
    renderItem,
    preventPageScroll,
    disabled,
    readOnly,
    minItemOpacity,
    minItemScale,
    maxBlurAmount,
    id,
    label,
    description,
    keyboardHint,
    focusable,
    wheelSensitivity,
    withHighlight,
    withDividers,
    withMask,
    enable3D,
    perspective,
    maxRotation,
    cylinderRadius,
    momentum,
    decelerationRate,
    maskHeight,
    maskIntensity,
    leftSection,
    rightSection,
    leftSectionWidth,
    rightSectionWidth,
    rotateY,

    size,
    lineClamp,
    truncate,
    inline,
    inherit,
    gradient,
    fw,
    fs,
    td,
    c,
    tt,
    ta,
    variant,

    classNames,
    style,
    styles,
    unstyled,
    vars,
    className,

    ...others
  } = props;

  const textProps: TextProps = {
    size,
    lineClamp,
    truncate,
    inline,
    inherit,
    gradient,
    fw,
    fs,
    td,
    c,
    tt,
    ta,
    variant,
  };

  const theme = useMantineTheme();

  const getStyles = useStyles<PickerFactory>({
    name: 'Picker',
    props,
    classes,
    className,
    style,
    classNames,
    styles,
    unstyled,
    vars,
    varsResolver,
  });

  // Bridge controlled and uncontrolled modes. handleChange always notifies the
  // consumer-supplied onChange and updates internal state when uncontrolled.
  // useUncontrolled is called with a loose type because the polymorphicFactory
  // erases the generic from the function body.
  //
  // A named Picker inside a Picker.Group takes its value from the group's, unless it has its own
  // `value`, and reports each change to the group as well as to its own onChange.
  const groupName = group && name !== undefined ? name : undefined;
  const groupValue = groupName !== undefined ? group?.value[groupName] : undefined;
  const [_value, handleChange, controlled] = useUncontrolled<any>({
    value: value !== undefined ? value : groupValue,
    defaultValue,
    finalValue: undefined,
    onChange: (next: any) => {
      onChange?.(next);
      if (groupName !== undefined) {
        group?.onPickerChange(groupName, next);
      }
    },
  });

  // Find the index of the selected value, falling back to 0 when the value isn't in
  // `data` (e.g. an out-of-band defaultValue or a typo) so the wheel always lands on a
  // real item and the data-selected attribute can be set.
  const rawSelectedIndex = _value !== undefined ? data.indexOf(_value) : 0;
  const selectedIndex = rawSelectedIndex >= 0 ? rawSelectedIndex : 0;
  // The wheel wraps only with loop and more than one item: a single item has no ring to turn, and
  // every gesture, key and snap clamps to it as without loop.
  const wraps = !!loop && data.length > 1;
  // Fewer than two items have nothing to turn: a picker still loading its data, or left with one
  // item, takes no press as a drag and leaves every swipe and mouse wheel to the page.
  const turnable = !disabled && !readOnly && data.length > 1;
  // In the tab order, and focused by a press; otherwise no press moves the focus.
  const takesFocus = focusable && !disabled && !readOnly;
  const prevValueRef = useRef<typeof _value>(_value);
  // The value as of the latest render, for the loops and timers that snap after it changed.
  const valueRef = useRef<typeof _value>(_value);
  valueRef.current = _value;

  // Reference to the container element
  const containerRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const mergedRootRef = useMergedRef(ref as React.Ref<HTMLDivElement>, rootRef);

  // The sizes as numbers for the JS that needs them; a responsive prop is read back from CSS.
  const responsiveClassName = useRandomClassName();
  const horizontal = orientation === 'horizontal';
  // Pixels per item along the scroll axis, for drag and wheel distances.
  const itemSizePx = useResolvedSize(
    rootRef,
    horizontal ? itemWidth : itemHeight,
    horizontal ? '--picker-item-width' : '--picker-item-height',
    horizontal ? 60 : 40
  );
  const visibleCount = useResolvedSize(rootRef, visibleItems, '--picker-visible-items', 3);

  // State for tracking drag
  const [isDragging, setIsDragging] = useState(false);
  // Last pointer coordinate on the scroll axis (clientY, or clientX when horizontal).
  const lastPointRef = useRef(0);
  const velocityRef = useRef(0);

  // State for tracking momentum
  const [isMomentumScrolling, setIsMomentumScrolling] = useState(false);
  const lastMoveTime = useRef<number>(0);
  const lastMovePosition = useRef<number>(0);
  const momentumAnimationRef = useRef<number | null>(null);
  // The frame that reports where a glide ended. Input in that frame does not cancel it, so the
  // glide's item is reported however the wheel goes on; a controlled value set in that frame, a
  // loop turned off or an unmount does. Until it has run the scroll has not ended, so
  // onScrollEnd comes after onChange: a parent that unmounts the picker there has the item.
  const glideReportRef = useRef<number | null>(null);
  const [isGlideReporting, setIsGlideReporting] = useState(false);
  const cancelGlideReport = useCallback(() => {
    if (cancelFrame(glideReportRef)) {
      setIsGlideReporting(false);
    }
  }, []);

  // State for tracking wheel scrolling
  const [isWheeling, setIsWheeling] = useState(false);
  const wheelTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastWheelEventTime = useRef<number>(0);

  // State for the current position (can be fractional during drag)
  const [currentPosition, setCurrentPosition] = useState(selectedIndex);
  const currentPositionRef = useRef(currentPosition);
  currentPositionRef.current = currentPosition;

  // Tell the group which item this column shows, so its onChange carries every column even
  // before the user has touched them all. With no value yet, that is the item at the centre of
  // the wheel: index 0 stops being it once onLoadMore prepends items. centredIndex is also the
  // listbox's aria-activedescendant (items carry data ids).
  const centredIndex = resolveIndex(Math.round(currentPosition), data.length, wraps);
  const shownItem = _value !== undefined ? data[selectedIndex] : data[centredIndex];
  const registerPicker = group?.registerPicker;
  const unregisterPicker = group?.unregisterPicker;
  // A column joins the group as it renders, so a change another column reports in the commit that
  // mounts this one keeps its key; the effect joins again after a StrictMode remount, and leaves
  // when the column unmounts.
  const joinGroup = group?.joinGroup;
  const leaveGroup = group?.leaveGroup;
  const [groupOwner] = useState(() => ({}));
  if (joinGroup && groupName !== undefined) {
    joinGroup(groupName, groupOwner);
  }
  useIsomorphicEffect(() => {
    if (!joinGroup || !leaveGroup || groupName === undefined) {
      return undefined;
    }
    joinGroup(groupName, groupOwner);
    return () => leaveGroup(groupName, groupOwner);
  }, [joinGroup, leaveGroup, groupName, groupOwner]);
  const ownValue = value !== undefined;
  useEffect(() => {
    if (!registerPicker || !unregisterPicker || groupName === undefined) {
      return undefined;
    }
    registerPicker(groupName, shownItem, ownValue);
    return () => unregisterPicker(groupName);
  }, [registerPicker, unregisterPicker, groupName, shownItem, ownValue]);

  // The running animation loops (momentum, animateToPosition) outlive the render that started
  // them: they read the data's current length and snap through the current snapAndNotify, and
  // add positionShiftRef's growth to their own position when items are prepended mid-flight.
  const dataLengthRef = useRef(data.length);
  dataLengthRef.current = data.length;
  const positionShiftRef = useRef(0);

  // State for animation
  const [isAnimating, setIsAnimating] = useState(false);
  const animationRef = useRef<number | null>(null);
  // Where the running animation is going (null at rest): a key pressed mid-animation steps on
  // from there.
  const animationTargetRef = useRef<number | null>(null);

  // Stop a running animation, or a glide, where it is.
  const stopAnimation = useCallback(() => {
    if (cancelFrame(animationRef)) {
      animationTargetRef.current = null;
      setIsAnimating(false);
    }
  }, []);
  const stopMomentum = useCallback(() => {
    if (cancelFrame(momentumAnimationRef)) {
      setIsMomentumScrolling(false);
    }
  }, []);

  // Notify consumers about transitions between idle and any kind of scroll activity.
  // The four boolean states (drag, momentum, wheel, animate) are unioned so a single
  // continuous interaction (e.g. drag → momentum) only fires onScrollStart/onScrollEnd once.
  const isScrolling =
    isDragging || isMomentumScrolling || isWheeling || isAnimating || isGlideReporting;
  const wasScrollingRef = useRef(false);
  useEffect(() => {
    if (isScrolling && !wasScrollingRef.current) {
      onScrollStart?.();
    } else if (!isScrolling && wasScrollingRef.current) {
      onScrollEnd?.();
    }
    wasScrollingRef.current = isScrolling;
  }, [isScrolling, onScrollStart, onScrollEnd]);

  // Optional haptic feedback on selection change. The first run primes the previous-value
  // tracker (so initial mount doesn't vibrate); subsequent value changes vibrate when
  // hapticFeedback is enabled, silently no-ops on devices without navigator.vibrate.
  const hapticPrevRef = useRef<{ value: typeof _value } | null>(null);
  useEffect(() => {
    if (hapticPrevRef.current === null) {
      hapticPrevRef.current = { value: _value };
      return;
    }
    if (!hapticFeedback || hapticPrevRef.current.value === _value) {
      hapticPrevRef.current.value = _value;
      return;
    }
    hapticPrevRef.current.value = _value;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      const duration = typeof hapticFeedback === 'number' ? hapticFeedback : 15;
      navigator.vibrate(duration);
    }
  }, [_value, hapticFeedback]);

  // State for focus
  const [isFocused, setIsFocused] = useState(false);

  // Track previous loop value
  const prevLoopRef = useRef(loop);

  // Save original body overflow for proper restoration (fix #1)
  const originalOverflowRef = useRef<string | null>(null);

  // Platform detection (computed once)
  const isWindows = typeof navigator !== 'undefined' && navigator.userAgent.includes('Windows');

  // Find the best (shortest) path to a target index, wrapping around when loop is enabled.
  // Reads currentPositionRef.current so the callback identity stays stable across position
  // updates and can safely participate in dependency arrays of effects/handlers.
  const findBestPathToValue = useCallback(
    (targetIndex: number) => {
      if (!wraps) {
        return targetIndex;
      }

      const currentRoundedPos = Math.round(currentPositionRef.current);
      const currentDataIndex = wrapIndex(currentRoundedPos, data.length);

      // Special handling for small arrays with loop enabled
      if (data.length <= visibleCount) {
        let directPath = targetIndex - currentDataIndex;
        if (directPath > data.length / 2) {
          directPath -= data.length;
        } else if (directPath < -data.length / 2) {
          directPath += data.length;
        }

        return currentRoundedPos + directPath;
      }

      // For larger datasets, use standard shortest path calculation
      const directPath = Math.abs(targetIndex - currentDataIndex);
      const wrapPath = data.length - directPath;

      if (wrapPath < directPath) {
        // It's shorter to go the other way around
        if (targetIndex > currentDataIndex) {
          return currentRoundedPos - wrapPath;
        }
        return currentRoundedPos + wrapPath;
      }

      // Direct path is shorter or equal
      if (targetIndex > currentDataIndex) {
        return currentRoundedPos + directPath;
      }
      return currentRoundedPos - directPath;
    },
    [wraps, data.length, visibleCount]
  );

  // Snap to nearest item and notify via handleChange (must be before animateToPosition).
  // handleChange routes through useUncontrolled, so it both updates internal state in
  // uncontrolled mode and forwards to consumer onChange in either mode. Only a different item
  // is notified: a drag that falls back to the selected item is no change. The comparison is with
  // the current value, not the last notification, so a controlled parent that kept its value
  // still hears the next try at the same item.
  // A controlled notification renders once more, so a parent that kept its value gets the wheel
  // back on it through the value effect.
  const [notifications, bumpNotifications] = useReducer((count: number) => count + 1, 0);
  const snapAndNotify = useCallback(
    (roundedPosition: number) => {
      if (data.length === 0) {
        return;
      }
      const realIndex = resolveIndex(roundedPosition, data.length, wraps);
      if (!disabled && data[realIndex] !== valueRef.current) {
        handleChange(data[realIndex]);
        if (controlled) {
          bumpNotifications();
        }
      }
      prevValueRef.current = data[realIndex];
    },
    [disabled, wraps, data, handleChange, controlled]
  );
  const snapAndNotifyRef = useRef(snapAndNotify);
  snapAndNotifyRef.current = snapAndNotify;

  const jumpingRef = useRef(false);

  // Ask for more items near an edge: once per edge for each length of data, so a consumer that
  // has nothing more to add is not asked again until the length of data changes. Where the wheel
  // is and where it is turning to both count: keys held faster than the wheel turns take its
  // target to the edge well before the wheel. Both are read from the refs: the render that brings
  // prepended items still holds the old position, and the anchoring effect has already moved the
  // refs past them.
  const loadMoreAskedRef = useRef({ start: -1, end: -1 });
  const askForMoreRef = useRef(() => {});
  askForMoreRef.current = () => {
    const length = dataLengthRef.current;
    if (!onLoadMore || loop || length === 0) {
      return;
    }
    const threshold = Math.max(0, loadMoreThreshold ?? 3);
    const asked = loadMoreAskedRef.current;
    const position = Math.round(currentPositionRef.current);
    const target = Math.round(animationTargetRef.current ?? currentPositionRef.current);
    if (Math.min(position, target) <= threshold && asked.start !== length) {
      asked.start = length;
      onLoadMore('start');
    }
    if (Math.max(position, target) >= length - 1 - threshold && asked.end !== length) {
      asked.end = length;
      onLoadMore('end');
    }
  };

  // Animate to a position. A request made while an animation runs retargets it: the wheel goes on
  // from where it is to the new target, and only the last target is snapped and notified.
  const animateToPosition = useCallback(
    (targetPosition: number) => {
      // Without wrap, the target stays on an item of the current data, which can shrink mid-flight.
      const keepInside = (position: number) =>
        wraps ? position : clampIndex(position, dataLengthRef.current);
      let clampedTargetPosition = keepInside(targetPosition);

      const running = animationRef.current !== null;
      if (
        running
          ? clampedTargetPosition === animationTargetRef.current
          : clampedTargetPosition === currentPositionRef.current
      ) {
        return;
      }

      cancelFrame(animationRef);
      stopMomentum();

      // Set animation state
      setIsAnimating(true);

      const startTime = performance.now();
      let startPosition = currentPositionRef.current;
      const readShift = createShiftReader(positionShiftRef);
      const distance = Math.abs(clampedTargetPosition - startPosition);
      // A jump of more than one item runs on this animation alone: the items' CSS transition would
      // draw them behind it, and the render window would unmount them before they came into view.
      // A retargeted jump stays one.
      jumpingRef.current = distance > 1 || (running && jumpingRef.current);
      animationTargetRef.current = clampedTargetPosition;
      askForMoreRef.current();

      // Adjust duration based on distance - much shorter for small distances
      const duration = Math.min(
        animationDuration || 300,
        Math.max(100, (animationDuration || 300) * Math.min(distance / 3, 1))
      );

      // Animation function
      const animate = (time: number) => {
        // Items prepended since the last frame move start and target with them.
        const shift = readShift();
        if (shift !== 0) {
          startPosition += shift;
          clampedTargetPosition += shift;
        }

        clampedTargetPosition = keepInside(clampedTargetPosition);
        animationTargetRef.current = clampedTargetPosition;

        // A frame's time can precede the request that started the animation.
        const elapsed = Math.max(0, time - startTime);
        const progress = Math.min(elapsed / duration, 1);

        // Use easeOutQuad for smoother, less bouncy animation
        const easeProgress = 1 - (1 - progress) * (1 - progress);

        // Calculate the current position
        const position = startPosition + (clampedTargetPosition - startPosition) * easeProgress;

        // Update the current position for rendering; the ref at once, so a retarget before React
        // renders starts from here.
        currentPositionRef.current = position;
        setCurrentPosition(position);

        if (progress < 1) {
          animationRef.current = requestAnimationFrame(animate);
        } else {
          // Animation complete
          setIsAnimating(false);
          animationRef.current = null;
          animationTargetRef.current = null;
          currentPositionRef.current = clampedTargetPosition;

          // Set exactly to the target position to avoid floating point issues
          setCurrentPosition(clampedTargetPosition);

          // Notify via onChange. A target between two items is the wheel's, which snaps and
          // notifies when it stops.
          if (Number.isInteger(clampedTargetPosition)) {
            snapAndNotifyRef.current(clampedTargetPosition);
          }
        }
      };

      // Start animation
      animationRef.current = requestAnimationFrame(animate);
    },
    [wraps, animationDuration, stopMomentum]
  );

  // Handle external value changes (controlled) or initial defaultValue (uncontrolled)
  //
  // A Picker.Group column with no value of its own that gets its first value from the group in
  // the middle of a drag, a flick or a wheel takes it without moving: that value is the item the
  // wheel was passing when another column changed, and the gesture ends with its own onChange.
  // Any other first value moves the wheel.
  const groupGestureRef = useRef(false);
  groupGestureRef.current =
    groupName !== undefined &&
    value === undefined &&
    (isDragging || isMomentumScrolling || isWheeling);
  useEffect(() => {
    if (prevValueRef.current === undefined && _value !== undefined && groupGestureRef.current) {
      prevValueRef.current = _value;
      return;
    }
    if (_value !== prevValueRef.current && selectedIndex !== -1) {
      // The value set here wins over the report of a glide that has just ended.
      cancelGlideReport();
      if (animate) {
        const targetPosition = findBestPathToValue(selectedIndex);
        animateToPosition(targetPosition);
      } else {
        // Shown at once: a step or a glide under way stops here, or it would go on to its own
        // item and report it.
        stopAnimation();
        stopMomentum();
        currentPositionRef.current = selectedIndex;
        setCurrentPosition(selectedIndex);
      }
      prevValueRef.current = _value;
    }
  }, [
    _value,
    selectedIndex,
    animate,
    findBestPathToValue,
    animateToPosition,
    stopAnimation,
    stopMomentum,
    cancelGlideReport,
    notifications,
  ]);

  // Handle loop property changes
  // Reads currentPositionRef.current to avoid stale closure and to keep this effect
  // out of the per-frame render loop (currentPosition updates ~60fps during drag/scroll).
  useEffect(() => {
    if (prevLoopRef.current === loop) {
      return;
    }

    if (!loop) {
      const position = currentPositionRef.current;
      const clampedPosition = clampIndex(position, data.length);

      if (clampedPosition !== position) {
        setCurrentPosition(clampedPosition);
      }

      stopAnimation();
      stopMomentum();
      cancelGlideReport();

      const realIndex = Math.round(clampedPosition);
      if (realIndex >= 0 && realIndex < data.length && _value !== data[realIndex]) {
        handleChange(data[realIndex]);
      }
    }

    setIsDragging(false);
    prevLoopRef.current = loop;
  }, [loop, handleChange, _value, data, stopAnimation, stopMomentum, cancelGlideReport]);

  // Keep the item on screen in place when `data` changes around it (onLoadMore prepending items
  // at the start): shift the position by as many items as it moved, mid-drag or mid-momentum
  // too. Without loop only; with loop the wheel is a ring and has no start to prepend to.
  //
  // Data replaced under the wheel (a linked column whose list follows another, data that arrives
  // after its value) can leave it past the new end, or on an item that is not the value. When the
  // item on screen is gone from the data, or the wheel is past its end, a wheel at rest moves to
  // the value or, when the value is gone too, to the nearest item, which becomes the value
  // (notified once). A looping wheel has no ends and nothing to anchor: at rest it turns to the
  // value on the ring it is on, or the item on screen becomes the value. A gesture in progress
  // ends on the new data by itself, and a value that changed in this same render is the value
  // effect's to show.
  // The press under way: where it started, the wheel's position then, how far it has gone,
  // whether it caught the wheel in motion, and whether the wheel could turn when it started (two
  // items or more), which holds for the whole press however the data changes under it. A press
  // that cannot turn leaves the wheel at rest, so data replaced under it settles at its release:
  // `anchored` is whether every such change kept the item on screen in place.
  const pressRef = useRef<{
    point: number;
    position: number;
    travel: number;
    caught: boolean;
    turns: boolean;
    anchored?: boolean;
  } | null>(null);

  const settleOnData = (anchored: boolean) => {
    const valueIndex = _value === undefined ? -1 : rawSelectedIndex;
    let centred = Math.round(currentPositionRef.current);
    if (wraps) {
      if (valueIndex !== -1) {
        centred += valueIndex - wrapIndex(centred, data.length);
      }
    } else if (!anchored || centred < 0 || centred > data.length - 1) {
      centred = valueIndex !== -1 ? valueIndex : clampIndex(centred, data.length);
    }
    if (centred !== currentPositionRef.current) {
      currentPositionRef.current = centred;
      setCurrentPosition(centred);
    }
    if (valueIndex === -1 && _value !== undefined) {
      snapAndNotify(centred);
    }
  };
  const settleOnDataRef = useRef(settleOnData);
  settleOnDataRef.current = settleOnData;

  const prevDataRef = useRef(data);
  useIsomorphicEffect(() => {
    const prevData = prevDataRef.current;
    prevDataRef.current = data;
    if (prevData === data || data.length === 0) {
      return;
    }
    let anchored = false;
    if (!loop && prevData.length > 0) {
      const anchorIndex = clampIndex(Math.round(currentPositionRef.current), prevData.length);
      const anchor = prevData[anchorIndex];
      const newIndex = data[anchorIndex] === anchor ? anchorIndex : data.indexOf(anchor);
      anchored = newIndex !== -1;
      const shift = anchored ? newIndex - anchorIndex : 0;
      if (shift !== 0) {
        positionShiftRef.current += shift;
        lastMovePosition.current += shift;
        currentPositionRef.current += shift;
        setCurrentPosition((position) => position + shift);
        // A key pressed before the animation's next frame steps on from its target, and a press
        // under way selects from where it started: both move with the items too. The animation
        // adds the same shift to its own target on that frame and writes it back, so it is not
        // counted twice.
        if (animationTargetRef.current !== null) {
          animationTargetRef.current += shift;
        }
        if (pressRef.current) {
          pressRef.current.position += shift;
        }
      }
    }
    const moving =
      isDragging ||
      isWheeling ||
      animationRef.current !== null ||
      momentumAnimationRef.current !== null ||
      glideReportRef.current !== null;
    if (moving || _value !== prevValueRef.current) {
      const press = pressRef.current;
      if (press && !press.turns) {
        press.anchored = (press.anchored ?? true) && anchored;
      }
      return;
    }
    settleOnData(anchored);
  }, [data, loop]);

  // Ask for more as the wheel crosses each item and when data changes; animateToPosition asks as
  // its target moves.
  const centredCell = Math.round(currentPosition);
  useEffect(() => {
    askForMoreRef.current();
  }, [centredCell, data.length, loop, onLoadMore, loadMoreThreshold]);

  // Function to apply momentum scrolling
  const applyMomentum = useCallback(() => {
    if (velocityRef.current === 0 || disabled) {
      return;
    }

    setIsMomentumScrolling(true);

    // Apply the momentum factor to the initial velocity
    let currentVelocity = velocityRef.current * (momentum || 0.95);
    let currentPos = currentPositionRef.current;
    let lastDirection = Math.sign(currentVelocity);
    const readShift = createShiftReader(positionShiftRef);
    const deceleration = decelerationRate || 0.95;
    let lastFrameTime: number | null = null;

    // Each frame decays the velocity and moves the wheel by the time since the previous frame, in
    // 60 Hz frames, so a glide lasts as long and goes as far at 30, 60 or 120 Hz; at 60 Hz it is
    // the per-frame glide it always was. The first frame counts as one, as before.
    const momentumScroll = (time: number) => {
      const frames =
        lastFrameTime === null ? 1 : Math.min(Math.max(time - lastFrameTime, 0), 100) / FRAME_MS;
      lastFrameTime = time;

      // Items prepended since the last frame move the wheel with them.
      currentPos += readShift();

      // What `frames` per-frame steps add up to: v·d + v·d² + … + v·d^frames.
      const decay = deceleration ** frames;
      const step =
        deceleration === 1
          ? currentVelocity * frames
          : (currentVelocity * deceleration * (1 - decay)) / (1 - deceleration);
      currentVelocity *= decay;

      // Update position based on velocity
      let newPos = currentPos + step;

      // Without wrap, clamp the position and apply bounce effect
      if (!wraps) {
        const minPos = 0;
        const maxPos = dataLengthRef.current - 1;

        if (newPos < minPos) {
          // Bounce effect at the start
          newPos = minPos + (minPos - newPos) * 0.2;
          currentVelocity *= -0.5; // Reverse and reduce velocity
        } else if (newPos > maxPos) {
          // Bounce effect at the end
          newPos = maxPos - (newPos - maxPos) * 0.2;
          currentVelocity *= -0.5; // Reverse and reduce velocity
        }

        // If we're very close to the edge, just snap to it
        if (Math.abs(newPos - minPos) < 0.1) {
          newPos = minPos;
        }
        if (Math.abs(newPos - maxPos) < 0.1) {
          newPos = maxPos;
        }

        // If we hit a boundary, reduce velocity more quickly
        if (newPos === minPos || newPos === maxPos) {
          currentVelocity *= 0.7 ** frames;
        }
      }

      currentPos = newPos;

      // Check if direction has changed or velocity is very small
      const currentDirection = Math.sign(currentVelocity);
      const directionChanged =
        lastDirection !== 0 && currentDirection !== 0 && lastDirection !== currentDirection;
      const isSlowEnough = Math.abs(currentVelocity) < 0.02;

      // Update position
      setCurrentPosition(currentPos);

      // Continue momentum or snap to nearest item
      if (!isSlowEnough && !directionChanged) {
        momentumAnimationRef.current = requestAnimationFrame(momentumScroll);
      } else {
        // End of momentum, snap directly to nearest item WITHOUT animation
        momentumAnimationRef.current = null;
        setIsMomentumScrolling(false);
        setIsGlideReporting(true);

        // Find the nearest item
        let roundedPosition = Math.round(currentPos);

        // Without wrap, clamp the position
        if (!wraps) {
          roundedPosition = clampIndex(roundedPosition, dataLengthRef.current);
        }

        // Set the position directly without animation
        setCurrentPosition(roundedPosition);

        // Update the DOM before calling onChange; items prepended in between (onLoadMore asked
        // by this very snap) move the index with them. Until that frame the glide is not over:
        // data changed in between does not take the wheel for one at rest, and data shortened in
        // it (onScrollEnd setting state) keeps the wheel on it, as the glide's frames do.
        glideReportRef.current = requestAnimationFrame(() => {
          glideReportRef.current = null;
          const landed = roundedPosition + readShift();
          const kept = wraps ? landed : clampIndex(landed, dataLengthRef.current);
          if (kept !== landed) {
            currentPositionRef.current = kept;
            setCurrentPosition(kept);
          }
          snapAndNotifyRef.current(kept);
          setIsGlideReporting(false);
        });
      }

      // Update direction for next frame
      lastDirection = currentDirection;
    };

    // Start momentum scrolling
    momentumAnimationRef.current = requestAnimationFrame(momentumScroll);
  }, [disabled, momentum, decelerationRate, wraps]);

  // Clean up animation on unmount
  useEffect(() => {
    return () => {
      cancelFrame(animationRef);
      cancelFrame(momentumAnimationRef);
      cancelFrame(glideReportRef);
      if (wheelTimeoutRef.current) {
        clearTimeout(wheelTimeoutRef.current);
      }
    };
  }, []);

  // preventPageScroll locks the page while the pointer is over a picker that can turn, keeping
  // the page's own overflow to give back; data that arrives or goes under the pointer locks or
  // releases it.
  const hoveredRef = useRef(false);
  const lockPage = useCallback((lock: boolean) => {
    if (typeof document === 'undefined') {
      return;
    }
    if (lock && originalOverflowRef.current === null) {
      originalOverflowRef.current = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    } else if (!lock && originalOverflowRef.current !== null) {
      document.body.style.overflow = originalOverflowRef.current;
      originalOverflowRef.current = null;
    }
  }, []);
  const locksPage = turnable && !!preventPageScroll;

  const handleMouseEnter = () => {
    hoveredRef.current = true;
    lockPage(locksPage);
  };

  const handleMouseLeave = () => {
    hoveredRef.current = false;
    lockPage(false);
  };

  useEffect(() => {
    if (hoveredRef.current) {
      lockPage(locksPage);
    }
  }, [locksPage, lockPage]);

  // Give the page back its overflow on unmount
  useEffect(() => () => lockPage(false), [lockPage]);

  // Calculate the visible items
  const halfVisible = Math.floor(visibleCount / 2);
  // The render window covers the largest responsive count: the first paint (server-rendered too)
  // fills every breakpoint before the count is read back from CSS.
  const windowCount =
    typeof visibleItems === 'object' && visibleItems !== null
      ? Math.max(
          visibleCount,
          ...Object.values(visibleItems).filter((v): v is number => typeof v === 'number')
        )
      : visibleCount;

  const lastTouchRef = useRef(-Infinity);

  // How many items from the centre a point on the scroll axis is, on the wheel as drawn. With 3D an
  // item r items away sits r × ITEM_DEPTH_PX back, so the perspective draws it at
  // r·size·P / (P + depth·r) px from the centre: this inverts that. The answer is never further
  // than the outermost visible item.
  const itemsFromCentre = useCallback(
    (point: number) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) {
        return 0;
      }
      const offset = point - (horizontal ? rect.left + rect.width / 2 : rect.top + rect.height / 2);
      const depth = enable3D ? ITEM_DEPTH_PX : 0;
      const distance = perspective || 300;
      const denominator = itemSizePx * distance - depth * Math.abs(offset);
      const items =
        denominator > 0 ? (offset * distance) / denominator : Math.sign(offset) * halfVisible;
      return Math.max(-halfVisible, Math.min(halfVisible, items));
    },
    [horizontal, enable3D, perspective, itemSizePx, halfVisible]
  );

  // Shared drag start logic. A press catches a wheel in motion: a running animation or a glide
  // stops where it is, a wheel's snap still to come is dropped, and the press drags on from there.
  const startDrag = (point: number) => {
    if (disabled || readOnly) {
      return;
    }

    const caught = animationRef.current !== null || momentumAnimationRef.current !== null;
    stopAnimation();
    stopMomentum();
    if (wheelTimeoutRef.current) {
      clearTimeout(wheelTimeoutRef.current);
      wheelTimeoutRef.current = null;
      setIsWheeling(false);
    }

    pressRef.current = {
      point,
      position: currentPositionRef.current,
      travel: 0,
      caught,
      turns: data.length > 1,
    };
    setIsDragging(true);
    lastPointRef.current = point;
    velocityRef.current = 0;
    lastMoveTime.current = performance.now();
    lastMovePosition.current = currentPositionRef.current;
  };

  // Handle mouse down event. A focusable picker lets the press focus it the browser's way, so the
  // arrow keys work after a drag and no keyboard focus ring appears (a focus() from script would
  // draw one); the container's inline user-select and onDragStart keep text and images from
  // selecting or dragging. A picker out of the tab order (focusable={false}, disabled, readOnly)
  // cancels every press, with any button, so the press neither focuses it nor blurs what has the
  // focus (a dropdown's input, say), which dropping its tabindex would not prevent.
  const handleMouseDown = (e: React.MouseEvent) => {
    if (!takesFocus) {
      e.preventDefault();
    }
    // Only the primary button drags: a right click's mouseup can be swallowed by the context menu.
    if (e.button !== 0) {
      return;
    }
    if (performance.now() - lastTouchRef.current < TOUCH_MOUSE_MS) {
      return;
    }
    startDrag(axisPoint(e, horizontal));
  };

  const preventNativeDrag = (e: React.DragEvent) => {
    e.preventDefault();
  };

  // Handle touch start event
  const handleTouchStart = (e: React.TouchEvent) => {
    startDrag(axisPoint(e.touches[0], horizontal));
  };

  // Function to clamp position when loop is false
  const clampPosition = useCallback(
    (position: number): number => {
      if (wraps) {
        return position;
      }

      if (position < 0) {
        return position * 0.3;
      } else if (position > data.length - 1) {
        return data.length - 1 + (position - (data.length - 1)) * 0.3;
      }
      return position;
    },
    [wraps, data.length]
  );

  // Shared drag move logic (fix #4: eliminates mouse/touch duplication)
  const handleDragMove = useCallback(
    (point: number) => {
      const isInteractionDisabled = disabled || readOnly;
      if (!isDragging || isInteractionDisabled) {
        return;
      }

      const currentTime = performance.now();
      const delta = point - lastPointRef.current;
      const timeDelta = currentTime - lastMoveTime.current;
      if (pressRef.current) {
        pressRef.current.travel = Math.max(
          pressRef.current.travel,
          Math.abs(point - pressRef.current.point)
        );
      }
      // A press that started on fewer than two items only counts its travel, so a tap still
      // selects. The wheel does not move, and with no touch-action a swipe is the page's alone.
      if (pressRef.current && !pressRef.current.turns) {
        return;
      }

      // The position and the velocity are computed here, from the latest position, not in a
      // state updater: React.StrictMode calls an updater twice, and the second call would read the
      // velocity's own write back as a standstill. The ref moves at once, so moves that arrive
      // before React renders add up.
      const newPosition = clampPosition(currentPositionRef.current - delta / itemSizePx);
      if (timeDelta > 0) {
        velocityRef.current = ((newPosition - lastMovePosition.current) / timeDelta) * 16;
      }
      lastMovePosition.current = newPosition;
      lastMoveTime.current = currentTime;
      currentPositionRef.current = newPosition;
      setCurrentPosition(newPosition);

      lastPointRef.current = point;
    },
    [isDragging, disabled, readOnly, itemSizePx, clampPosition]
  );

  // Shared drag end logic (fix #3: eliminates mouse/touch duplication)
  const handleDragEnd = useCallback(() => {
    const isInteractionDisabled = disabled || readOnly;
    if (!isDragging || isInteractionDisabled) {
      return;
    }

    setIsDragging(false);

    // A tap selects the item under the pointer, worked out from where it is drawn: with 3D the
    // items sit behind the listbox's own plane, so a click lands on the listbox, never on them.
    // A tap that caught the wheel in motion only stops it, on the item at the centre.
    const press = pressRef.current;
    pressRef.current = null;
    if (press && press.travel < TAP_SLOP_PX) {
      velocityRef.current = 0;
      const target = Math.round(press.position + itemsFromCentre(press.point));
      if (!press.caught && target !== Math.round(press.position)) {
        animateToPosition(target);
        return;
      }
    } else if (press && !press.turns) {
      // A press that started on fewer than two items and went past the slop was the page's swipe,
      // and selects nothing; data replaced under it settles now, as it would have at rest.
      if (press.anchored !== undefined && data.length > 0) {
        settleOnDataRef.current(press.anchored);
      }
      return;
    }

    // The velocity is the last move's: a pointer that has been still since has none left.
    if (performance.now() - lastMoveTime.current > STOPPED_POINTER_MS) {
      velocityRef.current = 0;
    }

    if (Math.abs(velocityRef.current) > 0.05) {
      applyMomentum();
    } else {
      let roundedPosition = Math.round(currentPositionRef.current);

      if (!wraps) {
        roundedPosition = clampIndex(roundedPosition, data.length);
      }

      if (roundedPosition !== currentPositionRef.current) {
        animateToPosition(roundedPosition);
      } else {
        snapAndNotify(roundedPosition);
      }
    }
  }, [
    isDragging,
    disabled,
    readOnly,
    wraps,
    data.length,
    applyMomentum,
    animateToPosition,
    snapAndNotify,
    itemsFromCentre,
  ]);

  // Add and remove event listeners
  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => handleDragMove(axisPoint(e, horizontal));
    const onMouseUp = () => handleDragEnd();
    const onTouchMove = (e: TouchEvent) => handleDragMove(axisPoint(e.touches[0], horizontal));
    const onTouchEnd = () => {
      lastTouchRef.current = performance.now();
      handleDragEnd();
    };
    // The press is not cancelled (it focuses the picker), so a drag that leaves the picker would
    // select the page's text in WebKit: no selection starts while dragging.
    const onSelectStart = (e: Event) => e.preventDefault();

    if (isDragging) {
      window.addEventListener('mousemove', onMouseMove, { passive: false });
      window.addEventListener('mouseup', onMouseUp);
      window.addEventListener('touchmove', onTouchMove, { passive: false });
      window.addEventListener('touchend', onTouchEnd);
      document.addEventListener('selectstart', onSelectStart);
    }

    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      document.removeEventListener('selectstart', onSelectStart);
    };
  }, [isDragging, horizontal, handleDragMove, handleDragEnd]);

  // Shared wheel-end snap logic (uses ref to avoid stale closure — fix #2)
  const wheelSnapToNearest = useCallback(() => {
    setIsWheeling(false);

    let roundedPosition = Math.round(animationTargetRef.current ?? currentPositionRef.current);

    if (!wraps) {
      roundedPosition = clampIndex(roundedPosition, data.length);
    }

    if (roundedPosition !== currentPositionRef.current) {
      animateToPosition(roundedPosition);
    } else {
      snapAndNotify(roundedPosition);
    }

    wheelTimeoutRef.current = null;
  }, [wraps, data.length, snapAndNotify, animateToPosition]);
  // The debounce timer below fires after later renders (items prepended by onLoadMore on the
  // last wheel step): it snaps through the current wheelSnapToNearest, never the one it closed over.
  const wheelSnapRef = useRef(wheelSnapToNearest);
  wheelSnapRef.current = wheelSnapToNearest;

  // Handle wheel event
  const handleWheel = useCallback(
    (e: WheelEvent) => {
      if (disabled || readOnly) {
        return;
      }

      e.preventDefault();
      e.stopPropagation();

      // A press holds the wheel: a wheel step under it is dropped, or its snap would end the drag.
      if (isDragging) {
        return;
      }

      stopMomentum();

      setIsWheeling(true);

      let sensitivity = wheelSensitivity || 1;
      // A horizontal wheel follows a sideways swipe, and a plain mouse wheel's deltaY too.
      let delta = horizontal && Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;

      // Normalize deltaMode (Firefox line mode, page mode)
      if (e.deltaMode === 1) {
        delta *= 16;
      } else if (e.deltaMode === 2) {
        delta *= 100;
      }

      // Windows mouse wheels produce larger deltas
      if (isWindows) {
        sensitivity *= 0.2;
      }

      delta *= sensitivity;
      const step = (delta / itemSizePx) * 0.08;

      // Like a key, a wheel step goes on from where a running animation is going.
      if (animationTargetRef.current !== null) {
        animateToPosition(animationTargetRef.current + step);
      } else {
        // Update position directly for smooth scrolling
        setCurrentPosition((prev) => {
          let newPosition = prev + step;

          if (!wraps) {
            if (newPosition < 0) {
              newPosition *= 0.3;
            } else if (newPosition > data.length - 1) {
              newPosition = data.length - 1 + (newPosition - (data.length - 1)) * 0.3;
            }
          }

          return newPosition;
        });
      }

      // Debounce wheel end detection
      if (wheelTimeoutRef.current) {
        clearTimeout(wheelTimeoutRef.current);
      }

      lastWheelEventTime.current = Date.now();

      wheelTimeoutRef.current = setTimeout(() => {
        if (Date.now() - lastWheelEventTime.current >= 150) {
          wheelSnapRef.current();
        } else {
          // Retry after another 150ms
          if (wheelTimeoutRef.current) {
            clearTimeout(wheelTimeoutRef.current);
          }
          wheelTimeoutRef.current = setTimeout(() => wheelSnapRef.current(), 150);
        }
      }, 150);
    },
    [
      data,
      wraps,
      disabled,
      readOnly,
      isDragging,
      horizontal,
      itemSizePx,
      wheelSensitivity,
      isWindows,
      animateToPosition,
      stopMomentum,
    ]
  );

  // Register wheel listener as native event with { passive: false } to allow preventDefault
  useEffect(() => {
    const el = containerRef.current;
    if (!el || !turnable) {
      return;
    }

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', handleWheel);
    };
  }, [handleWheel, turnable]);

  // Handle key down event
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      // Check if interaction is disabled (either by disabled or readOnly prop)
      const isInteractionDisabled = disabled || readOnly;
      if (isInteractionDisabled) {
        return;
      }

      // Steps go on from where a running animation is going, so quick presses add up; a wheel
      // that loops steps round its ring, one without loop stops at its ends. A navigation key stops
      // a glide through animateToPosition, which leaves it to land and report when the key has
      // nowhere to go; any other key (Shift, Tab, a letter) leaves the glide alone.
      const from = Math.round(animationTargetRef.current ?? currentPositionRef.current);
      const stepTo = (step: number) => {
        e.preventDefault();
        animateToPosition(from + step);
      };

      // One item back or forward: the arrows of the scroll axis; five with PageUp and PageDown.
      const [back, forward] = horizontal ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown'];
      switch (e.key) {
        case back:
          stepTo(-1);
          break;
        case forward:
          stepTo(1);
          break;
        case 'PageUp':
          stepTo(-5);
          break;
        case 'PageDown':
          stepTo(5);
          break;
        case 'Home':
          e.preventDefault();
          animateToPosition(0);
          break;
        case 'End':
          e.preventDefault();
          animateToPosition(data.length - 1);
          break;
        default:
          break;
      }
    },
    [data.length, wraps, disabled, readOnly, horizontal, animateToPosition]
  );

  // Handle focus
  const handleFocus = () => {
    if (!disabled) {
      setIsFocused(true);
    }
  };

  const handleBlur = () => {
    setIsFocused(false);
  };

  // Handle click on an item
  // A click on an item with no pointer press behind it (a screen reader, element.click()): a
  // pointer's click (detail of 1 or more) is the tap's, handled on release. The wheel turns to the
  // item's own copy, the visually direct way round a loop, and snaps and notifies at the end. On
  // the item already at the centre, at rest, there is nothing to turn: it snaps and notifies at
  // once, as a tap there does, so an item only shown (no value yet) becomes the value.
  const handleItemClick = (e: React.MouseEvent, virtualIndex: number) => {
    const isInteractionDisabled = disabled || readOnly;
    if (e.detail > 0 || isDragging || isInteractionDisabled || isMomentumScrolling) {
      return;
    }
    if (animationRef.current === null && virtualIndex === currentPositionRef.current) {
      snapAndNotify(virtualIndex);
      return;
    }
    animateToPosition(virtualIndex);
  };

  // Render the items with enhanced handling for loop transitions and 3D effect
  const renderItems = () => {
    const items = [];

    // Resolve the item's Styles API entry once per render: its className and its `styles.item`
    // are the same for every item, so the per-item cost is one object spread, not a getStyles call.
    const itemStyles = getStyles('item');

    // Render only the window around the current position: the visible items (the largest count
    // of a responsive visibleItems) plus two per side (anything further is clipped), so the DOM stays the same size however long `data` grows.
    // With loop, virtual indices run past the ends and wrap onto the data.
    const renderRange = Math.floor(windowCount / 2) + 2;
    const first = Math.ceil(currentPosition - renderRange);
    const last = Math.floor(currentPosition + renderRange);

    for (let virtualIndex = first; virtualIndex <= last; virtualIndex++) {
      if (!wraps && (virtualIndex < 0 || virtualIndex >= data.length)) {
        continue;
      }
      const dataIndex = wraps ? wrapIndex(virtualIndex, data.length) : virtualIndex;

      // Calculate the relative position from the current position
      const relativePos = virtualIndex - currentPosition;
      // A loop shorter than the window draws an item more than once: only the copy nearest the
      // centre takes the item's id, so ids stay unique and aria-activedescendant finds the centred one.
      const nearestCopy =
        !wraps || (relativePos > -data.length / 2 && relativePos <= data.length / 2);
      // The item's offset from the centre, in item sizes: CSS multiplies it by
      // --picker-item-height (or --picker-item-width), so a responsive size lays out right on
      // the first paint.
      const itemOffset = horizontal
        ? `translateX(calc(var(--picker-item-width, 60px) * ${relativePos}))`
        : `translateY(calc(var(--picker-item-height, 40px) * ${relativePos}))`;

      // Calculate the distance from the center
      const distanceFromCenter = Math.abs(relativePos);
      const maxDistance = halfVisible;

      // Calculate the normalized distance (0 to 1)
      const normalizedDistance = Math.min(distanceFromCenter / maxDistance, 1);

      // Check if this is the selected item
      const isSelected = Math.round(currentPosition) === virtualIndex;

      // Get the minOpacity value, ensuring it's a number
      const minOpacity = typeof minItemOpacity === 'number' ? minItemOpacity : 0.3;

      // For selected item, always use opacity 1
      // For non-selected items, calculate based on distance and minItemOpacity
      let opacity;
      if (isSelected) {
        opacity = 1;
      } else {
        // Linear interpolation between 1 and minItemOpacity
        opacity = minOpacity + (1 - minOpacity) * (1 - normalizedDistance);
      }

      // Calculate scale - enhanced to allow for more dramatic scaling
      // For selected item, always use 1
      const minScale = typeof minItemScale === 'number' ? minItemScale : 0.85;
      const scale = isSelected ? 1 : minScale + (1 - minScale) * (1 - normalizedDistance);

      // Calculate blur amount based on maxBlurAmount
      // If maxBlurAmount is 0, no blur will be applied
      const blurAmount =
        maxBlurAmount && maxBlurAmount > 0 && !isSelected
          ? `${normalizedDistance * maxBlurAmount}px`
          : '0px';

      // Use a stable key that includes both the data index and virtual index
      const key = `item-${dataIndex}-${virtualIndex}`;

      // Build the transform style with 3D effects if enabled
      let transform;
      if (enable3D) {
        // Let's increase the intensity of the 3D effect to make it more visible.
        const zTranslation = Math.abs(relativePos) * -ITEM_DEPTH_PX;
        const rotationAngle = -(relativePos * (maxRotation || 45)) / (cylinderRadius || 4);

        // Vertical: a cylinder around the X axis. Horizontal: around the Y axis, where a
        // positive angle turns the right edge away, so the sign flips.
        const rotation = horizontal
          ? `rotateY(${-rotationAngle}deg)`
          : `rotateX(${rotationAngle}deg)`;

        transform = `
            ${itemOffset}
            translateZ(${zTranslation}px)
            ${rotation}
            scale(${scale})
          `;
      } else {
        transform = `${itemOffset} scale(${scale})`;
      }

      items.push(
        <Text
          {...textProps}
          span
          key={key}
          id={id && nearestCopy ? `${id}-item-${dataIndex}` : undefined}
          className={itemStyles.className}
          role="option"
          aria-selected={isSelected || undefined}
          style={{
            ...itemStyles.style,
            transform,
            opacity,
            transition:
              isDragging || isWheeling || isMomentumScrolling || (isAnimating && jumpingRef.current)
                ? 'none'
                : undefined,
            filter: `blur(${blurAmount})`,
            // Add pointer-events: none when opacity is very low to prevent clicking on nearly invisible items
            // or when interaction is disabled
            pointerEvents: opacity < 0.1 || disabled || readOnly ? 'none' : 'auto',
            // For 3D effect
            backfaceVisibility: enable3D ? 'hidden' : undefined,
            transformStyle: enable3D ? 'preserve-3d' : undefined,
          }}
          data-selected={isSelected || undefined}
          data-dragging={isDragging || undefined}
          data-wheeling={isWheeling || undefined}
          data-animating={isAnimating || undefined}
          data-momentum={isMomentumScrolling || undefined}
          data-disabled={disabled || undefined}
          data-readonly={readOnly || undefined}
          data-3d={enable3D || undefined}
          onClick={(e) => handleItemClick(e, virtualIndex)}
        >
          {renderItem ? renderItem(data[dataIndex]) : data[dataIndex]}
        </Text>
      );
    }

    return items;
  };

  // The sections. A row lays them beside the wheel, outside the wrapper that clips the items, so
  // they never cover the end items; a vertical wheel draws them over its sides, in the wrapper.
  const sections = {
    left: leftSection && (
      <div {...getStyles('section', { style: { width: leftSectionWidth } })} data-position="left">
        {leftSection}
      </div>
    ),
    right: rightSection && (
      <div {...getStyles('section', { style: { width: rightSectionWidth } })} data-position="right">
        {rightSection}
      </div>
    ),
  };
  const besideWheel = horizontal ? sections : undefined;
  const overWheel = horizontal ? undefined : sections;

  return (
    <>
      <PickerMediaVariables
        itemHeight={itemHeight}
        itemWidth={horizontal ? itemWidth : undefined}
        visibleItems={visibleItems}
        selector={`.${responsiveClassName}`}
      />
      <Box
        ref={mergedRootRef}
        {...getStyles('root', {
          className: responsiveClassName,
          style: {
            perspective: enable3D ? `${perspective}px` : undefined,
          },
        })}
        {...others}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        data-disabled={disabled || undefined}
        data-readonly={readOnly || undefined}
        data-focused={isFocused || undefined}
        data-focus-ring={theme.focusRing}
        data-3d={enable3D || undefined}
        data-orientation={orientation}
        data-with-left-section={!!leftSection || undefined}
        data-with-right-section={!!rightSection || undefined}
        role="group"
        aria-labelledby={label && id ? `${id}-label` : undefined}
        aria-describedby={
          [description && id && `${id}-description`, keyboardHint && id && `${id}-hint`]
            .filter(Boolean)
            .join(' ') || undefined
        }
      >
        {/* Read by screen readers only. The module's class is applied outside the Styles API, so
            `unstyled` and `classNames` cannot put these back in the layout. */}
        {label && id && (
          <div id={`${id}-label`} className={classes['sr-only']}>
            {label}
          </div>
        )}
        {description && id && (
          <div id={`${id}-description`} className={classes['sr-only']}>
            {description}
          </div>
        )}
        {keyboardHint && id && (
          <div id={`${id}-hint`} className={classes['sr-only']}>
            {keyboardHint}
          </div>
        )}

        {besideWheel?.left}
        <div {...getStyles('wrapper')}>
          {withHighlight && <div {...getStyles('highlight')} />}
          {withMask && <div {...getStyles('mask')} />}
          {withDividers && <div {...getStyles('dividers')} />}

          {overWheel?.left}
          {overWheel?.right}

          <div
            ref={containerRef}
            {...getStyles('container', {
              style: {
                cursor: disabled
                  ? 'not-allowed'
                  : readOnly || !turnable
                    ? 'default'
                    : isDragging
                      ? 'grabbing'
                      : 'grab',
                perspective: enable3D ? `${perspective}px` : undefined,
                transformStyle: enable3D ? 'preserve-3d' : undefined,
                // A swipe along the wheel turns the wheel alone, as on iOS; across it, the page pans.
                // A picker that cannot move leaves every swipe to the page.
                touchAction: turnable ? (horizontal ? 'pan-y' : 'pan-x') : undefined,
                userSelect: 'none',
                WebkitUserSelect: 'none',
              },
            })}
            onMouseDown={handleMouseDown}
            onDragStart={preventNativeDrag}
            onTouchStart={disabled || readOnly ? undefined : handleTouchStart}
            onKeyDown={disabled || readOnly ? undefined : handleKeyDown}
            onFocus={handleFocus}
            onBlur={handleBlur}
            tabIndex={takesFocus ? 0 : -1}
            role="listbox"
            aria-orientation={horizontal ? 'horizontal' : 'vertical'}
            aria-activedescendant={id && data.length > 0 ? `${id}-item-${centredIndex}` : undefined}
            aria-disabled={disabled || undefined}
            aria-readonly={readOnly || undefined}
            data-animating={isAnimating || undefined}
            data-wheeling={isWheeling || undefined}
            data-momentum={isMomentumScrolling || undefined}
            data-disabled={disabled || undefined}
            data-readonly={readOnly || undefined}
            data-3d={enable3D || undefined}
            data-dragging={isDragging || undefined}
          >
            {renderItems()}
          </div>
        </div>
        {besideWheel?.right}
      </Box>
    </>
  );
});

Picker.classes = classes;
Picker.displayName = 'Picker';
Picker.Group = PickerGroup;
