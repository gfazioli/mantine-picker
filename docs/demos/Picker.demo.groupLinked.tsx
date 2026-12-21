import { Picker, type PickerGroupValue } from '@gfazioli/mantine-picker';
import { Stack, Text } from '@mantine/core';
import { MantineDemo } from '@mantinex/demo';
import { useState } from 'react';

const cities: Record<string, string[]> = {
  Italy: ['Rome', 'Milan', 'Naples', 'Turin', 'Palermo'],
  France: ['Paris', 'Lyon', 'Marseille', 'Toulouse'],
  Japan: ['Tokyo', 'Osaka', 'Kyoto', 'Sapporo', 'Nagoya'],
};

function Demo() {
  const [value, setValue] = useState<PickerGroupValue>({ country: 'Italy', city: 'Rome' });

  // A new country resets the city to that country's first one.
  const handleChange = (next: PickerGroupValue) =>
    setValue(
      next.country === value.country
        ? next
        : { country: next.country, city: cities[next.country][0] }
    );

  return (
    <Stack align="center">
      <Picker.Group value={value} onChange={handleChange} w={320} loop={false} withMask>
        <Picker name="country" data={Object.keys(cities)} />
        <Picker name="city" data={cities[value.country]} />
      </Picker.Group>
      <Text size="sm">
        {value.city}, {value.country}
      </Text>
    </Stack>
  );
}

const code = `
import { Picker, type PickerGroupValue } from '@gfazioli/mantine-picker';
import { Stack, Text } from '@mantine/core';
import { useState } from 'react';

const cities: Record<string, string[]> = {
  Italy: ['Rome', 'Milan', 'Naples', 'Turin', 'Palermo'],
  France: ['Paris', 'Lyon', 'Marseille', 'Toulouse'],
  Japan: ['Tokyo', 'Osaka', 'Kyoto', 'Sapporo', 'Nagoya'],
};

function Demo() {
  const [value, setValue] = useState<PickerGroupValue>({ country: 'Italy', city: 'Rome' });

  // A new country resets the city to that country's first one.
  const handleChange = (next: PickerGroupValue) =>
    setValue(
      next.country === value.country ? next : { country: next.country, city: cities[next.country][0] }
    );

  return (
    <Stack align="center">
      <Picker.Group value={value} onChange={handleChange} w={320} loop={false} withMask>
        <Picker name="country" data={Object.keys(cities)} />
        <Picker name="city" data={cities[value.country]} />
      </Picker.Group>
      <Text size="sm">
        {value.city}, {value.country}
      </Text>
    </Stack>
  );
}
`;

export const pickerGroupLinked: MantineDemo = {
  type: 'code',
  component: Demo,
  code,
  defaultExpanded: false,
};
