import { Picker, type PickerGroupValue } from '@gfazioli/mantine-picker';
import { Code, Stack } from '@mantine/core';
import { MantineDemo } from '@mantinex/demo';
import { useState } from 'react';

const hours = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const minutes = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

function Demo() {
  const [value, setValue] = useState<PickerGroupValue>({ hours: '09', minutes: '41' });

  return (
    <Stack align="center">
      <Picker.Group
        value={value}
        onChange={setValue}
        separator=":"
        w={200}
        size="xl"
        visibleItems={5}
        withMask
      >
        <Picker name="hours" data={hours} />
        <Picker name="minutes" data={minutes} />
      </Picker.Group>
      <Code>{JSON.stringify(value)}</Code>
    </Stack>
  );
}

const code = `
import { Picker, type PickerGroupValue } from '@gfazioli/mantine-picker';
import { Code, Stack } from '@mantine/core';
import { useState } from 'react';

const hours = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const minutes = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

function Demo() {
  const [value, setValue] = useState<PickerGroupValue>({ hours: '09', minutes: '41' });

  return (
    <Stack align="center">
      <Picker.Group
        value={value}
        onChange={setValue}
        separator=":"
        w={200}
        size="xl"
        visibleItems={5}
        withMask
      >
        <Picker name="hours" data={hours} />
        <Picker name="minutes" data={minutes} />
      </Picker.Group>
      <Code>{JSON.stringify(value)}</Code>
    </Stack>
  );
}
`;

export const pickerGroup: MantineDemo = {
  type: 'code',
  component: Demo,
  code,
  defaultExpanded: false,
};
