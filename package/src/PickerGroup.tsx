import {
  Box,
  createVarsResolver,
  factory,
  getSpacing,
  Text,
  useProps,
  useStyles,
  type BoxProps,
  type ElementProps,
  type Factory,
  type MantineSpacing,
  type StylesApiProps,
} from '@mantine/core';
import { useUncontrolled } from '@mantine/hooks';
import React, { useCallback, useMemo, useRef } from 'react';
import {
  PICKER_GROUP_SHARED_PROPS,
  PickerGroupContext,
  type PickerGroupContextValue,
  type PickerGroupSharedProps,
  type PickerGroupValue,
} from './PickerGroup.context';
import classes from './PickerGroup.module.css';

export type PickerGroupStylesNames = 'root' | 'separator';

export type PickerGroupCssVariables = {
  root: '--picker-group-gap';
};

export interface PickerGroupProps
  extends
    BoxProps,
    PickerGroupSharedProps,
    StylesApiProps<PickerGroupFactory>,
    ElementProps<'div', 'onChange' | 'defaultValue'> {
  /** Value of every named Picker, keyed by its `name` (controlled mode) */
  value?: PickerGroupValue;

  /** Initial value of the named Pickers, keyed by `name` (uncontrolled mode) */
  defaultValue?: PickerGroupValue;

  /** Called with the value of every named Picker when any of them changes */
  onChange?: (value: PickerGroupValue) => void;

  /** Content rendered between the columns, e.g. `":"` for a time picker */
  separator?: React.ReactNode;

  /** Space between the columns, a theme spacing key or any CSS value, `'xs'` by default */
  gap?: MantineSpacing;

  /** The Pickers, each with a `name`, and anything else to lay out between them */
  children?: React.ReactNode;
}

export type PickerGroupFactory = Factory<{
  props: PickerGroupProps;
  ref: HTMLDivElement;
  stylesNames: PickerGroupStylesNames;
  vars: PickerGroupCssVariables;
}>;

const defaultProps: Partial<PickerGroupProps> = {
  gap: 'xs',
};

const varsResolver = createVarsResolver<PickerGroupFactory>((_, { gap }) => ({
  root: { '--picker-group-gap': getSpacing(gap) },
}));

const SHARED = new Set<string>(PICKER_GROUP_SHARED_PROPS);

/**
 * Picker.Group
 *
 * Lays several Pickers out as the columns of one control (hours and minutes, a date) and joins
 * their selections into one value keyed by each Picker's `name`. Shared props reach every
 * column; a column's own prop wins.
 */
export const PickerGroup = factory<PickerGroupFactory>((_props) => {
  const props = useProps('PickerGroup', defaultProps, _props);
  const {
    value,
    defaultValue,
    onChange,
    separator,
    gap,
    children,
    classNames,
    className,
    style,
    styles,
    unstyled,
    vars,
    ...rest
  } = props;

  const getStyles = useStyles<PickerGroupFactory>({
    name: 'PickerGroup',
    classes,
    props,
    className,
    style,
    classNames,
    styles,
    unstyled,
    vars,
    varsResolver,
  });

  // Split the shared Picker props from what goes on the root element.
  const sharedProps: Record<string, unknown> = {};
  const others: Record<string, unknown> = {};
  for (const [key, propValue] of Object.entries(rest)) {
    if (SHARED.has(key)) {
      if (propValue !== undefined) {
        sharedProps[key] = propValue;
      }
    } else {
      others[key] = propValue;
    }
  }
  const sharedKey = JSON.stringify(sharedProps);

  const [groupValue, setGroupValue] = useUncontrolled<PickerGroupValue>({
    value,
    defaultValue,
    finalValue: {},
    onChange,
  });

  // The value as of the last change, so two columns changing in one tick both land; the
  // setter through a ref, since useUncontrolled returns a new one on every render.
  const latestValueRef = useRef(groupValue);
  latestValueRef.current = groupValue;
  const setGroupValueRef = useRef(setGroupValue);
  setGroupValueRef.current = setGroupValue;

  // What each named column shows: it fills the columns the value does not name yet, and it
  // wins for a column with its own value, since that is what the column shows.
  const shownRef = useRef<PickerGroupValue>({});
  const ownRef = useRef<PickerGroupValue>({});
  // The names of the mounted columns, each with the instance that last took it. A column joins
  // when it renders, before any effect of the commit that mounts it, so a change another column
  // reports in that commit keeps its key; it leaves when it unmounts, unless a new instance (a
  // column remounted by its key) has taken the name since.
  const columnsRef = useRef(new Map<string, object>());

  const onPickerChange = useCallback((name: string, pickerValue: unknown) => {
    // An undefined entry (a column whose data was empty when another changed) does not hide
    // what that column shows now.
    const named = Object.fromEntries(
      Object.entries(latestValueRef.current).filter(([, entry]) => entry !== undefined)
    );
    const merged = {
      ...shownRef.current,
      ...named,
      ...ownRef.current,
      [name]: pickerValue,
    };
    // One key per mounted column, the one that changed among them: a column that unmounted
    // leaves the value, controlled or not.
    const next = Object.fromEntries(
      Object.entries(merged).filter(([key]) => columnsRef.current.has(key))
    );
    latestValueRef.current = next;
    setGroupValueRef.current(next);
  }, []);

  const registerPicker = useCallback((name: string, shown: unknown, own: boolean) => {
    shownRef.current[name] = shown;
    if (own) {
      ownRef.current[name] = shown;
    } else {
      delete ownRef.current[name];
    }
  }, []);

  const unregisterPicker = useCallback((name: string) => {
    delete shownRef.current[name];
    delete ownRef.current[name];
  }, []);

  const joinGroup = useCallback((name: string, owner: object) => {
    columnsRef.current.set(name, owner);
  }, []);

  const leaveGroup = useCallback((name: string, owner: object) => {
    if (columnsRef.current.get(name) === owner) {
      columnsRef.current.delete(name);
    }
  }, []);

  const context = useMemo<PickerGroupContextValue>(
    () => ({
      value: groupValue,
      sharedProps: sharedProps as Partial<PickerGroupSharedProps>,
      onPickerChange,
      registerPicker,
      unregisterPicker,
      joinGroup,
      leaveGroup,
    }),
    // sharedKey stands for sharedProps, a new object on every render
    // oxlint-disable-next-line react-hooks/exhaustive-deps
    [groupValue, sharedKey, onPickerChange, registerPicker, unregisterPicker, joinGroup, leaveGroup]
  );

  const withSeparator = separator !== undefined && separator !== null && separator !== false;
  const content = React.Children.toArray(children).flatMap((column, index) =>
    withSeparator && index > 0
      ? [
          <Text
            key={`picker-group-separator-${index}`}
            span
            size={sharedProps.size as PickerGroupSharedProps['size']}
            aria-hidden
            {...getStyles('separator')}
          >
            {separator}
          </Text>,
          column,
        ]
      : column
  );

  return (
    <PickerGroupContext.Provider value={context}>
      <Box
        role="group"
        {...getStyles('root')}
        {...others}
        data-orientation={sharedProps.orientation === 'horizontal' ? 'horizontal' : 'vertical'}
      >
        {content}
      </Box>
    </PickerGroupContext.Provider>
  );
});

PickerGroup.classes = classes;
PickerGroup.displayName = 'PickerGroup';
