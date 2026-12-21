import { Picker } from '@gfazioli/mantine-picker';
import { Box, Code, Select, Stack } from '@mantine/core';
import { useMounted } from '@mantine/hooks';
import { MantineDemo } from '@mantinex/demo';
import { useState } from 'react';

function Demo() {
  // Reads the clock: render after mount, so the server's HTML matches the browser's.
  const mounted = useMounted();
  const [value, setValue] = useState<string | number | null>(
    new Date().toLocaleString('en-US', { month: 'long' })
  );
  const data = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];

  if (!mounted) {
    return <Box h={400} />;
  }

  return (
    <Stack align="center" justify="space-between" h={400}>
      <Picker onChange={setValue} value={value ?? undefined} data={data} />
      <Code>Value: {value}</Code>
      <Select data={data} label="Select value" placeholder="Select value" onChange={setValue} />
    </Stack>
  );
}

const code = `
import { useState } from 'react';
import { Picker } from '@gfazioli/mantine-picker';
import { Box, Code, Select, Stack } from '@mantine/core';
import { useMounted } from '@mantine/hooks';

function Demo() {
  // Reads the clock: render after mount, so the server's HTML matches the browser's.
  const mounted = useMounted();
  const [value, setValue] = useState<string | number | null>(
    new Date().toLocaleString('en-US', { month: 'long' })
  );
  const data = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];

  if (!mounted) {
    return <Box h={400} />;
  }

  return (
    <Stack align="center" justify="space-between" h={400}>
      <Picker onChange={setValue} value={value ?? undefined} data={data} />
      <Code>Value: {value}</Code>
      <Select data={data} label="Select value" placeholder="Select value" onChange={setValue} />
    </Stack>
  );
}
`;

export const onChange: MantineDemo = {
  type: 'code',
  component: Demo,
  code,
  defaultExpanded: false,
};
