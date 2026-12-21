import { Picker } from '@gfazioli/mantine-picker';
import { Stack, Text } from '@mantine/core';
import { MantineDemo } from '@mantinex/demo';
import { useState } from 'react';

const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);

function Demo() {
  const [years, setYears] = useState(() => range(2016, 2036));
  const [year, setYear] = useState<string | number>(2026);

  // Twenty more years at whichever edge the wheel is getting close to.
  const handleLoadMore = (direction: 'start' | 'end') =>
    setYears((current) =>
      direction === 'start'
        ? [...range(current[0] - 20, current[0] - 1), ...current]
        : [...current, ...range(current[current.length - 1] + 1, current[current.length - 1] + 20)]
    );

  return (
    <Stack align="center">
      <Picker
        w={160}
        data={years}
        value={year}
        onChange={setYear}
        loop={false}
        onLoadMore={handleLoadMore}
        visibleItems={5}
        withMask
      />
      <Text size="sm">
        {years[0]} to {years[years.length - 1]}: {years.length} years loaded
      </Text>
    </Stack>
  );
}

const code = `
import { Picker } from '@gfazioli/mantine-picker';
import { Stack, Text } from '@mantine/core';
import { useState } from 'react';

const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);

function Demo() {
  const [years, setYears] = useState(() => range(2016, 2036));
  const [year, setYear] = useState<string | number>(2026);

  // Twenty more years at whichever edge the wheel is getting close to.
  const handleLoadMore = (direction: 'start' | 'end') =>
    setYears((current) =>
      direction === 'start'
        ? [...range(current[0] - 20, current[0] - 1), ...current]
        : [...current, ...range(current[current.length - 1] + 1, current[current.length - 1] + 20)]
    );

  return (
    <Stack align="center">
      <Picker
        w={160}
        data={years}
        value={year}
        onChange={setYear}
        loop={false}
        onLoadMore={handleLoadMore}
        visibleItems={5}
        withMask
      />
      <Text size="sm">
        {years[0]} to {years[years.length - 1]}: {years.length} years loaded
      </Text>
    </Stack>
  );
}
`;

export const loadMore: MantineDemo = {
  type: 'code',
  component: Demo,
  code,
  defaultExpanded: false,
};
