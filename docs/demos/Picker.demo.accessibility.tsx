import { Picker } from '@gfazioli/mantine-picker';
import { MantineDemo } from '@mantinex/demo';

const hours = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));

function Demo() {
  return (
    <Picker
      w={120}
      id="alarm-hour"
      data={hours}
      defaultValue="07"
      label="Alarm hour"
      description="The hour the alarm rings"
      keyboardHint="Use the arrow keys to change the hour"
    />
  );
}

const code = `
import { Picker } from '@gfazioli/mantine-picker';

const hours = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));

function Demo() {
  return (
    <Picker
      w={120}
      id="alarm-hour"
      data={hours}
      defaultValue="07"
      label="Alarm hour"
      description="The hour the alarm rings"
      keyboardHint="Use the arrow keys to change the hour"
    />
  );
}
`;

export const accessibility: MantineDemo = {
  type: 'code',
  component: Demo,
  code,
  centered: true,
};
