import { Picker } from '@gfazioli/mantine-picker';
import { Center } from '@mantine/core';
import { MantineDemo } from '@mantinex/demo';

function Demo() {
  const data = ['Espresso', 'Ristretto', 'Lungo', 'Macchiato', 'Cappuccino', 'Latte'];

  return (
    <Center>
      <Picker
        w={240}
        data={data}
        visibleItems={5}
        withMask
        styles={{
          highlight: {
            backgroundColor: 'var(--mantine-color-orange-light)',
            borderRadius: 'var(--mantine-radius-xl)',
          },
          dividers: { display: 'none' },
          item: { fontFamily: 'var(--mantine-font-family-monospace)', letterSpacing: 1 },
        }}
      />
    </Center>
  );
}

const code = `
import { Picker } from '@gfazioli/mantine-picker';
import { Center } from '@mantine/core';

function Demo() {
  const data = ['Espresso', 'Ristretto', 'Lungo', 'Macchiato', 'Cappuccino', 'Latte'];

  return (
    <Center>
      <Picker
        w={240}
        data={data}
        visibleItems={5}
        withMask
        styles={{
          highlight: {
            backgroundColor: 'var(--mantine-color-orange-light)',
            borderRadius: 'var(--mantine-radius-xl)',
          },
          dividers: { display: 'none' },
          item: { fontFamily: 'var(--mantine-font-family-monospace)', letterSpacing: 1 },
        }}
      />
    </Center>
  );
}
`;

export const stylesApi: MantineDemo = {
  type: 'code',
  component: Demo,
  code,
  defaultExpanded: false,
};
