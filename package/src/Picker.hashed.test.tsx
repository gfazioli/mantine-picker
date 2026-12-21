import { render } from '@mantine-tests/core';
import React from 'react';
import { Picker } from './Picker';

// The build hashes every CSS module class; identity-obj-proxy would hand back the bare names, so a
// literal className that matches nothing in the built CSS would pass unnoticed. Here every class
// comes back hashed, as in the published package.
jest.mock(
  './Picker.module.css',
  () =>
    new Proxy(
      {},
      { get: (_target, key) => (key === '__esModule' ? false : `me-hashed-${String(key)}`) }
    )
);

describe('Picker with hashed CSS module classes', () => {
  it.each([false, true])(
    'hides label, description and keyboardHint with the module class (unstyled: %s)',
    (unstyled) => {
      // createElement, not JSX: with a jest.mock in the file, the transform drops a React import
      // that only JSX uses, and no imported name may appear in a type. The cast sets the
      // polymorphic component's element aside.
      const { container } = render(
        React.createElement(Picker as unknown as (props: Record<string, unknown>) => null, {
          id: 'p',
          data: ['a', 'b', 'c'],
          label: 'Hour',
          description: 'Pick an hour',
          keyboardHint: 'Use the arrow keys',
          unstyled,
        })
      );
      const root = container.querySelector<HTMLElement>('[role="group"]')!;
      for (const suffix of ['label', 'description', 'hint']) {
        const element = container.querySelector<HTMLElement>(`#p-${suffix}`);
        expect(element).not.toBeNull();
        expect(element).toHaveClass(Picker.classes['sr-only']);
      }
      expect(root).toHaveAttribute('aria-labelledby', 'p-label');
      expect(root).toHaveAttribute('aria-describedby', 'p-description p-hint');
    }
  );
});
