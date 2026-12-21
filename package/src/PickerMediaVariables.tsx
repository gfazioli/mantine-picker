import {
  filterProps,
  getBaseValue,
  getSortedBreakpoints,
  InlineStyles,
  keys,
  useMantineTheme,
  type MantineBreakpoint,
  type StyleProp,
} from '@mantine/core';
import React from 'react';

type CssVariable = '--picker-item-height' | '--picker-item-width' | '--picker-visible-items';

interface PickerMediaVariablesProps {
  itemHeight: StyleProp<number> | undefined;
  itemWidth: StyleProp<number> | undefined;
  visibleItems: StyleProp<number> | undefined;
  selector: string;
}

const toPx = (value: number | undefined) => (value === undefined ? undefined : `${value}px`);
const toUnitless = (value: number | undefined) => (value === undefined ? undefined : `${value}`);

/**
 * Emits the size variables of one Picker as a class rule plus one media query per breakpoint,
 * so a responsive `itemHeight`, `itemWidth` or `visibleItems` resolves in CSS (correct on the first paint,
 * no re-render on resize). `--picker-height` is derived from them in `Picker.module.css`.
 * Memoised: the Picker re-renders on every frame of a drag, its size props do not change.
 */
export const PickerMediaVariables = React.memo(function PickerMediaVariables({
  itemHeight,
  itemWidth,
  visibleItems,
  selector,
}: PickerMediaVariablesProps) {
  const theme = useMantineTheme();

  const entries: [
    CssVariable,
    StyleProp<number> | undefined,
    (v?: number) => string | undefined,
  ][] = [
    ['--picker-item-height', itemHeight, toPx],
    ['--picker-item-width', itemWidth, toPx],
    ['--picker-visible-items', visibleItems, toUnitless],
  ];

  const baseStyles: Record<string, string | undefined> = filterProps(
    Object.fromEntries(
      entries.map(([name, value, format]) => [name, format(getBaseValue(value) as number)])
    )
  );

  const queries: Record<string, Record<string, string>> = {};
  for (const [name, value, format] of entries) {
    if (typeof value !== 'object' || value === null) {
      continue;
    }
    for (const breakpoint of keys(value)) {
      const css = format((value as Record<string, number | undefined>)[breakpoint]);
      if (breakpoint === 'base' || css === undefined || !(breakpoint in theme.breakpoints)) {
        continue;
      }
      queries[breakpoint] = { ...queries[breakpoint], [name]: css };
    }
  }

  const media = getSortedBreakpoints(keys(queries), theme.breakpoints).map((breakpoint) => ({
    query: `(min-width: ${theme.breakpoints[breakpoint.value as MantineBreakpoint]})`,
    styles: queries[breakpoint.value],
  }));

  return <InlineStyles styles={baseStyles} media={media} selector={selector} />;
});
