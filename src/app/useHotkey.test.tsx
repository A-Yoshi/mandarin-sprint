import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useHotkey } from './useHotkey';

function Probe({ onM, onSpace, onShiftSpace }: Record<string, () => void>) {
  useHotkey('m', onM!);
  useHotkey(' ', onSpace!);
  useHotkey(' ', onShiftSpace!, { shift: true });
  return <input aria-label="answer" />;
}

describe('useHotkey', () => {
  it('fires for the key, separates Shift variants, and ignores typing in inputs', async () => {
    const onM = vi.fn();
    const onSpace = vi.fn();
    const onShiftSpace = vi.fn();
    const { getByLabelText } = render(
      <Probe onM={onM} onSpace={onSpace} onShiftSpace={onShiftSpace} />,
    );
    const user = userEvent.setup();

    await user.keyboard('m');
    expect(onM).toHaveBeenCalledTimes(1);

    await user.keyboard(' ');
    await user.keyboard('{Shift>} {/Shift}');
    expect(onSpace).toHaveBeenCalledTimes(1);
    expect(onShiftSpace).toHaveBeenCalledTimes(1);

    await user.click(getByLabelText('answer'));
    await user.keyboard('m');
    expect(onM).toHaveBeenCalledTimes(1);
  });
});
