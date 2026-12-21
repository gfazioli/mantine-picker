import { Picker } from '@gfazioli/mantine-picker';
import { Stack, Text } from '@mantine/core';
import { MantineDemo } from '@mantinex/demo';
import { useState } from 'react';

function Demo() {
  const sizes = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'];
  const [size, setSize] = useState<string | number>('M');

  return (
    <Stack align="center">
      <Picker
        data={sizes}
        value={size}
        onChange={setSize}
        orientation="horizontal"
        itemWidth={64}
        visibleItems={5}
        loop={false}
        withMask
      />
      <Text size="sm">Size: {size}</Text>
    </Stack>
  );
}

const code = `
import { Picker } from '@gfazioli/mantine-picker';
import { Stack, Text } from '@mantine/core';
import { useState } from 'react';

function Demo() {
  const sizes = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'];
  const [size, setSize] = useState<string | number>('M');

  return (
    <Stack align="center">
      <Picker
        data={sizes}
        value={size}
        onChange={setSize}
        orientation="horizontal"
        itemWidth={64}
        visibleItems={5}
        loop={false}
        withMask
      />
      <Text size="sm">Size: {size}</Text>
    </Stack>
  );
}
`;

export const horizontal: MantineDemo = {
  type: 'code',
  component: Demo,
  code,
  defaultExpanded: false,
};
