import { Picker } from '@gfazioli/mantine-picker';
import { Center } from '@mantine/core';
import { MantineDemo } from '@mantinex/demo';

function Demo() {
  const data = Array.from({ length: 20 }, (_, i) => `Item ${i + 1}`);

  return (
    <Center>
      <Picker
        w={220}
        data={data}
        itemHeight={{ base: 32, sm: 40, md: 48 }}
        visibleItems={{ base: 3, md: 5 }}
        withMask
      />
    </Center>
  );
}

const code = `
import { Picker } from '@gfazioli/mantine-picker';
import { Center } from '@mantine/core';

function Demo() {
  const data = Array.from({ length: 20 }, (_, i) => \`Item \${i + 1}\`);

  return (
    <Center>
      <Picker
        w={220}
        data={data}
        itemHeight={{ base: 32, sm: 40, md: 48 }}
        visibleItems={{ base: 3, md: 5 }}
        withMask
      />
    </Center>
  );
}
`;

export const responsive: MantineDemo = {
  type: 'code',
  component: Demo,
  code,
  defaultExpanded: false,
};
