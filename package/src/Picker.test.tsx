import { render } from '@mantine-tests/core';
import { act, fireEvent } from '@testing-library/react';
import React from 'react';
import { Picker, type PickerProps } from './Picker';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const sampleData = ['Apple', 'Banana', 'Cherry', 'Date', 'Elderberry'];

// The CSS that PickerMediaVariables injects through InlineStyles.
const inlineStyles = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('style'))
    .map((style) => style.textContent ?? '')
    .filter((css) => css.includes('--picker-'))
    .join('\n')
    .replace(/:\s*/g, ': ');

describe('Picker', () => {
  it('renders without crashing', () => {
    const { container } = render(<Picker data={sampleData} />);
    expect(container).toBeTruthy();
  });

  it('renders with empty data', () => {
    const { container } = render(<Picker data={[]} />);
    expect(container).toBeTruthy();
  });

  it('renders container for items', () => {
    const { container } = render(<Picker data={sampleData} />);
    expect(container.querySelector('[role="listbox"]')).toBeTruthy();
  });

  it('forwards ref', () => {
    const ref = React.createRef<HTMLDivElement>();
    render(<Picker data={sampleData} ref={ref} />);
    expect(ref.current).toBeInstanceOf(HTMLDivElement);
  });

  it('supports perspective prop as CSS variable', () => {
    const { container } = render(<Picker data={[]} perspective={500} />);
    expect(container.querySelector('.mantine-Picker-root')).toHaveStyle({
      '--picker-perspective': '500px',
    });
  });

  it('renders data-disabled attribute when disabled', () => {
    const { container } = render(<Picker data={sampleData} disabled />);
    expect(container.querySelector('[data-disabled]')).toBeTruthy();
  });

  it('does not render data-disabled when not disabled', () => {
    const { container } = render(<Picker data={sampleData} />);
    expect(container.querySelector('[data-disabled]')).toBeNull();
  });

  it('renders data-readonly attribute when readOnly', () => {
    const { container } = render(<Picker data={sampleData} readOnly />);
    expect(container.querySelector('[data-readonly]')).toBeTruthy();
  });

  it('renders highlight by default (withHighlight=true)', () => {
    const { container } = render(<Picker data={sampleData} />);
    expect(container.querySelector('.highlight')).toBeTruthy();
  });

  it('does not render highlight when withHighlight=false', () => {
    const { container } = render(<Picker data={sampleData} withHighlight={false} />);
    expect(container.querySelector('.highlight')).toBeNull();
  });

  it('renders dividers by default (withDividers=true)', () => {
    const { container } = render(<Picker data={sampleData} />);
    expect(container.querySelector('.dividers')).toBeTruthy();
  });

  it('does not render dividers when withDividers=false', () => {
    const { container } = render(<Picker data={sampleData} withDividers={false} />);
    expect(container.querySelector('.dividers')).toBeNull();
  });

  it('renders data-3d attribute when enable3D is true (default)', () => {
    const { container } = render(<Picker data={sampleData} />);
    expect(container.querySelector('[data-3d]')).toBeTruthy();
  });

  it('does not render data-3d when enable3D is false', () => {
    const { container } = render(<Picker data={sampleData} enable3D={false} />);
    expect(container.querySelector('[data-3d]')).toBeNull();
  });

  it('renders left section', () => {
    const { getByText } = render(<Picker data={sampleData} leftSection={<span>Left</span>} />);
    expect(getByText('Left')).toBeTruthy();
  });

  it('renders right section', () => {
    const { getByText } = render(<Picker data={sampleData} rightSection={<span>Right</span>} />);
    expect(getByText('Right')).toBeTruthy();
  });

  it('sets itemHeight CSS variable', () => {
    const { container } = render(<Picker data={sampleData} itemHeight={50} />);
    expect(inlineStyles(container)).toContain('--picker-item-height: 50px');
  });

  it('emits itemHeight and visibleItems for the CSS height calc', () => {
    const { container } = render(<Picker data={sampleData} itemHeight={40} visibleItems={5} />);
    const css = inlineStyles(container);
    expect(css).toContain('--picker-item-height: 40px');
    expect(css).toContain('--picker-visible-items: 5');
    // The root carries the class the emitted rule targets.
    const selector = css.match(/(\.[\w-]+)\s*\{/)?.[1];
    expect(selector).toBeTruthy();
    expect(container.querySelector(`.mantine-Picker-root${selector}`)).toBeTruthy();
  });

  it('renders with numeric data', () => {
    const { container } = render(<Picker data={[1, 2, 3, 4, 5]} />);
    expect(container.querySelector('.mantine-Picker-root')).toBeTruthy();
  });

  it('renders mask when withMask is true', () => {
    const { container } = render(<Picker data={sampleData} withMask />);
    expect(container.querySelector('.mask')).toBeTruthy();
  });

  it('does not render mask by default (withMask=false)', () => {
    const { container } = render(<Picker data={sampleData} />);
    expect(container.querySelector('.mask')).toBeNull();
  });

  // Regression tests for #24 (loop toggle) and #23 (findBestPathToValue useCallback).
  // The bugs were stale closures inside the loop-change and value-change effects.
  // These tests exercise both effect paths to lock in the corrected dependency model.
  describe('loop toggle (#24)', () => {
    it('does not call onChange spuriously when toggling loop with a valid value', () => {
      const onChange = jest.fn();
      const { rerender } = render(
        <Picker data={sampleData} value="Cherry" loop onChange={onChange} />
      );
      onChange.mockClear();

      rerender(<Picker data={sampleData} value="Cherry" loop={false} onChange={onChange} />);

      expect(onChange).not.toHaveBeenCalled();
    });

    it('preserves the selected value when toggling loop=true → loop=false at index 0', () => {
      const { rerender, container } = render(<Picker data={sampleData} value="Apple" loop />);
      rerender(<Picker data={sampleData} value="Apple" loop={false} />);

      expect(container.querySelector('[role="listbox"]')).toBeTruthy();
      expect(container).toHaveTextContent('Apple');
    });

    it('preserves the selected value when toggling loop=true → loop=false at last index', () => {
      const { rerender, container } = render(<Picker data={sampleData} value="Elderberry" loop />);
      rerender(<Picker data={sampleData} value="Elderberry" loop={false} />);

      expect(container).toHaveTextContent('Elderberry');
    });

    it('survives multiple loop toggles without crashing', () => {
      const onChange = jest.fn();
      const { rerender, container } = render(
        <Picker data={sampleData} value="Cherry" loop onChange={onChange} />
      );

      rerender(<Picker data={sampleData} value="Cherry" loop={false} onChange={onChange} />);
      rerender(<Picker data={sampleData} value="Cherry" loop onChange={onChange} />);
      rerender(<Picker data={sampleData} value="Cherry" loop={false} onChange={onChange} />);

      expect(container.querySelector('[role="listbox"]')).toBeTruthy();
      expect(container).toHaveTextContent('Cherry');
    });
  });

  describe('scroll lifecycle callbacks (#15)', () => {
    it('does not fire onScrollStart or onScrollEnd on initial mount (idle state)', () => {
      const onScrollStart = jest.fn();
      const onScrollEnd = jest.fn();
      render(
        <Picker
          data={sampleData}
          value="Cherry"
          onScrollStart={onScrollStart}
          onScrollEnd={onScrollEnd}
        />
      );

      expect(onScrollStart).not.toHaveBeenCalled();
      expect(onScrollEnd).not.toHaveBeenCalled();
    });

    it('accepts the callbacks without crashing across value transitions', () => {
      const onScrollStart = jest.fn();
      const onScrollEnd = jest.fn();
      const { rerender, container } = render(
        <Picker
          data={sampleData}
          value="Apple"
          animate={false}
          onScrollStart={onScrollStart}
          onScrollEnd={onScrollEnd}
        />
      );

      rerender(
        <Picker
          data={sampleData}
          value="Date"
          animate={false}
          onScrollStart={onScrollStart}
          onScrollEnd={onScrollEnd}
        />
      );

      expect(container.querySelector('[role="listbox"]')).toBeTruthy();
    });

    // By onScrollEnd, onChange has reported the item the wheel settled on, however it got there.
    it.each(['key', 'wheel', 'drag'])('reports the item before onScrollEnd after a %s', (input) => {
      jest.useFakeTimers();
      const log: unknown[] = [];
      const { container } = render(
        <Picker
          data={sampleData}
          defaultValue="Cherry"
          loop={false}
          onChange={(next) => log.push(next)}
          onScrollEnd={() => log.push('end')}
        />
      );
      const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
      if (input === 'key') {
        fireEvent.keyDown(listbox, { key: 'ArrowDown' });
      } else if (input === 'wheel') {
        for (let step = 0; step < 5; step++) {
          fireEvent.wheel(listbox, { deltaY: 100 });
        }
      } else {
        fireEvent.mouseDown(listbox, { clientY: 100 });
        fireEvent.mouseMove(window, { clientY: 60 });
        act(() => {
          jest.advanceTimersByTime(100);
        });
        fireEvent.mouseUp(window, { clientY: 60 });
      }
      act(() => {
        jest.advanceTimersByTime(2000);
      });
      jest.useRealTimers();
      expect(log).toEqual(['Date', 'end']);
    });
  });

  describe('hapticFeedback (#26)', () => {
    let vibrate: jest.Mock;
    const nav = navigator as { vibrate?: unknown };
    let originalVibrate: unknown;

    beforeEach(() => {
      originalVibrate = nav.vibrate;
      vibrate = jest.fn().mockReturnValue(true);
      nav.vibrate = vibrate;
    });

    afterEach(() => {
      if (originalVibrate === undefined) {
        delete nav.vibrate;
      } else {
        nav.vibrate = originalVibrate;
      }
    });

    // Wrapper that keeps the Picker mounted across value changes so the internal
    // ref-based "previous value" tracking persists. Using rerender() with the
    // mantine-tests render helper resets refs because the wrapper recreates the tree.
    function HapticHarness({
      initial,
      hapticFeedback,
    }: {
      initial: string;
      hapticFeedback?: boolean | number;
    }) {
      const [v, setV] = React.useState(initial);
      return (
        <>
          <Picker data={sampleData} value={v} animate={false} hapticFeedback={hapticFeedback} />
          <button data-testid="change" type="button" onClick={() => setV('Date')} />
          <button data-testid="change-cherry" type="button" onClick={() => setV('Cherry')} />
        </>
      );
    }

    it('does not vibrate on initial mount', () => {
      render(<Picker data={sampleData} value="Cherry" hapticFeedback />);
      expect(vibrate).not.toHaveBeenCalled();
    });

    it('vibrates with default 15ms when selected value changes', () => {
      const { getByTestId } = render(<HapticHarness initial="Apple" hapticFeedback />);
      expect(vibrate).not.toHaveBeenCalled();

      act(() => {
        getByTestId('change').click();
      });
      expect(vibrate).toHaveBeenCalledWith(15);
    });

    it('vibrates with the provided duration when hapticFeedback is a number', () => {
      const { getByTestId } = render(<HapticHarness initial="Apple" hapticFeedback={40} />);
      act(() => {
        getByTestId('change-cherry').click();
      });
      expect(vibrate).toHaveBeenCalledWith(40);
    });

    it('does not vibrate when hapticFeedback is omitted', () => {
      const { getByTestId } = render(<HapticHarness initial="Apple" />);
      act(() => {
        getByTestId('change').click();
      });
      expect(vibrate).not.toHaveBeenCalled();
    });

    it('does not vibrate when hapticFeedback is false', () => {
      const { getByTestId } = render(<HapticHarness initial="Apple" hapticFeedback={false} />);
      act(() => {
        getByTestId('change').click();
      });
      expect(vibrate).not.toHaveBeenCalled();
    });
  });

  describe('uncontrolled mode (#16)', () => {
    const selectedText = (container: HTMLElement) =>
      container.querySelector('[data-selected]')?.textContent;

    it('renders the defaultValue as initial selection', () => {
      const { container } = render(<Picker data={sampleData} defaultValue="Cherry" />);
      expect(selectedText(container)).toBe('Cherry');
    });

    it('controlled value takes precedence over defaultValue', () => {
      const { container } = render(<Picker data={sampleData} value="Date" defaultValue="Cherry" />);
      expect(selectedText(container)).toBe('Date');
    });

    it('falls back to data[0] when neither value nor defaultValue is provided', () => {
      const { container } = render(<Picker data={sampleData} />);
      expect(selectedText(container)).toBe('Apple');
    });
  });

  describe('value change effect (#23)', () => {
    it('renders correctly after a controlled value change', () => {
      const { rerender, container } = render(
        <Picker data={sampleData} value="Apple" animate={false} />
      );
      expect(container).toHaveTextContent('Apple');

      rerender(<Picker data={sampleData} value="Date" animate={false} />);

      expect(container).toHaveTextContent('Date');
    });

    it('reacts to value changes both with loop enabled and disabled', () => {
      const { rerender, container } = render(
        <Picker data={sampleData} value="Apple" loop animate={false} />
      );
      rerender(<Picker data={sampleData} value="Cherry" loop animate={false} />);
      expect(container).toHaveTextContent('Cherry');

      rerender(<Picker data={sampleData} value="Elderberry" loop={false} animate={false} />);
      expect(container).toHaveTextContent('Elderberry');
    });

    it('follows a first controlled value set during the first wheel step', () => {
      jest.useFakeTimers();
      const frame = () =>
        act(() => {
          jest.advanceTimersByTime(16);
        });
      const onChange = jest.fn();
      function Harness() {
        const [value, setValue] = React.useState<string | undefined>(undefined);
        return (
          <>
            <Picker data={['A', 'B', 'C', 'D', 'E']} value={value} onChange={onChange} />
            <button type="button" onClick={() => setValue('D')}>
              set
            </button>
          </>
        );
      }
      try {
        const { container, getByRole } = render(<Harness />);
        const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
        fireEvent.wheel(listbox, { deltaY: 500 });
        frame();
        fireEvent.click(getByRole('button', { name: 'set' }));
        for (let i = 0; i < 120; i++) {
          frame();
        }
        expect(listbox.querySelector('[data-selected]')).toHaveTextContent('D');
        expect(onChange).not.toHaveBeenLastCalledWith('B');
      } finally {
        jest.useRealTimers();
      }
    });
  });

  describe('onChange only on a change (#78)', () => {
    const frames = (count: number) => {
      for (let i = 0; i < count; i++) {
        act(() => {
          jest.advanceTimersByTime(16);
        });
      }
    };
    // A slow drag of a quarter item: no momentum, it falls back to the item it started on.
    const shortDrag = (listbox: HTMLElement) => {
      fireEvent.mouseDown(listbox, { clientY: 100 });
      for (let step = 1; step <= 10; step++) {
        act(() => {
          jest.advanceTimersByTime(100);
        });
        fireEvent.mouseMove(window, { clientY: 100 - step });
      }
      fireEvent.mouseUp(window);
      frames(60);
    };

    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('stays silent when a short drag falls back to the same item', () => {
      const onChange = jest.fn();
      const { container } = render(
        <Picker data={sampleData} defaultValue="Cherry" onChange={onChange} />
      );
      const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
      shortDrag(listbox);
      expect(listbox.querySelector('[data-selected]')).toHaveTextContent('Cherry');
      expect(onChange).not.toHaveBeenCalled();
    });

    it('tells a controlled parent that kept its value about the next try too', () => {
      const onChange = jest.fn();
      const { container } = render(
        <Picker data={sampleData} value="Cherry" onChange={onChange} loop={false} />
      );
      const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
      fireEvent.keyDown(listbox, { key: 'ArrowDown' });
      frames(60);
      fireEvent.keyDown(listbox, { key: 'ArrowUp' });
      frames(60);
      fireEvent.keyDown(listbox, { key: 'ArrowDown' });
      frames(60);
      // The parent keeps Cherry, so the wheel goes back to it after each try: every try is
      // announced, the way back is not.
      expect(onChange.mock.calls).toEqual([['Date'], ['Banana'], ['Date']]);
      expect(listbox.querySelector('[data-selected]')).toHaveTextContent('Cherry');
    });
  });

  describe('data replaced under the value (#71)', () => {
    const cities: Record<string, string[]> = {
      Italy: ['Rome', 'Milan', 'Naples', 'Turin', 'Palermo'],
      France: ['Paris', 'Lyon', 'Marseille', 'Toulouse'],
    };
    const selected = (listbox: HTMLElement) =>
      listbox.querySelector('[data-selected]')?.textContent ?? null;

    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    // An uncontrolled group with linked columns: the city column's data follows the country.
    const linked = (city: string, loop = false) => {
      const onChange = jest.fn();
      function Linked() {
        const [country, setCountry] = React.useState('Italy');
        return (
          <Picker.Group
            loop={loop}
            defaultValue={{ country: 'Italy', city }}
            onChange={(next) => {
              onChange(next);
              setCountry(String(next.country));
            }}
          >
            <Picker name="country" data={Object.keys(cities)} />
            <Picker name="city" data={cities[country]} />
          </Picker.Group>
        );
      }
      const { container } = render(<Linked />);
      const [countryBox, cityBox] = Array.from(
        container.querySelectorAll<HTMLElement>('[role="listbox"]')
      );
      fireEvent.keyDown(countryBox, { key: 'ArrowDown' });
      act(() => {
        jest.advanceTimersByTime(1000);
      });
      return { onChange, cityBox };
    };

    it('snaps to the last item when the value was past the end of the new data', () => {
      const { onChange, cityBox } = linked('Palermo');
      expect(selected(cityBox)).toBe('Toulouse');
      expect(onChange).toHaveBeenLastCalledWith({ country: 'France', city: 'Toulouse' });
    });

    it.each([false, true])(
      'takes the item on screen when the value left the data (loop: %s)',
      (loop) => {
        const { onChange, cityBox } = linked('Rome', loop);
        expect(selected(cityBox)).toBe('Paris');
        expect(onChange).toHaveBeenLastCalledWith({ country: 'France', city: 'Paris' });
        expect(onChange).toHaveBeenCalledTimes(2);
      }
    );

    it('takes the item on screen of a looping wheel past the end of the new data', () => {
      // Palermo was the fifth city: the fifth place on a ring of four is the first city.
      const { onChange, cityBox } = linked('Palermo', true);
      expect(selected(cityBox)).toBe('Paris');
      expect(onChange).toHaveBeenLastCalledWith({ country: 'France', city: 'Paris' });
    });

    // The data arrives after the value, or comes back in another order.
    it.each([
      [false, [], 'Naples'],
      [true, [], 'Naples'],
      [false, cities.Italy, 'Milan'],
      [true, cities.Italy, 'Milan'],
    ])('shows the value in its new data (loop: %s, from %j)', (loop, from, value) => {
      const onChange = jest.fn();
      function Replaced() {
        const [data, setData] = React.useState<string[]>(from);
        return (
          <>
            <Picker data={data} defaultValue={value} loop={loop} onChange={onChange} />
            <button type="button" onClick={() => setData([...cities.Italy].reverse())}>
              replace
            </button>
          </>
        );
      }
      const { container, getByRole } = render(<Replaced />);
      fireEvent.click(getByRole('button', { name: 'replace' }));
      act(() => {
        jest.advanceTimersByTime(1000);
      });
      expect(selected(container.querySelector<HTMLElement>('[role="listbox"]')!)).toBe(value);
      expect(onChange).not.toHaveBeenCalled();
    });

    // Data built in the parent's render is new on every render, so a controlled value always
    // changes with new data: the wheel turns to it, as it does with the same data.
    it('turns to a controlled value that changes with new data in the same render', () => {
      jest.useFakeTimers();
      const onChange = jest.fn();
      function Inline() {
        const [value, setValue] = React.useState('Apple');
        return (
          <>
            <Picker data={[...sampleData]} value={value} onChange={onChange} />
            <button type="button" onClick={() => setValue('Cherry')}>
              cherry
            </button>
          </>
        );
      }
      const { container, getByRole } = render(<Inline />);
      const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
      fireEvent.click(getByRole('button', { name: 'cherry' }));
      expect(selected(listbox)).toBe('Apple');
      act(() => {
        jest.advanceTimersByTime(1000);
      });
      jest.useRealTimers();
      expect(selected(listbox)).toBe('Cherry');
      expect(onChange).not.toHaveBeenCalled();
    });

    // Data that shrinks while a key step runs toward its end: the step ends on the new last item,
    // not past it on an empty wheel.
    it('ends a step on the new last item when data shrinks under it', () => {
      jest.useFakeTimers();
      const onChange = jest.fn();
      const ten = Array.from({ length: 10 }, (_, i) => i);
      let shrink = () => {};
      function Shrinking() {
        const [data, setData] = React.useState(ten);
        shrink = () => setData(ten.slice(0, 6));
        return <Picker data={data} loop={false} defaultValue={0} onChange={onChange} />;
      }
      const { container } = render(<Shrinking />);
      const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
      fireEvent.keyDown(listbox, { key: 'End' });
      act(() => {
        jest.advanceTimersByTime(32);
      });
      act(() => shrink());
      act(() => {
        jest.advanceTimersByTime(1000);
      });
      jest.useRealTimers();
      expect(selected(listbox)).toBe('5');
      expect(onChange.mock.calls).toEqual([[5]]);
    });

    // A parent that re-renders when a glide ends (onScrollEnd sets state) with a data array built
    // in its render, as the scroll events demo does: the glide still reports where it landed.
    it.each([true, false])(
      'lets a glide report its item when the parent re-renders at its end (loop: %s)',
      (loop) => {
        const onChange = jest.fn();
        function Demo() {
          const [, setEnds] = React.useState(0);
          return (
            <Picker
              data={Array.from({ length: 60 }, (_, i) => i)}
              loop={loop}
              defaultValue={10}
              onChange={onChange}
              onScrollEnd={() => setEnds((n) => n + 1)}
            />
          );
        }
        const { container } = render(<Demo />);
        const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
        const frame = () =>
          act(() => {
            jest.advanceTimersByTime(16);
          });
        fireEvent.mouseDown(listbox, { clientY: 300 });
        for (let step = 1; step <= 4; step++) {
          frame();
          fireEvent.mouseMove(window, { clientY: 300 - step * 60 });
        }
        fireEvent.mouseUp(window);
        for (let f = 0; f < 400; f++) {
          frame();
        }
        const landed = Number(selected(listbox));
        expect(landed).toBeGreaterThan(20);
        expect(onChange.mock.calls).toEqual([[landed]]);
      }
    );

    // A parent that re-renders between the glide's last frame and its report (a timer, another
    // input) with a data array built in its render: the wheel is still moving until the report,
    // so the data effect leaves it where the glide put it, and the report names that item.
    it.each([true, false])(
      'lets a glide report its item when data changes before the report (loop: %s)',
      (loop) => {
        jest.useFakeTimers();
        const onChange = jest.fn();
        let rerender = () => {};
        function Inline() {
          const [, setTicks] = React.useState(0);
          rerender = () => setTicks((n) => n + 1);
          return (
            <Picker
              data={Array.from({ length: 60 }, (_, i) => i)}
              loop={loop}
              defaultValue={10}
              onChange={onChange}
            />
          );
        }
        const { container } = render(<Inline />);
        const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
        const frame = () =>
          act(() => {
            jest.advanceTimersByTime(16);
          });
        fireEvent.mouseDown(listbox, { clientY: 300 });
        for (let step = 1; step <= 4; step++) {
          frame();
          fireEvent.mouseMove(window, { clientY: 300 - step * 60 });
        }
        fireEvent.mouseUp(window);
        frame();
        expect(listbox.hasAttribute('data-momentum')).toBe(true);
        for (let f = 0; f < 400 && listbox.hasAttribute('data-momentum'); f++) {
          frame();
        }
        expect(onChange).not.toHaveBeenCalled();
        act(() => rerender());
        for (let f = 0; f < 60; f++) {
          frame();
        }
        jest.useRealTimers();
        const landed = Number(selected(listbox));
        expect(landed).toBeGreaterThan(20);
        expect(onChange.mock.calls).toEqual([[landed]]);
      }
    );

    // Data shortened between the glide's last frame and its report (a timer, another input): the
    // report keeps the wheel on the data, as the glide's frames do.
    it('keeps the wheel on an item when data shortens between a glide and its report', () => {
      jest.useFakeTimers();
      const onChange = jest.fn();
      let shorten = () => {};
      function Shortened() {
        const [data, setData] = React.useState(Array.from({ length: 60 }, (_, i) => i));
        shorten = () => setData(Array.from({ length: 10 }, (_, i) => i));
        return <Picker data={data} defaultValue={10} loop={false} onChange={onChange} />;
      }
      const { container } = render(<Shortened />);
      const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
      const frame = () =>
        act(() => {
          jest.advanceTimersByTime(16);
        });
      fireEvent.mouseDown(listbox, { clientY: 300 });
      for (let step = 1; step <= 4; step++) {
        frame();
        fireEvent.mouseMove(window, { clientY: 300 - step * 60 });
      }
      fireEvent.mouseUp(window);
      frame();
      expect(listbox.hasAttribute('data-momentum')).toBe(true);
      for (let f = 0; f < 400 && listbox.hasAttribute('data-momentum'); f++) {
        frame();
      }
      expect(onChange).not.toHaveBeenCalled();
      act(() => shorten());
      for (let f = 0; f < 60; f++) {
        frame();
      }
      jest.useRealTimers();
      expect(onChange).toHaveBeenLastCalledWith(9);
      expect(selected(listbox)).toBe('9');
    });

    // Once the glide has reported, the wheel is at rest again: data shortened later moves it.
    it('moves a wheel that a glide left past the end of data shortened later', () => {
      jest.useFakeTimers();
      const onChange = jest.fn();
      let shorten = () => {};
      function Later() {
        const [data, setData] = React.useState(Array.from({ length: 60 }, (_, i) => i));
        shorten = () => setData(Array.from({ length: 10 }, (_, i) => i));
        return <Picker data={data} defaultValue={10} loop={false} onChange={onChange} />;
      }
      const { container } = render(<Later />);
      const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
      const frame = () =>
        act(() => {
          jest.advanceTimersByTime(16);
        });
      fireEvent.mouseDown(listbox, { clientY: 300 });
      for (let step = 1; step <= 4; step++) {
        frame();
        fireEvent.mouseMove(window, { clientY: 300 - step * 60 });
      }
      fireEvent.mouseUp(window);
      for (let f = 0; f < 400; f++) {
        frame();
      }
      expect(Number(selected(listbox))).toBeGreaterThan(20);
      act(() => shorten());
      jest.useRealTimers();
      expect(selected(listbox)).toBe('9');
      expect(onChange).toHaveBeenLastCalledWith(9);
    });

    it('keeps a single item on screen with the default loop', () => {
      const onChange = jest.fn();
      const { container } = render(<Picker data={['Only']} onChange={onChange} />);
      const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
      for (const key of ['ArrowDown', 'ArrowUp', 'PageDown']) {
        fireEvent.keyDown(listbox, { key });
        act(() => {
          jest.advanceTimersByTime(1000);
        });
        expect(selected(listbox)).toBe('Only');
      }
      expect(onChange).not.toHaveBeenCalled();
    });
  });

  describe('momentum', () => {
    const data = Array.from({ length: 60 }, (_, i) => i);
    const frame = () =>
      act(() => {
        jest.advanceTimersByTime(16);
      });

    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    // A 240 px upward drag in four 60 px steps, one per frame, then release (after a pause, if
    // any): where does it land, and how long after the release does the wheel come to rest?
    const flick = (strict: boolean, pause = 0) => {
      const onChange = jest.fn();
      let restedAt = 0;
      const picker = (
        <Picker
          data={data}
          loop={false}
          onChange={onChange}
          onScrollEnd={() => {
            restedAt = performance.now();
          }}
        />
      );
      const { container, unmount } = render(
        strict ? <React.StrictMode>{picker}</React.StrictMode> : picker
      );
      const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
      fireEvent.mouseDown(listbox, { clientY: 300 });
      for (let step = 1; step <= 4; step++) {
        frame();
        fireEvent.mouseMove(window, { clientY: 300 - step * 60 });
      }
      act(() => {
        jest.advanceTimersByTime(pause);
      });
      const releasedAt = performance.now();
      fireEvent.mouseUp(window);
      for (let f = 0; f < 300; f++) {
        frame();
      }
      const landed = Number(listbox.querySelector('[data-selected]')?.textContent);
      const calls = onChange.mock.calls.map(([value]) => value);
      unmount();
      return { landed, calls, glide: restedAt - releasedAt };
    };

    // Animation frames every `ms` milliseconds instead of the fake timers' 16.
    const atFrameInterval = <T,>(ms: number, run: () => T): T => {
      const { requestAnimationFrame, cancelAnimationFrame } = window;
      window.requestAnimationFrame = (callback) =>
        window.setTimeout(() => callback(performance.now()), ms) as unknown as number;
      window.cancelAnimationFrame = (handle) => window.clearTimeout(handle);
      try {
        return run();
      } finally {
        Object.assign(window, { requestAnimationFrame, cancelAnimationFrame });
      }
    };

    it('leaves no momentum when the pointer stopped before the release (#77)', () => {
      // 240 px is six items: the wheel stays on the item under the pointer.
      expect(flick(false, 500)).toMatchObject({ landed: 6, calls: [6] });
    });

    // Frames every 8, 16 and 33 ms: about 120, 60 and 30 Hz.
    it('glides as far and as long at any frame rate (#77)', () => {
      const [fast, normal, slow] = [8, 16, 33].map((ms) => atFrameInterval(ms, () => flick(false)));
      expect(normal.landed).toBeGreaterThan(20);
      for (const run of [fast, slow]) {
        expect(Math.abs(run.landed - normal.landed)).toBeLessThanOrEqual(1);
        // Within a tenth of the glide: the frame the wheel stops on is a frame of its own rate.
        expect(Math.abs(run.glide - normal.glide)).toBeLessThanOrEqual(normal.glide / 10);
      }
    });

    it('glides on under React.StrictMode as without it (#72)', () => {
      const plain = flick(false);
      const strict = flick(true);
      expect(plain.landed).toBeGreaterThan(20);
      expect(strict).toEqual(plain);
    });
  });

  describe('input during an animation (#75)', () => {
    const selected = (listbox: HTMLElement) =>
      listbox.querySelector('[data-selected]')?.textContent ?? null;
    const wait = (ms: number) =>
      act(() => {
        jest.advanceTimersByTime(ms);
      });
    const settle = () => {
      for (let i = 0; i < 60; i++) {
        wait(16);
      }
    };

    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    // Three presses 20 ms apart, each inside the previous step's animation, on a looping wheel.
    it.each([
      ['ArrowDown', 'i3'],
      ['ArrowUp', 'i17'],
      ['PageDown', 'i15'],
      ['PageUp', 'i5'],
    ])('adds each quick %s to the step under way', (key, landing) => {
      const onChange = jest.fn();
      const data = Array.from({ length: 20 }, (_, i) => `i${i}`);
      const { container } = render(<Picker data={data} onChange={onChange} />);
      const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
      for (let press = 0; press < 3; press++) {
        fireEvent.keyDown(listbox, { key });
        wait(20);
      }
      settle();
      expect(selected(listbox)).toBe(landing);
      expect(onChange.mock.calls).toEqual([[landing]]);
    });

    it('follows a controlled value that changes mid-animation', () => {
      const onChange = jest.fn();
      function Controlled() {
        const [value, setValue] = React.useState('Apple');
        return (
          <>
            <Picker data={sampleData} value={value} onChange={onChange} loop={false} />
            <button type="button" onClick={() => setValue('Banana')}>
              b
            </button>
            <button type="button" onClick={() => setValue('Date')}>
              d
            </button>
          </>
        );
      }
      const { container, getByRole } = render(<Controlled />);
      const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
      fireEvent.click(getByRole('button', { name: 'b' }));
      wait(50);
      fireEvent.click(getByRole('button', { name: 'd' }));
      settle();
      expect(selected(listbox)).toBe('Date');
      expect(onChange).not.toHaveBeenCalled();
    });

    // Without animate, a controlled value set while the wheel moves is shown at once, and the
    // motion stops there: it does not go on to its own item and report it.
    it.each(['a key step', 'a glide'])(
      'stops %s for a controlled value with animate off',
      (motion) => {
        const onChange = jest.fn();
        const data = Array.from({ length: 60 }, (_, i) => i);
        let setValue: (value: number) => void = () => {};
        function Controlled() {
          const [value, set] = React.useState(10);
          setValue = set;
          return (
            <Picker
              data={data}
              loop={false}
              animate={false}
              value={value}
              onChange={(next) => {
                onChange(next);
                set(next as number);
              }}
            />
          );
        }
        const { container } = render(<Controlled />);
        const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
        if (motion === 'a key step') {
          fireEvent.keyDown(listbox, { key: 'ArrowDown' });
        } else {
          fireEvent.mouseDown(listbox, { clientY: 300 });
          for (let step = 1; step <= 4; step++) {
            wait(16);
            fireEvent.mouseMove(window, { clientY: 300 - step * 60 });
          }
          fireEvent.mouseUp(window, { clientY: 60 });
        }
        wait(32);
        act(() => setValue(5));
        settle();
        settle();
        expect(selected(listbox)).toBe('5');
        expect(onChange).not.toHaveBeenCalled();
      }
    );

    // A fast upward flick from 300 px, released at once: the wheel glides on for twenty items and
    // more. Frame by frame until the glide's last frame, when its report is still to come.
    const flickToGlideEnd = (listbox: HTMLElement) => {
      fireEvent.mouseDown(listbox, { clientY: 300 });
      for (let step = 1; step <= 4; step++) {
        wait(16);
        fireEvent.mouseMove(window, { clientY: 300 - step * 60 });
      }
      fireEvent.mouseUp(window, { clientY: 60 });
      wait(16);
      expect(listbox.hasAttribute('data-momentum')).toBe(true);
      for (let f = 0; f < 400 && listbox.hasAttribute('data-momentum'); f++) {
        wait(16);
      }
    };

    // A value the parent sets between the glide's end and its report (another input, a timer)
    // wins over the report, and the scroll still ends.
    it.each([true, false])(
      'shows a controlled value set before a glide reports (animate: %s)',
      (animate) => {
        const onChange = jest.fn();
        const onScrollEnd = jest.fn();
        const data = Array.from({ length: 60 }, (_, i) => i);
        let setValue: (value: number) => void = () => {};
        function Reset() {
          const [value, set] = React.useState(10);
          setValue = set;
          return (
            <Picker
              data={data}
              loop={false}
              animate={animate}
              value={value}
              onChange={(next) => {
                onChange(next);
                set(next as number);
              }}
              onScrollEnd={onScrollEnd}
            />
          );
        }
        const { container } = render(<Reset />);
        const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
        flickToGlideEnd(listbox);
        act(() => setValue(5));
        settle();
        settle();
        expect(selected(listbox)).toBe('5');
        expect(onChange).not.toHaveBeenCalled();
        expect(onScrollEnd).toHaveBeenCalledTimes(1);
      }
    );

    // onScrollEnd comes after the glide's item is reported: a handler there reads the new value,
    // and a value it sets (a minimum the parent holds) is the last word.
    it.each([true, false])(
      'reports a glide before onScrollEnd, which may set the value (animate: %s)',
      (animate) => {
        const log: unknown[] = [];
        const data = Array.from({ length: 60 }, (_, i) => i);
        function Reset() {
          const [value, setValue] = React.useState(10);
          return (
            <Picker
              data={data}
              loop={false}
              animate={animate}
              value={value}
              onChange={(next) => {
                log.push(next);
                setValue(next as number);
              }}
              onScrollEnd={() => {
                log.push('end');
                setValue(5);
              }}
            />
          );
        }
        const { container } = render(<Reset />);
        const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
        flickToGlideEnd(listbox);
        settle();
        settle();
        // The glide's item, then its end; with animate, the turn to 5 is a scroll of its own.
        expect(log).toEqual(animate ? [log[0], 'end', 'end'] : [log[0], 'end']);
        expect(log[0]).toBeGreaterThan(20);
        expect(selected(listbox)).toBe('5');
      }
    );

    // A popover that closes when the wheel stops: the item the glide ended on reaches the parent
    // before the picker goes, with every column of a group.
    it('reports a glide to a parent that unmounts the picker in onScrollEnd', () => {
      const onChange = jest.fn();
      const data = Array.from({ length: 60 }, (_, i) => i);
      function Popover() {
        const [open, setOpen] = React.useState(true);
        return open ? (
          <Picker
            data={data}
            loop={false}
            defaultValue={10}
            onChange={onChange}
            onScrollEnd={() => setOpen(false)}
          />
        ) : null;
      }
      const { container } = render(<Popover />);
      flickToGlideEnd(container.querySelector<HTMLElement>('[role="listbox"]')!);
      settle();
      expect(container.querySelector('[role="listbox"]')).toBeNull();
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange.mock.calls[0][0]).toBeGreaterThan(20);
    });

    it('reports a glide with every column to a group that unmounts in onScrollEnd', () => {
      const onChange = jest.fn();
      const minutes = Array.from({ length: 60 }, (_, i) => i);
      function Popover() {
        const [open, setOpen] = React.useState(true);
        const [value, setValue] = React.useState<Record<string, unknown>>({ hour: 9, minute: 10 });
        return open ? (
          <Picker.Group
            value={value}
            loop={false}
            onChange={(next) => {
              onChange(next);
              setValue(next);
            }}
          >
            <Picker name="hour" data={[8, 9, 10]} />
            <Picker name="minute" data={minutes} onScrollEnd={() => setOpen(false)} />
          </Picker.Group>
        ) : null;
      }
      const { container } = render(<Popover />);
      const minuteBox = container.querySelectorAll<HTMLElement>('[role="listbox"]')[1];
      flickToGlideEnd(minuteBox);
      settle();
      expect(container.querySelector('[role="listbox"]')).toBeNull();
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange.mock.calls[0][0]).toEqual({ hour: 9, minute: expect.any(Number) });
      expect(onChange.mock.calls[0][0].minute).toBeGreaterThan(20);
    });

    // jsdom lays nothing out: the listbox gets a browser's box, 3 items of 40 px, centre at 60.
    const mount = (props: Partial<PickerProps> = {}) => {
      const onChange = jest.fn();
      const { container } = render(<Picker data={sampleData} onChange={onChange} {...props} />);
      const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
      listbox.getBoundingClientRect = () =>
        ({
          x: 0,
          y: 0,
          top: 0,
          left: 0,
          width: 180,
          height: 120,
          right: 180,
          bottom: 120,
        }) as DOMRect;
      return { onChange, listbox };
    };
    const numbers = Array.from({ length: 60 }, (_, i) => i);
    // A fast upward drag released at once: the wheel glides on for twenty items and more.
    const flick = (listbox: HTMLElement) => {
      fireEvent.mouseDown(listbox, { clientY: 300 });
      for (let step = 1; step <= 4; step++) {
        wait(16);
        fireEvent.mouseMove(window, { clientY: 300 - step * 60 });
      }
      fireEvent.mouseUp(window, { clientY: 60 });
    };
    const centred = (listbox: HTMLElement) =>
      Number(document.getElementById(listbox.getAttribute('aria-activedescendant')!)?.textContent);
    // A drag of `items` items forward, held still long enough to leave no momentum.
    const drag = (listbox: HTMLElement, items: number) => {
      fireEvent.mouseDown(listbox, { clientY: 100 });
      fireEvent.mouseMove(window, { clientY: 100 - items * 40 });
      wait(100);
      fireEvent.mouseUp(window, { clientY: 100 - items * 40 });
    };

    it('stops a glide where a tap catches it, and the tap selects nothing', () => {
      const { onChange, listbox } = mount({ id: 'g', data: numbers, loop: false });
      flick(listbox);
      wait(100);
      const caught = centred(listbox);
      expect(caught).toBeGreaterThan(0);
      // The tap lands one item below the centre: catching the wheel does not select that item.
      fireEvent.mouseDown(listbox, { clientY: 100 });
      fireEvent.mouseUp(window, { clientY: 100 });
      settle();
      expect(Number(selected(listbox))).toBe(caught);
      expect(onChange.mock.calls).toEqual([[caught]]);
    });

    // A key past the edge in the frame between a glide's end and its report: the key has nowhere
    // to go, and the glide still reports the item it ended on.
    it('reports the item a flick ended on when a key past the edge follows within a frame', () => {
      const { onChange, listbox } = mount({ data: numbers, defaultValue: 50, loop: false });
      fireEvent.mouseDown(listbox, { clientY: 300 });
      for (let step = 1; step <= 4; step++) {
        wait(16);
        fireEvent.mouseMove(window, { clientY: 300 - step * 60 });
      }
      fireEvent.mouseUp(window);
      wait(48);
      fireEvent.keyDown(listbox, { key: 'ArrowDown' });
      settle();
      settle();
      expect(selected(listbox)).toBe('59');
      expect(onChange).toHaveBeenLastCalledWith(59);
    });

    // A key that is not navigation (Shift, Tab, a letter, Cmd) leaves a glide alone: it lands on
    // an item and reports it.
    it.each(['Shift', 'Tab', 'a', 'Meta'])('leaves a glide alone on %s', (key) => {
      const { onChange, listbox } = mount({
        id: 'g',
        data: numbers,
        defaultValue: 10,
        loop: false,
      });
      flick(listbox);
      wait(48);
      expect(listbox.hasAttribute('data-momentum')).toBe(true);
      fireEvent.keyDown(listbox, { key });
      settle();
      settle();
      const landed = centred(listbox);
      expect(landed).toBeGreaterThan(20);
      expect(selected(listbox)).toBe(String(landed));
      expect(onChange.mock.calls).toEqual([[landed]]);
    });

    it('takes a tap after a glide has come to rest as a tap at rest', () => {
      const { onChange, listbox } = mount({ id: 'g', data: numbers, loop: false });
      flick(listbox);
      settle();
      settle();
      const landed = centred(listbox);
      fireEvent.mouseDown(listbox, { clientY: 100 });
      fireEvent.mouseUp(window, { clientY: 100 });
      settle();
      expect(Number(selected(listbox))).toBe(landed + 1);
      expect(onChange.mock.calls).toEqual([[landed], [landed + 1]]);
    });

    // onLoadMore prepending 20 items while the wheel steps from 105 to 104, or while a press is
    // down: the input that follows goes on from the same item, not from one in the added block.
    const prepending = () => {
      const calls: unknown[] = [];
      const base = Array.from({ length: 30 }, (_, i) => 100 + i);
      let prepend = () => {};
      function Harness() {
        const [data, setData] = React.useState(base);
        prepend = () => setData([...Array.from({ length: 20 }, (_, i) => 80 + i), ...base]);
        return (
          <Picker
            data={data}
            loop={false}
            defaultValue={105}
            onChange={(v) => calls.push(v)}
            onLoadMore={() => {}}
          />
        );
      }
      const { container } = render(<Harness />);
      const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
      listbox.getBoundingClientRect = () =>
        ({
          x: 0,
          y: 0,
          top: 0,
          left: 0,
          width: 180,
          height: 120,
          right: 180,
          bottom: 120,
        }) as DOMRect;
      return { calls, listbox, prepend: () => act(() => prepend()) };
    };

    it.each([
      ['before the next frame', 0],
      ['a frame after it', 1],
    ])('steps a key pressed after a prepend from the item it was heading for, %s', (_, gap) => {
      const { calls, listbox, prepend } = prepending();
      fireEvent.keyDown(listbox, { key: 'ArrowUp' });
      wait(32);
      prepend();
      if (gap) {
        wait(16);
      }
      fireEvent.keyDown(listbox, { key: 'ArrowUp' });
      settle();
      expect(selected(listbox)).toBe('103');
      expect(calls).toEqual([103]);
    });

    it('ends a key step on its item when items are prepended during it', () => {
      const { calls, listbox, prepend } = prepending();
      fireEvent.keyDown(listbox, { key: 'ArrowUp' });
      wait(32);
      prepend();
      settle();
      expect(selected(listbox)).toBe('104');
      expect(calls).toEqual([104]);
    });

    it('selects the item under a tap when items are prepended during the press', () => {
      const { calls, listbox, prepend } = prepending();
      fireEvent.mouseDown(listbox, { clientY: 100 });
      prepend();
      fireEvent.mouseUp(window, { clientY: 100 });
      settle();
      expect(selected(listbox)).toBe('106');
      expect(calls).toEqual([106]);
    });

    it('drags on from where a press catches a glide', () => {
      const { onChange, listbox } = mount({ id: 'g', data: numbers, loop: false });
      flick(listbox);
      wait(100);
      const caught = centred(listbox);
      drag(listbox, 2);
      settle();
      expect(Number(selected(listbox))).toBe(caught + 2);
      expect(onChange.mock.calls).toEqual([[caught + 2]]);
    });

    it('drags on from where a press catches a step under way', () => {
      const { onChange, listbox } = mount({ defaultValue: 'Apple' });
      fireEvent.keyDown(listbox, { key: 'ArrowDown' });
      wait(16);
      drag(listbox, 2);
      settle();
      expect(selected(listbox)).toBe('Cherry');
      expect(onChange.mock.calls).toEqual([['Cherry']]);
    });

    it('stops a step under way where a tap catches it, and the tap selects nothing', () => {
      const { onChange, listbox } = mount({ defaultValue: 'Apple' });
      fireEvent.keyDown(listbox, { key: 'ArrowDown' });
      wait(16);
      fireEvent.mouseDown(listbox, { clientY: 100 });
      fireEvent.mouseUp(window, { clientY: 100 });
      settle();
      expect(selected(listbox)).toBe('Apple');
      expect(onChange).not.toHaveBeenCalled();
    });

    // 500 px of wheel is one item of 40 px.
    it('adds a wheel step to the step under way', () => {
      const { onChange, listbox } = mount({ defaultValue: 'Apple' });
      fireEvent.keyDown(listbox, { key: 'ArrowDown' });
      wait(16);
      fireEvent.wheel(listbox, { deltaY: 500 });
      settle();
      expect(selected(listbox)).toBe('Cherry');
      expect(onChange.mock.calls).toEqual([['Cherry']]);
    });

    it('wheels on from where a wheel step catches a glide', () => {
      const { onChange, listbox } = mount({ id: 'g', data: numbers, loop: false });
      flick(listbox);
      wait(100);
      const caught = centred(listbox);
      fireEvent.wheel(listbox, { deltaY: 500 });
      settle();
      expect(Number(selected(listbox))).toBe(caught + 1);
      expect(onChange.mock.calls).toEqual([[caught + 1]]);
    });

    it('lets a press take over from the wheel before its snap', () => {
      const { onChange, listbox } = mount({ defaultValue: 'Apple' });
      fireEvent.wheel(listbox, { deltaY: 500 });
      wait(50);
      // The press holds the wheel two items on for longer than the wheel's snap takes.
      fireEvent.mouseDown(listbox, { clientY: 100 });
      fireEvent.mouseMove(window, { clientY: 20 });
      wait(600);
      expect(onChange).not.toHaveBeenCalled();
      fireEvent.mouseUp(window, { clientY: 20 });
      settle();
      expect(selected(listbox)).toBe('Date');
      expect(onChange.mock.calls).toEqual([['Date']]);
    });

    it('leaves a drag to the press: a wheel step under it is dropped', () => {
      const { onChange, listbox } = mount({ defaultValue: 'Apple' });
      fireEvent.mouseDown(listbox, { clientY: 100 });
      fireEvent.mouseMove(window, { clientY: 60 });
      fireEvent.wheel(listbox, { deltaY: 500 });
      wait(600);
      expect(onChange).not.toHaveBeenCalled();
      fireEvent.mouseUp(window, { clientY: 60 });
      settle();
      expect(selected(listbox)).toBe('Banana');
      expect(onChange.mock.calls).toEqual([['Banana']]);
    });

    // A touch tap is followed by the mouse events the browser sends for it.
    it('leaves the mouse events after a touch tap to the tap', () => {
      const { onChange, listbox } = mount({ defaultValue: 'Cherry' });
      fireEvent.touchStart(listbox, { touches: [{ clientX: 90, clientY: 100 }] });
      fireEvent.touchEnd(window);
      fireEvent.mouseDown(listbox, { clientX: 90, clientY: 100 });
      fireEvent.mouseUp(window, { clientX: 90, clientY: 100 });
      fireEvent.click(listbox, { clientX: 90, clientY: 100, detail: 1 });
      settle();
      expect(selected(listbox)).toBe('Date');
      expect(onChange.mock.calls).toEqual([['Date']]);
    });
  });

  describe('a tap selects the item under the pointer (#79)', () => {
    const selected = (listbox: HTMLElement) =>
      listbox.querySelector('[data-selected]')?.textContent ?? null;
    const settle = () => {
      for (let i = 0; i < 60; i++) {
        act(() => {
          jest.advanceTimersByTime(16);
        });
      }
    };
    // jsdom lays nothing out: give the listbox the box a browser would, 3 items of 40 × 60 px.
    const laidOut = (listbox: HTMLElement, horizontal = false) => {
      const [width, height] = horizontal ? [180, 40] : [180, 120];
      listbox.getBoundingClientRect = () =>
        ({ x: 0, y: 0, top: 0, left: 0, width, height, right: width, bottom: height }) as DOMRect;
      return listbox;
    };
    const tap = (listbox: HTMLElement, point: { clientX?: number; clientY?: number }) => {
      fireEvent.mouseDown(listbox, { clientX: 90, clientY: 60, ...point });
      fireEvent.mouseUp(window, { clientX: 90, clientY: 60, ...point });
      settle();
    };

    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it.each([
      ['disabled', { disabled: true }],
      ['readOnly', { readOnly: true }],
    ])('takes no tap and no drag when %s', (_, props) => {
      const onChange = jest.fn();
      const { container } = render(
        <Picker data={sampleData} defaultValue="Cherry" onChange={onChange} {...props} />
      );
      const listbox = laidOut(container.querySelector<HTMLElement>('[role="listbox"]')!);
      tap(listbox, { clientY: 100 });
      fireEvent.mouseDown(listbox, { clientX: 90, clientY: 60 });
      fireEvent.mouseMove(window, { clientX: 90, clientY: 10 });
      expect(listbox).not.toHaveAttribute('data-dragging');
      fireEvent.mouseUp(window, { clientX: 90, clientY: 10 });
      settle();
      expect(selected(listbox)).toBe('Cherry');
      expect(onChange).not.toHaveBeenCalled();
    });

    it.each([true, false])('selects a neighbour below and above (enable3D: %s)', (enable3D) => {
      const onChange = jest.fn();
      const { container } = render(
        <Picker data={sampleData} defaultValue="Cherry" enable3D={enable3D} onChange={onChange} />
      );
      const listbox = laidOut(container.querySelector<HTMLElement>('[role="listbox"]')!);
      tap(listbox, { clientY: 100 });
      expect(selected(listbox)).toBe('Date');
      tap(listbox, { clientY: 20 });
      tap(listbox, { clientY: 20 });
      expect(selected(listbox)).toBe('Banana');
      // A tap on the selected item is no change.
      tap(listbox, { clientY: 62 });
      expect(onChange.mock.calls).toEqual([['Date'], ['Cherry'], ['Banana']]);
    });

    // At the default perspective the next item is drawn from 19.35 px off the centre with 3D, from
    // 20 px without: a tap 19.5 px off selects it only on the 3D wheel. jsdom keeps whole pixels
    // in mouse events, so the box starts half a pixel up, its centre at 59.5.
    it.each([
      [true, 'Date'],
      [false, 'Cherry'],
    ])('selects the item drawn under the tap, enable3D: %s', (enable3D, item) => {
      const { container } = render(
        <Picker data={sampleData} defaultValue="Cherry" enable3D={enable3D} />
      );
      const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
      listbox.getBoundingClientRect = () =>
        ({
          x: 0,
          y: -0.5,
          top: -0.5,
          left: 0,
          width: 180,
          height: 120,
          right: 180,
          bottom: 119.5,
        }) as DOMRect;
      tap(listbox, { clientY: 79 });
      expect(selected(listbox)).toBe(item);
    });

    // A press that moves less than 6 px is a tap, so a hand that shakes still selects; one that
    // moves 6 px is a drag, and a drag that short goes back to the item it started on.
    it.each([
      [3, 'Date'],
      [6, 'Cherry'],
    ])('takes a press that moves %i px as a tap only under the slop', (travel, item) => {
      const { container } = render(
        <Picker data={sampleData} defaultValue="Cherry" enable3D={false} />
      );
      const listbox = laidOut(container.querySelector<HTMLElement>('[role="listbox"]')!);
      fireEvent.mouseDown(listbox, { clientX: 90, clientY: 100 });
      fireEvent.mouseMove(window, { clientX: 90, clientY: 100 - travel });
      act(() => {
        jest.advanceTimersByTime(100);
      });
      fireEvent.mouseUp(window, { clientX: 90, clientY: 100 - travel });
      settle();
      expect(selected(listbox)).toBe(item);
    });

    it('selects a neighbour on a horizontal wheel', () => {
      const { container } = render(
        <Picker data={sampleData} defaultValue="Cherry" orientation="horizontal" />
      );
      const listbox = laidOut(container.querySelector<HTMLElement>('[role="listbox"]')!, true);
      tap(listbox, { clientX: 150, clientY: 20 });
      expect(selected(listbox)).toBe('Date');
      tap(listbox, { clientX: 30, clientY: 20 });
      tap(listbox, { clientX: 30, clientY: 20 });
      expect(selected(listbox)).toBe('Banana');
    });

    it('selects a neighbour in a Picker.Group column', () => {
      const onChange = jest.fn();
      const { container } = render(
        <Picker.Group defaultValue={{ hours: '10', minutes: '15' }} onChange={onChange}>
          <Picker name="hours" data={['08', '09', '10', '11']} />
          <Picker name="minutes" data={['00', '15', '30', '45']} />
        </Picker.Group>
      );
      const minutes = laidOut(container.querySelectorAll<HTMLElement>('[role="listbox"]')[1]);
      tap(minutes, { clientY: 100 });
      expect(onChange).toHaveBeenLastCalledWith({ hours: '10', minutes: '30' });
    });

    it('leaves the click that follows a tap to the tap, and takes a click that has no press', () => {
      const onChange = jest.fn();
      const { container } = render(
        <Picker data={sampleData} defaultValue="Cherry" enable3D={false} onChange={onChange} />
      );
      const listbox = laidOut(container.querySelector<HTMLElement>('[role="listbox"]')!);
      const item = (text: string) =>
        Array.from(listbox.querySelectorAll<HTMLElement>('[role="option"]')).find(
          (option) => option.textContent === text
        )!;
      // Where the item is hit, as without 3D, a mouse press is followed by a click on it.
      fireEvent.mouseDown(item('Date'), { clientX: 90, clientY: 100 });
      fireEvent.mouseUp(window, { clientX: 90, clientY: 100 });
      fireEvent.click(item('Date'), { clientX: 90, clientY: 100, detail: 1 });
      settle();
      expect(selected(listbox)).toBe('Date');
      // A click with no pointer behind it (a screen reader, the keyboard) still selects.
      fireEvent.click(item('Elderberry'));
      settle();
      expect(selected(listbox)).toBe('Elderberry');
      expect(onChange.mock.calls).toEqual([['Date'], ['Elderberry']]);
    });

    // With no value yet, the item at the centre is only shown: a click with no pointer on it
    // selects it, as a tap there does.
    it.each([true, false])(
      'selects the item at the centre on a click with no pointer, no value yet (loop: %s)',
      (loop) => {
        const onChange = jest.fn();
        const { container } = render(
          <Picker data={['A', 'B', 'C']} loop={loop} onChange={onChange} />
        );
        fireEvent.click(container.querySelector<HTMLElement>('[data-selected]')!);
        settle();
        expect(onChange.mock.calls).toEqual([['A']]);
      }
    );
  });

  describe('aria-describedby', () => {
    // The group is described by every text it has: the description and the keyboard hint both.
    it.each([
      [{ description: 'Pick a fruit', keyboardHint: 'Use the arrow keys' }, 'p-description p-hint'],
      [{ description: 'Pick a fruit' }, 'p-description'],
      [{ keyboardHint: 'Use the arrow keys' }, 'p-hint'],
      [{}, null],
    ])('references %o', (props, ids) => {
      const { container } = render(<Picker id="p" data={sampleData} {...props} />);
      const group = container.querySelector('[role="group"]')!;
      expect(group.getAttribute('aria-describedby')).toBe(ids);
      for (const id of ids?.split(' ') ?? []) {
        expect(container.querySelector(`#${id}`)).not.toBeNull();
      }
    });
  });

  describe('option ids', () => {
    it('gives each item one id when a loop is shorter than the window', () => {
      const { container } = render(
        <Picker id="p" data={['A', 'B', 'C']} defaultValue="B" visibleItems={5} loop />
      );
      const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
      const options = Array.from(listbox.querySelectorAll<HTMLElement>('[role="option"]'));
      expect(options.length).toBeGreaterThan(3);
      const ids = options.map((option) => option.id).filter(Boolean);
      expect(ids.sort()).toEqual(['p-item-0', 'p-item-1', 'p-item-2']);
      const active = document.getElementById(listbox.getAttribute('aria-activedescendant')!);
      expect(active).toHaveTextContent('B');
      expect(active).toHaveAttribute('data-selected');
    });
  });

  describe('focus (#73)', () => {
    // jsdom does not move focus on a press, so these check that the press is left to the browser,
    // which focuses the listbox (tabIndex 0) without a keyboard focus ring.
    it('leaves the press to the browser, so it focuses the picker', () => {
      const { container } = render(<Picker data={sampleData} />);
      const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
      expect(listbox).toHaveAttribute('tabindex', '0');
      expect(fireEvent.mouseDown(listbox, { clientY: 100 })).toBe(true);
      // While the drag lasts no text selection may start, here or anywhere on the page.
      const selectStart = () => fireEvent(document, new Event('selectstart', { cancelable: true }));
      expect(selectStart()).toBe(false);
      fireEvent.mouseUp(window);
      expect(selectStart()).toBe(true);
      expect(fireEvent.dragStart(listbox)).toBe(false);
      expect(listbox.style.userSelect).toBe('none');
    });

    it('keeps a swipe along the wheel for the wheel, the page pans across it (#76)', () => {
      const touchAction = (props: Partial<React.ComponentProps<typeof Picker>>) =>
        render(<Picker data={sampleData} {...props} />).container.querySelector<HTMLElement>(
          '[role="listbox"]'
        )!.style.touchAction;
      expect(touchAction({})).toBe('pan-x');
      expect(touchAction({ unstyled: true })).toBe('pan-x');
      expect(touchAction({ orientation: 'horizontal' })).toBe('pan-y');
      // A picker that cannot move leaves every swipe to the page.
      expect(touchAction({ disabled: true })).toBe('');
      expect(touchAction({ readOnly: true, orientation: 'horizontal' })).toBe('');
    });

    // Fewer than two items have nothing to turn: a picker still loading its data, or left with one
    // item, leaves every swipe to the page and takes no press as a drag.
    it.each([
      ['no items', [] as string[]],
      ['one item', ['Apple']],
    ])('leaves the swipe to the page with %s', (_, data) => {
      const { container } = render(<Picker data={data} />);
      const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
      expect(listbox.style.touchAction).toBe('');
      expect(listbox.style.cursor).toBe('default');
      fireEvent.touchStart(listbox, { touches: [{ clientX: 90, clientY: 100 }] });
      expect(listbox.style.cursor).toBe('default');
      fireEvent.touchEnd(window);
      fireEvent.mouseDown(listbox, { clientY: 100 });
      expect(listbox.style.cursor).toBe('default');
      fireEvent.mouseUp(window);
    });

    // A single item still takes a tap, by mouse or finger, and selects it; the press only counts
    // its travel, so a swipe past the slop moves nothing and selects nothing, it is the page's.
    describe('a single item', () => {
      beforeEach(() => {
        jest.useFakeTimers();
      });

      afterEach(() => {
        jest.useRealTimers();
      });

      const settle = () => {
        for (let i = 0; i < 30; i++) {
          act(() => {
            jest.advanceTimersByTime(16);
          });
        }
      };

      it('selects the only item on a mouse tap, no value yet', () => {
        const onChange = jest.fn();
        const { container } = render(<Picker data={['Only']} onChange={onChange} />);
        const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
        fireEvent.mouseDown(listbox, { clientY: 0 });
        fireEvent.mouseUp(window, { clientY: 0 });
        settle();
        expect(onChange.mock.calls).toEqual([['Only']]);
      });

      it('selects the only item on a touch tap, no value yet', () => {
        const onChange = jest.fn();
        const { container } = render(<Picker data={['Only']} onChange={onChange} />);
        const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
        fireEvent.touchStart(listbox, { touches: [{ clientX: 0, clientY: 0 }] });
        fireEvent.touchEnd(window, { touches: [] });
        settle();
        expect(onChange.mock.calls).toEqual([['Only']]);
      });

      it('moves nothing and selects nothing on a swipe past the slop', () => {
        const onChange = jest.fn();
        const { container } = render(<Picker data={['Only']} onChange={onChange} />);
        const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
        const option = listbox.querySelector<HTMLElement>('[role="option"]')!;
        const before = option.style.transform;
        fireEvent.touchStart(listbox, { touches: [{ clientX: 0, clientY: 100 }] });
        act(() => {
          jest.advanceTimersByTime(16);
        });
        fireEvent.touchMove(window, { touches: [{ clientX: 0, clientY: 40 }] });
        expect(option.style.transform).toBe(before);
        fireEvent.touchEnd(window, { touches: [] });
        settle();
        expect(option.style.transform).toBe(before);
        expect(onChange).not.toHaveBeenCalled();
      });

      // Data that crosses the two-item limit under a press: the press keeps what it started as. One
      // that could turn settles at release; one that could not stays still.
      it('settles on the only item when data shrinks to one under a drag', () => {
        const onChange = jest.fn();
        let setData: (data: number[]) => void = () => {};
        function Shrinking() {
          const [data, set] = React.useState(Array.from({ length: 60 }, (_, i) => i));
          setData = set;
          return <Picker data={data} defaultValue={10} loop={false} onChange={onChange} />;
        }
        const { container } = render(<Shrinking />);
        const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
        fireEvent.mouseDown(listbox, { clientY: 300 });
        act(() => {
          jest.advanceTimersByTime(16);
        });
        fireEvent.mouseMove(window, { clientY: 260 });
        settle();
        act(() => setData([0]));
        settle();
        fireEvent.mouseUp(window);
        settle();
        settle();
        expect(listbox.querySelector('[data-selected]')?.textContent).toBe('0');
        expect(onChange).toHaveBeenLastCalledWith(0);
      });

      it('does not jump when data grows from one item under a press', () => {
        const onChange = jest.fn();
        let setData: (data: number[]) => void = () => {};
        function Growing() {
          const [data, set] = React.useState([0]);
          setData = set;
          return <Picker data={data} defaultValue={0} loop={false} onChange={onChange} />;
        }
        const { container } = render(<Growing />);
        const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
        fireEvent.mouseDown(listbox, { clientY: 200 });
        act(() => {
          jest.advanceTimersByTime(16);
        });
        fireEvent.mouseMove(window, { clientY: 100 });
        settle();
        act(() => setData(Array.from({ length: 10 }, (_, i) => i)));
        settle();
        fireEvent.mouseMove(window, { clientY: 99 });
        settle();
        expect(listbox.querySelector('[data-selected]')?.textContent).toBe('0');
        fireEvent.mouseUp(window);
        settle();
        expect(listbox.querySelector('[data-selected]')?.textContent).toBe('0');
        expect(onChange).not.toHaveBeenCalled();
      });

      // Data replaced under a swipe that moved nothing settles at its release as it would at rest:
      // the value gone, the item on screen becomes the value; the value still there but no longer
      // on screen (a change that did not keep the item in place), the wheel turns to it.
      it.each([
        ['the value gone', [['B', 'C']], 'B', [['B']]],
        ['the item on screen moved', [['B'], ['A', 'B']], 'A', []],
        ['the item kept in place', [['Z', 'A']], 'A', []],
      ])('settles data replaced under a swipe that moves nothing, %s', (_, steps, shown, calls) => {
        const onChange = jest.fn();
        let setData: (data: string[]) => void = () => {};
        function Replaced() {
          const [data, set] = React.useState(['A']);
          setData = set;
          return <Picker data={data} defaultValue="A" loop={false} onChange={onChange} />;
        }
        const { container } = render(<Replaced />);
        const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
        fireEvent.mouseDown(listbox, { clientY: 100 });
        act(() => {
          jest.advanceTimersByTime(16);
        });
        fireEvent.mouseMove(window, { clientY: 120 });
        for (const data of steps) {
          act(() => setData(data));
        }
        fireEvent.mouseUp(window, { clientY: 120 });
        settle();
        expect(listbox.querySelector('[data-selected]')?.textContent).toBe(shown);
        expect(onChange.mock.calls).toEqual(calls);
      });

      it.each([0, 1])('cancels the press with focusable={false} and %i items', (count) => {
        const { container } = render(<Picker data={['Only'].slice(0, count)} focusable={false} />);
        const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
        const notCancelled = fireEvent.mouseDown(listbox, { clientY: 0 });
        fireEvent.mouseUp(window, { clientY: 0 });
        expect(notCancelled).toBe(false);
      });
    });

    // The same with a mouse: the wheel's scroll and preventPageScroll's lock are the page's.
    it.each([
      ['no items', [] as string[]],
      ['one item', ['Apple']],
    ])('leaves the mouse wheel to the page with %s', (_, data) => {
      const { container } = render(<Picker data={data} />);
      const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
      fireEvent.mouseEnter(listbox);
      expect(document.body.style.overflow).toBe('');
      expect(fireEvent.wheel(listbox, { deltaY: 100 })).toBe(true);
      fireEvent.mouseLeave(listbox);
    });

    it('holds the mouse wheel and the page with two items', () => {
      const { container } = render(<Picker data={['Apple', 'Banana']} />);
      const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
      fireEvent.mouseEnter(listbox);
      expect(document.body.style.overflow).toBe('hidden');
      expect(fireEvent.wheel(listbox, { deltaY: 100 })).toBe(false);
      fireEvent.mouseLeave(listbox);
      expect(document.body.style.overflow).toBe('');
    });

    // Data that arrives, or goes, under the pointer: the lock follows it.
    it('locks and releases the page as the data under the pointer changes', () => {
      function Loading() {
        const [data, setData] = React.useState(['Apple']);
        return (
          <>
            <Picker data={data} />
            <button type="button" onClick={() => setData(['Apple', 'Banana'])}>
              load
            </button>
            <button type="button" onClick={() => setData([])}>
              clear
            </button>
          </>
        );
      }
      const { container, getByRole } = render(<Loading />);
      const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
      fireEvent.mouseEnter(listbox);
      expect(document.body.style.overflow).toBe('');
      fireEvent.click(getByRole('button', { name: 'load' }));
      expect(document.body.style.overflow).toBe('hidden');
      fireEvent.click(getByRole('button', { name: 'clear' }));
      expect(document.body.style.overflow).toBe('');
      fireEvent.mouseLeave(listbox);
      expect(document.body.style.overflow).toBe('');
    });

    it('takes the swipe again once the data has two items', () => {
      function Loading() {
        const [data, setData] = React.useState(['Apple']);
        return (
          <>
            <Picker data={data} />
            <button type="button" onClick={() => setData(['Apple', 'Banana'])}>
              load
            </button>
          </>
        );
      }
      const { container, getByRole } = render(<Loading />);
      const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
      fireEvent.click(getByRole('button', { name: 'load' }));
      expect(listbox.style.touchAction).toBe('pan-x');
      fireEvent.mouseDown(listbox, { clientY: 100 });
      expect(listbox.style.cursor).toBe('grabbing');
      fireEvent.mouseUp(window);
    });

    it('drags only with the primary button', () => {
      const { container } = render(<Picker data={sampleData} />);
      const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
      fireEvent.mouseDown(listbox, { clientY: 100, button: 2 });
      expect(listbox).not.toHaveAttribute('data-dragging');
      expect(fireEvent(document, new Event('selectstart', { cancelable: true }))).toBe(true);
    });

    // jsdom matches neither :focus-visible nor :has(), so a browser checks the ring itself; here,
    // that the root carries theme.focusRing for the CSS to key on, and that the CSS uses only
    // variables Mantine defines.
    it("draws the focus ring by theme.focusRing with Mantine's variable (#74)", () => {
      const root = (focusRing?: 'auto' | 'always' | 'never') =>
        render(<Picker data={sampleData} />, focusRing && { focusRing }).container.querySelector(
          '.mantine-Picker-root'
        );
      expect(root()).toHaveAttribute('data-focus-ring', 'auto');
      expect(root('always')).toHaveAttribute('data-focus-ring', 'always');
      expect(root('never')).toHaveAttribute('data-focus-ring', 'never');
      const css = readFileSync(join(__dirname, 'Picker.module.css'), 'utf8');
      expect(css).not.toContain('var(--mantine-primary-color)');
      expect(css).toContain('outline: 2px solid var(--mantine-primary-color-filled)');
    });

    // A picker out of the tab order cancels every press, with any button, so a press never takes
    // focus from the page (a dropdown's input that closes it on blur, say).
    it.each([
      ['focusable={false}', { focusable: false }],
      ['disabled', { disabled: true }],
      ['readOnly', { readOnly: true }],
      ['disabled and focusable={false}', { disabled: true, focusable: false }],
      ['readOnly and focusable={false}', { readOnly: true, focusable: false }],
    ])('stays out of the tab order and takes no focus from a press when %s', (_, props) => {
      const { container } = render(<Picker data={sampleData} {...props} />);
      const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
      expect(listbox).toHaveAttribute('tabindex', '-1');
      for (const button of [0, 2]) {
        expect(fireEvent.mouseDown(listbox, { clientY: 100, button })).toBe(false);
        fireEvent.mouseUp(window, { clientY: 100, button });
      }
      expect(document.activeElement).not.toBe(listbox);
    });
  });

  describe('Styles API on every selector (#22)', () => {
    const selectors = [
      'wrapper',
      'container',
      'item',
      'mask',
      'highlight',
      'dividers',
      'section',
    ] as const;

    it('applies classNames to every inner selector', () => {
      const classNames = Object.fromEntries(selectors.map((s) => [s, `custom-${s}`]));
      const { container } = render(
        <Picker data={sampleData} withMask leftSection="L" classNames={classNames} />
      );
      for (const s of selectors) {
        expect(container.querySelector(`.custom-${s}`)).toBeTruthy();
      }
    });

    it('renders the static mantine-Picker-* class on every inner selector', () => {
      const { container } = render(<Picker data={sampleData} withMask leftSection="L" />);
      for (const s of selectors) {
        expect(container.querySelector(`.mantine-Picker-${s}`)).toBeTruthy();
      }
    });

    it('merges styles.item with the per-item inline transform', () => {
      const { container } = render(
        <Picker data={sampleData} styles={{ item: { color: 'rgb(255, 0, 0)' } }} />
      );
      const items = container.querySelectorAll<HTMLElement>('[role="option"]');
      expect(items.length).toBeGreaterThan(0);
      items.forEach((item) => {
        expect(item.style.color).toBe('rgb(255, 0, 0)');
        expect(item.style.transform).not.toBe('');
      });
    });

    it('applies styles to the container without losing its cursor', () => {
      const { container } = render(
        <Picker data={sampleData} styles={{ container: { outline: '1px solid red' } }} />
      );
      const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
      expect(listbox.style.outline).toBe('1px solid red');
      expect(listbox.style.cursor).toBe('grab');
    });
  });

  describe('responsive itemHeight and visibleItems (#28)', () => {
    it('emits one media query per breakpoint, base outside any query', () => {
      const { container } = render(
        <Picker
          data={sampleData}
          itemHeight={{ base: 32, md: 48 }}
          visibleItems={{ base: 3, lg: 5 }}
        />
      );
      const css = inlineStyles(container);
      const [base, ...media] = css.split('@media');
      expect(base).toContain('--picker-item-height: 32px');
      expect(base).toContain('--picker-visible-items: 3');
      expect(css).toMatch(/@media\s*\(min-width: 62em\)\s*\{[^@]*--picker-item-height: 48px/);
      expect(css).toMatch(/@media\s*\(min-width: 75em\)\s*\{[^@]*--picker-visible-items: 5/);
      expect(media).toHaveLength(2);
    });

    it('lays items out with the CSS item height, not a JS pixel value', () => {
      const { container } = render(<Picker data={sampleData} itemHeight={{ base: 32, md: 48 }} />);
      const item = container.querySelector<HTMLElement>('[role="option"]')!;
      expect(item.style.transform).toContain('var(--picker-item-height');
      expect(item.style.height).toBe('');
    });

    it('accepts plain numbers as before', () => {
      const { container } = render(<Picker data={sampleData} itemHeight={44} visibleItems={5} />);
      expect(inlineStyles(container)).not.toContain('@media');
      expect(container.querySelectorAll('[role="option"]').length).toBeGreaterThan(0);
    });
  });

  describe('horizontal orientation (#18)', () => {
    const press = (container: HTMLElement, key: string) => {
      const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
      fireEvent.keyDown(listbox, { key });
      act(() => {
        jest.advanceTimersByTime(1000);
      });
    };

    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    // jsdom has no layout: the room is the DOM order, and the browser checks the widths.
    it('lays the sections beside the wheel, not over its end items (#80)', () => {
      const parts = (orientation: 'horizontal' | 'vertical') => {
        const { container } = render(
          <Picker
            data={sampleData}
            orientation={orientation}
            leftSection={<span>L</span>}
            rightSection={<span>R</span>}
          />
        );
        const root = container.querySelector<HTMLElement>('.mantine-Picker-root')!;
        return {
          rootChildren: Array.from(root.children).map((child) => child.className.split(' ')[0]),
          inWrapper: root.querySelectorAll('.mantine-Picker-wrapper .mantine-Picker-section')
            .length,
        };
      };
      expect(parts('horizontal')).toEqual({
        rootChildren: ['section', 'wrapper', 'section'],
        inWrapper: 0,
      });
      // The vertical sections still sit over the wheel's sides, inside the wrapper.
      expect(parts('vertical')).toEqual({ rootChildren: ['wrapper'], inWrapper: 2 });
    });

    it('is vertical by default', () => {
      const { container } = render(<Picker data={sampleData} />);
      expect(container.querySelector('.mantine-Picker-root')).toHaveAttribute(
        'data-orientation',
        'vertical'
      );
      expect(container.querySelector('[role="listbox"]')).toHaveAttribute(
        'aria-orientation',
        'vertical'
      );
      expect(inlineStyles(container)).not.toContain('--picker-item-width');
    });

    it('marks the root and the listbox horizontal and emits the item width', () => {
      const { container } = render(
        <Picker data={sampleData} orientation="horizontal" itemWidth={{ base: 50, sm: 72 }} />
      );
      expect(container.querySelector('.mantine-Picker-root')).toHaveAttribute(
        'data-orientation',
        'horizontal'
      );
      expect(container.querySelector('[role="listbox"]')).toHaveAttribute(
        'aria-orientation',
        'horizontal'
      );
      const css = inlineStyles(container);
      expect(css).toContain('--picker-item-width: 50px');
      expect(css).toMatch(/@media\s*\(min-width: 48em\)\s*\{[^@]*--picker-item-width: 72px/);
    });

    it('lays items along X and turns the 3D cylinder around Y', () => {
      const { container } = render(
        <Picker data={sampleData} orientation="horizontal" defaultValue="Cherry" />
      );
      const items = Array.from(container.querySelectorAll<HTMLElement>('[role="option"]'));
      expect(items.length).toBeGreaterThan(1);
      for (const item of items) {
        expect(item.style.transform).toContain('translateX(calc(var(--picker-item-width');
        expect(item.style.transform).toContain('rotateY(');
        expect(item.style.transform).not.toContain('rotateX(');
      }
    });

    it('moves with ArrowRight and ArrowLeft, not ArrowDown', () => {
      const onChange = jest.fn();
      const { container } = render(
        <Picker
          data={sampleData}
          orientation="horizontal"
          defaultValue="Banana"
          loop={false}
          onChange={onChange}
        />
      );
      press(container, 'ArrowDown');
      expect(onChange).not.toHaveBeenCalled();

      press(container, 'ArrowRight');
      expect(onChange).toHaveBeenLastCalledWith('Cherry');

      press(container, 'ArrowLeft');
      expect(onChange).toHaveBeenLastCalledWith('Banana');
    });

    it('keeps ArrowDown for the vertical wheel', () => {
      const onChange = jest.fn();
      const { container } = render(
        <Picker data={sampleData} defaultValue="Banana" loop={false} onChange={onChange} />
      );
      press(container, 'ArrowRight');
      expect(onChange).not.toHaveBeenCalled();

      press(container, 'ArrowDown');
      expect(onChange).toHaveBeenLastCalledWith('Cherry');
    });
  });

  describe('Picker.Group (#19)', () => {
    const hours = ['08', '09', '10', '11'];
    const minutes = ['00', '15', '30', '45'];

    const listboxes = (container: HTMLElement) =>
      Array.from(container.querySelectorAll<HTMLElement>('[role="listbox"]'));

    const selected = (listbox: HTMLElement) =>
      listbox.querySelector('[data-selected]')?.textContent ?? null;

    const press = (listbox: HTMLElement, key: string) => {
      fireEvent.keyDown(listbox, { key });
      act(() => {
        jest.advanceTimersByTime(1000);
      });
    };

    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('is attached as a static component', () => {
      expect(Picker.Group).toBeDefined();
      expect(Picker.Group.displayName).toBe('PickerGroup');
    });

    it('renders its columns with a separator between each pair', () => {
      const { container } = render(
        <Picker.Group separator=":">
          <Picker name="hours" data={hours} />
          <Picker name="minutes" data={minutes} />
          <Picker name="seconds" data={minutes} />
        </Picker.Group>
      );
      expect(container.querySelector('.mantine-PickerGroup-root')).toHaveAttribute('role', 'group');
      expect(listboxes(container)).toHaveLength(3);
      const separators = container.querySelectorAll('.mantine-PickerGroup-separator');
      expect(separators).toHaveLength(2);
      expect(separators[0]).toHaveTextContent(':');
    });

    it('passes shared props to every column, a column prop winning', () => {
      const { container } = render(
        <Picker.Group itemHeight={50} orientation="horizontal">
          <Picker name="hours" data={hours} />
          <Picker name="minutes" data={minutes} itemHeight={30} />
        </Picker.Group>
      );
      const css = inlineStyles(container);
      expect(css).toContain('--picker-item-height: 50px');
      expect(css).toContain('--picker-item-height: 30px');
      const roots = container.querySelectorAll('.mantine-Picker-root');
      roots.forEach((root) => expect(root).toHaveAttribute('data-orientation', 'horizontal'));
      expect(container.querySelector('.mantine-PickerGroup-root')).toHaveAttribute(
        'data-orientation',
        'horizontal'
      );
    });

    it('starts from defaultValue and reports every column on change', () => {
      const onChange = jest.fn();
      const { container } = render(
        <Picker.Group
          defaultValue={{ hours: '10', minutes: '30' }}
          loop={false}
          onChange={onChange}
        >
          <Picker name="hours" data={hours} />
          <Picker name="minutes" data={minutes} />
        </Picker.Group>
      );
      const [hoursBox, minutesBox] = listboxes(container);
      expect(selected(hoursBox)).toBe('10');
      expect(selected(minutesBox)).toBe('30');

      press(minutesBox, 'ArrowDown');
      expect(onChange).toHaveBeenLastCalledWith({ hours: '10', minutes: '45' });
      expect(selected(minutesBox)).toBe('45');
    });

    it('includes the item an untouched column shows', () => {
      const onChange = jest.fn();
      const { container } = render(
        <Picker.Group loop={false} onChange={onChange}>
          <Picker name="hours" data={hours} />
          <Picker name="minutes" data={minutes} defaultValue="15" />
        </Picker.Group>
      );
      press(listboxes(container)[0], 'ArrowDown');
      expect(onChange).toHaveBeenLastCalledWith({ hours: '09', minutes: '15' });
    });

    it('follows a controlled value and calls each column onChange too', () => {
      const columnChange = jest.fn();
      function Controlled() {
        const [value, setValue] = React.useState<Record<string, string>>({
          hours: '08',
          minutes: '00',
        });
        return (
          <>
            <Picker.Group value={value} onChange={setValue} loop={false} animate={false}>
              <Picker name="hours" data={hours} onChange={columnChange} />
              <Picker name="minutes" data={minutes} />
            </Picker.Group>
            <button type="button" onClick={() => setValue({ hours: '11', minutes: '45' })}>
              set
            </button>
          </>
        );
      }
      const { container, getByRole } = render(<Controlled />);
      const [hoursBox, minutesBox] = listboxes(container);
      expect(selected(hoursBox)).toBe('08');

      press(hoursBox, 'ArrowDown');
      expect(columnChange).toHaveBeenLastCalledWith('09');
      expect(selected(hoursBox)).toBe('09');

      fireEvent.click(getByRole('button', { name: 'set' }));
      act(() => {
        jest.advanceTimersByTime(1000);
      });
      expect(selected(hoursBox)).toBe('11');
      expect(selected(minutesBox)).toBe('45');
    });

    it('leaves a column with its own value alone', () => {
      const { container } = render(
        <Picker.Group value={{ hours: '08' }}>
          <Picker name="hours" data={hours} value="11" />
        </Picker.Group>
      );
      expect(selected(listboxes(container)[0])).toBe('11');
    });

    it('reports the item a column without a value shows after onLoadMore prepends', () => {
      const onChange = jest.fn();
      const years = (from: number, to: number) =>
        Array.from({ length: to - from + 1 }, (_, i) => from + i);
      function Group() {
        const [data, setData] = React.useState(years(2016, 2036));
        return (
          <Picker.Group loop={false} onChange={onChange}>
            <Picker
              name="year"
              data={data}
              onLoadMore={(direction) => {
                if (direction === 'start') {
                  setData((current) => [...years(current[0] - 20, current[0] - 1), ...current]);
                }
              }}
            />
            <Picker name="minutes" data={minutes} />
          </Picker.Group>
        );
      }
      const { container } = render(<Group />);
      const [yearBox, minutesBox] = listboxes(container);
      // The column starts on 2016, asks for more and keeps 2016 at the centre.
      expect(selected(yearBox)).toBe('2016');
      press(minutesBox, 'ArrowDown');
      expect(onChange).toHaveBeenLastCalledWith({ year: 2016, minutes: '15' });
      expect(selected(yearBox)).toBe('2016');
    });

    it('lets a flick finish when another column changes in flight', () => {
      const hourData = Array.from({ length: 24 }, (_, i) => i);
      const frame = () =>
        act(() => {
          jest.advanceTimersByTime(16);
        });
      // A group with no value: flick the hours up, optionally step the minutes at frame 6.
      const flight = (stepMinutes: boolean) => {
        const onChange = jest.fn();
        const { container, unmount } = render(
          <Picker.Group loop={false} onChange={onChange}>
            <Picker name="hours" data={hourData} />
            <Picker name="minutes" data={minutes} />
          </Picker.Group>
        );
        const [hoursBox, minutesBox] = listboxes(container);
        fireEvent.mouseDown(hoursBox, { clientY: 300 });
        for (let step = 1; step <= 4; step++) {
          frame();
          fireEvent.mouseMove(window, { clientY: 300 - step * 60 });
        }
        fireEvent.mouseUp(window);
        for (let f = 0; f < 260; f++) {
          if (stepMinutes && f === 6) {
            fireEvent.keyDown(minutesBox, { key: 'ArrowDown' });
          }
          frame();
        }
        const landed = selected(hoursBox);
        const last = onChange.mock.calls[onChange.mock.calls.length - 1]?.[0];
        unmount();
        return { landed, last };
      };
      const control = flight(false);
      const interrupted = flight(true);
      expect(Number(control.landed)).toBeGreaterThan(5);
      expect(interrupted.landed).toBe(control.landed);
      expect(interrupted.last).toEqual({ hours: Number(control.landed), minutes: '15' });
    });

    it('carries a column whose data arrived after another column changed', () => {
      const onChange = jest.fn();
      function Async() {
        const [cities, setCities] = React.useState<string[]>([]);
        return (
          <>
            <Picker.Group loop={false} onChange={onChange}>
              <Picker name="city" data={cities} />
              <Picker name="minutes" data={minutes} />
            </Picker.Group>
            <button type="button" onClick={() => setCities(['Rome', 'Milan'])}>
              load
            </button>
          </>
        );
      }
      const { container, getByRole } = render(<Async />);
      const minutesBox = listboxes(container)[1];
      press(minutesBox, 'ArrowDown');
      fireEvent.click(getByRole('button', { name: 'load' }));
      press(minutesBox, 'ArrowDown');
      expect(onChange).toHaveBeenLastCalledWith({ city: 'Rome', minutes: '30' });
    });

    it.each(['uncontrolled', 'controlled'])(
      'drops the key of a column that unmounts, %s (#81)',
      (mode) => {
        const onChange = jest.fn();
        function Removable() {
          const [showMinutes, setShowMinutes] = React.useState(true);
          const [value, setValue] = React.useState<Record<string, unknown>>({
            hours: '10',
            minutes: '30',
          });
          const control =
            mode === 'controlled'
              ? {
                  value,
                  onChange: (next: Record<string, unknown>) => {
                    onChange(next);
                    setValue(next);
                  },
                }
              : { defaultValue: { hours: '10', minutes: '30' }, onChange };
          return (
            <>
              <Picker.Group {...control}>
                <Picker name="hours" data={hours} />
                {showMinutes && <Picker name="minutes" data={minutes} />}
              </Picker.Group>
              <button type="button" onClick={() => setShowMinutes(false)}>
                hide
              </button>
            </>
          );
        }
        const { container, getByRole } = render(<Removable />);
        press(listboxes(container)[0], 'ArrowDown');
        expect(onChange).toHaveBeenLastCalledWith({ hours: '11', minutes: '30' });
        fireEvent.click(getByRole('button', { name: 'hide' }));
        press(listboxes(container)[0], 'ArrowUp');
        expect(onChange).toHaveBeenLastCalledWith({ hours: '10' });
      }
    );

    // From 24 h to 12 h in one update: the hours are replaced, so the hour column reports its new
    // item from the commit that mounts the period column with its value. StrictMode remounts the
    // columns' effects, as the docs site's dev server does.
    it.each([false, true])(
      'keeps the key of a column that mounts in the same commit as a change (StrictMode: %s)',
      (strict) => {
        jest.useFakeTimers();
        const onChange = jest.fn();
        const h24 = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
        const h12 = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));
        function Hours() {
          const [twelve, setTwelve] = React.useState(false);
          const [value, setValue] = React.useState<Record<string, unknown>>({ hour: '15' });
          return (
            <>
              <Picker.Group
                value={value}
                onChange={(next) => {
                  onChange(next);
                  setValue(next);
                }}
              >
                <Picker name="hour" data={twelve ? h12 : h24} loop={false} />
                {twelve && <Picker name="period" data={['AM', 'PM']} loop={false} />}
              </Picker.Group>
              <button
                type="button"
                onClick={() => {
                  setTwelve(true);
                  setValue((v) => ({ ...v, period: 'PM' }));
                }}
              >
                12h
              </button>
            </>
          );
        }
        const { container, getByRole } = render(
          strict ? (
            <React.StrictMode>
              <Hours />
            </React.StrictMode>
          ) : (
            <Hours />
          )
        );
        fireEvent.click(getByRole('button', { name: '12h' }));
        act(() => {
          jest.advanceTimersByTime(1000);
        });
        jest.useRealTimers();
        expect(onChange.mock.calls[0]).toEqual([{ hour: '12', period: 'PM' }]);
        expect(
          listboxes(container).map((box) => box.querySelector('[data-selected]')?.textContent)
        ).toEqual(['12', 'PM']);
      }
    );

    // A column that mounts again under its own name (a key that follows the format) leaves the
    // group as the old instance unmounts, after the new one joined in its render: the name stays.
    it('keeps the key of a column remounted by key in the commit of a change', () => {
      jest.useFakeTimers();
      const onChange = jest.fn();
      const h24 = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
      const h12 = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));
      function Remounted() {
        const [twelve, setTwelve] = React.useState(false);
        const [value, setValue] = React.useState<Record<string, unknown>>({
          hour: '15',
          minute: '30',
        });
        return (
          <>
            <Picker.Group
              value={value}
              onChange={(next) => {
                onChange(next);
                setValue(next);
              }}
            >
              <Picker name="hour" data={twelve ? h12 : h24} loop={false} />
              <Picker
                key={twelve ? 'm12' : 'm24'}
                name="minute"
                data={['00', '15', '30', '45']}
                loop={false}
              />
            </Picker.Group>
            <button type="button" onClick={() => setTwelve(true)}>
              12h
            </button>
          </>
        );
      }
      const { container, getByRole } = render(<Remounted />);
      fireEvent.click(getByRole('button', { name: '12h' }));
      act(() => {
        jest.advanceTimersByTime(1000);
      });
      jest.useRealTimers();
      expect(onChange.mock.calls[0]).toEqual([{ hour: '12', minute: '30' }]);
      expect(
        listboxes(container).map((box) => box.querySelector('[data-selected]')?.textContent)
      ).toEqual(['12', '30']);
    });

    it("reports a column's own value, not the group's, in onChange", () => {
      const onChange = jest.fn();
      const { container } = render(
        <Picker.Group defaultValue={{ hours: '08' }} loop={false} onChange={onChange}>
          <Picker name="hours" data={hours} value="11" />
          <Picker name="minutes" data={minutes} />
        </Picker.Group>
      );
      press(listboxes(container)[1], 'ArrowDown');
      expect(onChange).toHaveBeenLastCalledWith({ hours: '11', minutes: '15' });
    });
  });

  describe('onLoadMore and the bounded render window (#27)', () => {
    it("runs a jump of more than one item without the items' CSS transition", () => {
      jest.useFakeTimers();
      const frames = (count: number) => {
        for (let i = 0; i < count; i++) {
          act(() => {
            jest.advanceTimersByTime(16);
          });
        }
      };
      try {
        const data = Array.from({ length: 30 }, (_, i) => `i${i}`);
        const { container } = render(<Picker data={data} defaultValue="i5" loop={false} />);
        frames(30);
        const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
        const transitions = () =>
          Array.from(listbox.querySelectorAll<HTMLElement>('[role="option"]')).map(
            (item) => item.style.transition
          );
        // One step keeps the items' transition: the window covers it.
        fireEvent.keyDown(listbox, { key: 'ArrowDown' });
        frames(1);
        expect(transitions().every((transition) => transition === '')).toBe(true);
        frames(30);
        // A jump to the end would draw the items behind the animation and leave the wheel empty.
        fireEvent.keyDown(listbox, { key: 'End' });
        frames(1);
        expect(transitions().every((transition) => transition === 'none')).toBe(true);
        frames(40);
        expect(listbox.querySelector('[data-selected]')).toHaveTextContent('i29');
        expect(transitions().every((transition) => transition === '')).toBe(true);
      } finally {
        jest.useRealTimers();
      }
    });

    const range = (from: number, to: number) =>
      Array.from({ length: to - from + 1 }, (_, i) => from + i);

    const options = (container: HTMLElement) => container.querySelectorAll('[role="option"]');

    const selected = (container: HTMLElement) =>
      container.querySelector('[role="option"][data-selected]')?.textContent ?? null;

    it('renders a window around the centre, not half the data', () => {
      const { container } = render(
        <Picker data={range(1, 1000)} defaultValue={500} visibleItems={5} loop={false} />
      );
      // 5 visible plus 2 per side
      expect(options(container).length).toBeLessThanOrEqual(9);
      expect(selected(container)).toBe('500');
    });

    it('keeps the window bounded with loop too, wrapping at the ends', () => {
      const { container } = render(
        <Picker data={range(1, 1000)} defaultValue={1} visibleItems={3} />
      );
      const texts = Array.from(options(container)).map((o) => o.textContent);
      expect(texts.length).toBeLessThanOrEqual(7);
      expect(texts).toContain('1000');
      expect(texts).toContain('2');
    });

    it('asks for more once per edge and per data length', () => {
      const onLoadMore = jest.fn();
      // A harness keeps the Picker mounted: the helper's rerender recreates the tree.
      function Harness() {
        const [data, setData] = React.useState(range(1, 10));
        const [, setTick] = React.useState(0);
        return (
          <>
            <Picker data={data} defaultValue={9} loop={false} onLoadMore={onLoadMore} />
            <button type="button" onClick={() => setTick((t) => t + 1)}>
              same
            </button>
            <button type="button" onClick={() => setData((d) => [...d, 11])}>
              longer
            </button>
          </>
        );
      }
      const { getByRole } = render(<Harness />);
      expect(onLoadMore).toHaveBeenCalledTimes(1);
      expect(onLoadMore).toHaveBeenCalledWith('end');

      fireEvent.click(getByRole('button', { name: 'same' }));
      expect(onLoadMore).toHaveBeenCalledTimes(1);

      fireEvent.click(getByRole('button', { name: 'longer' }));
      expect(onLoadMore).toHaveBeenCalledTimes(2);
    });

    it('asks for the start edge and honours loadMoreThreshold', () => {
      const onLoadMore = jest.fn();
      render(
        <Picker
          data={range(1, 20)}
          defaultValue={2}
          loop={false}
          loadMoreThreshold={1}
          onLoadMore={onLoadMore}
        />
      );
      expect(onLoadMore).toHaveBeenCalledWith('start');
      expect(onLoadMore).not.toHaveBeenCalledWith('end');

      const far = jest.fn();
      render(
        <Picker
          data={range(1, 20)}
          defaultValue={4}
          loop={false}
          loadMoreThreshold={2}
          onLoadMore={far}
        />
      );
      expect(far).not.toHaveBeenCalled();
    });

    it('never asks with loop', () => {
      const onLoadMore = jest.fn();
      render(<Picker data={range(1, 10)} defaultValue={1} onLoadMore={onLoadMore} />);
      expect(onLoadMore).not.toHaveBeenCalled();
    });

    it('keeps the selected item in place when items are prepended', () => {
      const onChange = jest.fn();
      const asked: string[] = [];
      function Years() {
        const [years, setYears] = React.useState(range(2000, 2010));
        return (
          <Picker
            data={years}
            value={2001}
            loop={false}
            animate={false}
            onChange={onChange}
            onLoadMore={(direction) => {
              asked.push(direction);
              if (direction === 'start') {
                setYears((current) => [...range(current[0] - 10, current[0] - 1), ...current]);
              }
            }}
          />
        );
      }
      const { container } = render(<Years />);
      expect(selected(container)).toBe('2001');
      const texts = Array.from(options(container)).map((o) => o.textContent);
      expect(texts).toContain('2000');
      expect(texts).toContain('1999');
      expect(onChange).not.toHaveBeenCalled();
      // Asked once: the prepend moved the wheel 10 items away from the start edge.
      expect(asked).toEqual(['start']);
    });

    it('snaps the wheel to the item on screen when its last step loads more', () => {
      jest.useFakeTimers();
      const onChange = jest.fn();
      function Years() {
        const [years, setYears] = React.useState(range(2016, 2036));
        return (
          <Picker
            data={years}
            defaultValue={2026}
            loop={false}
            onChange={onChange}
            onLoadMore={(direction) => {
              if (direction === 'start') {
                setYears((current) => [...range(current[0] - 20, current[0] - 1), ...current]);
              }
            }}
          />
        );
      }
      const { container } = render(<Years />);
      const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
      // 0.2 item per step at the default 40px: 33 steps up end on 2019, the step that asks for
      // more (2019 is 3 items from the start edge).
      for (let step = 0; step < 33; step++) {
        fireEvent.wheel(listbox, { deltaY: -100 });
      }
      act(() => {
        jest.advanceTimersByTime(1500);
      });
      expect(selected(container)).toBe('2019');
      expect(onChange).toHaveBeenLastCalledWith(2019);
      jest.useRealTimers();
    });

    it('reports the item on screen when a flick ends by loading more', () => {
      jest.useFakeTimers();
      const onChange = jest.fn();
      function Years() {
        const [years, setYears] = React.useState(range(2016, 2036));
        return (
          <Picker
            data={years}
            defaultValue={2026}
            loop={false}
            loadMoreThreshold={0}
            onChange={onChange}
            onLoadMore={(direction) => {
              if (direction === 'start') {
                setYears((current) => [...range(current[0] - 20, current[0] - 1), ...current]);
              }
            }}
          />
        );
      }
      const { container } = render(<Years />);
      const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
      // A quick downward flick whose momentum ends by bouncing on the start edge: that last
      // frame is the one that asks for more, between the snap and its deferred onChange. A glide
      // whose frame lands just inside the edge asks for more mid-flight and glides on into the
      // new items instead, so the flick is strong enough to jump the edge in one frame.
      fireEvent.mouseDown(listbox, { clientY: 100 });
      for (let step = 1; step <= 4; step++) {
        act(() => {
          jest.advanceTimersByTime(16);
        });
        fireEvent.mouseMove(window, { clientY: 100 + step * 70 });
      }
      fireEvent.mouseUp(window);
      // Frame by frame, so React commits between animation frames as in a browser.
      for (let frame = 0; frame < 200; frame++) {
        act(() => {
          jest.advanceTimersByTime(16);
        });
      }
      expect(onChange).toHaveBeenCalled();
      expect(String(onChange.mock.calls[onChange.mock.calls.length - 1][0])).toBe(
        selected(container)
      );
      // The wheel stops on 2016, the start edge before the prepend, which stays in place.
      expect(selected(container)).toBe('2016');
      expect(Array.from(options(container)).map((o) => o.textContent)).toContain('2015');
      jest.useRealTimers();
    });

    it('renders enough items for the largest responsive count', () => {
      const { container } = render(
        <Picker data={range(1, 100)} defaultValue={50} visibleItems={{ base: 3, md: 9 }} />
      );
      // 9 visible plus 2 per side, before the count is read back from CSS
      expect(options(container).length).toBeGreaterThanOrEqual(13);
    });

    // A held key repeats faster than the wheel turns: its target nears the edge well before the
    // wheel does, so more is asked from the target, and the presses go on into the new items.
    // At 0 ms the wheel has not moved at all when the target gets there.
    it.each([0, 18, 24])('asks for more ahead of keys pressed every %i ms', (gap) => {
      jest.useFakeTimers();
      const onChange = jest.fn();
      const asked: string[] = [];
      function Years() {
        const [years, setYears] = React.useState(range(2016, 2036));
        return (
          <Picker
            data={years}
            defaultValue={2026}
            loop={false}
            onChange={onChange}
            onLoadMore={(direction) => {
              asked.push(direction);
              if (direction === 'start') {
                setYears((current) => [...range(current[0] - 20, current[0] - 1), ...current]);
              }
            }}
          />
        );
      }
      const { container } = render(<Years />);
      const listbox = container.querySelector<HTMLElement>('[role="listbox"]')!;
      for (let key = 0; key < 12; key++) {
        fireEvent.keyDown(listbox, { key: 'ArrowUp' });
        act(() => {
          jest.advanceTimersByTime(gap);
        });
      }
      act(() => {
        jest.advanceTimersByTime(1000);
      });
      jest.useRealTimers();
      expect(selected(container)).toBe('2014');
      expect(onChange).toHaveBeenLastCalledWith(2014);
      expect(asked).toEqual(['start']);
    });

    it('keeps an uncontrolled picker on its item when items are prepended', () => {
      function Harness() {
        const [data, setData] = React.useState(range(2000, 2010));
        return (
          <>
            <Picker data={data} defaultValue={2005} loop={false} />
            <button type="button" onClick={() => setData(range(1990, 2010))}>
              prepend
            </button>
          </>
        );
      }
      const { container, getByRole } = render(<Harness />);
      expect(selected(container)).toBe('2005');
      fireEvent.click(getByRole('button', { name: 'prepend' }));
      expect(selected(container)).toBe('2005');
    });
  });
});
