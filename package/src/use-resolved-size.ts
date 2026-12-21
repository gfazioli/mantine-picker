import { getBaseValue, keys, useMantineTheme, type StyleProp } from '@mantine/core';
import { useIsomorphicEffect } from '@mantine/hooks';
import { useState } from 'react';

/**
 * The number a size prop resolves to on screen right now, for the code that needs it in JS
 * (drag and wheel distances, the 3D curve, how many items to render).
 *
 * A plain number is returned as is: no listener, no extra render. A breakpoint object is
 * resolved by `PickerMediaVariables` in CSS; this hook reads the resulting custom property
 * from the root after mount and again only when one of the object's breakpoints starts or stops
 * matching, so it re-renders at a breakpoint crossing, never on every resize.
 */
export function useResolvedSize(
  ref: React.RefObject<HTMLElement | null>,
  value: StyleProp<number> | undefined,
  cssVariable: string,
  fallback: number
): number {
  const theme = useMantineTheme();
  const base = getBaseValue(value);
  const baseNumber = typeof base === 'number' ? base : fallback;
  const responsive = typeof value === 'object' && value !== null;
  const [resolved, setResolved] = useState(baseNumber);

  // Breakpoints that can change the value, as a stable string for the effect's dependencies.
  const breakpoints = responsive
    ? keys(value)
        .filter((bp) => bp !== 'base' && bp in theme.breakpoints)
        .map((bp) => theme.breakpoints[bp as keyof typeof theme.breakpoints])
        .join('|')
    : '';
  const valueKey = responsive ? JSON.stringify(value) : '';

  useIsomorphicEffect(() => {
    const element = ref.current;
    if (!responsive || !element || typeof window === 'undefined') {
      return undefined;
    }

    const read = () => {
      const parsed = parseFloat(getComputedStyle(element).getPropertyValue(cssVariable));
      setResolved(Number.isFinite(parsed) && parsed > 0 ? parsed : baseNumber);
    };
    read();

    const lists = breakpoints
      .split('|')
      .filter(Boolean)
      .map((size) => window.matchMedia(`(min-width: ${size})`));
    lists.forEach((list) => list.addEventListener('change', read));
    return () => lists.forEach((list) => list.removeEventListener('change', read));
  }, [responsive, breakpoints, valueKey, cssVariable, baseNumber]);

  return responsive ? resolved : baseNumber;
}
