import { fireEvent, render, screen } from '@testing-library/react-native';

import * as Haptics from 'expo-haptics';

import { usePrefs } from '@/data/prefs';
import { Button } from '@/ui/Button';
import { ThemeProvider } from '@/ui/theme/ThemeProvider';

jest.mock('expo-haptics', () => ({ impactAsync: jest.fn(async () => {}), ImpactFeedbackStyle: { Light: 'light' } }));

beforeEach(() => jest.clearAllMocks());

const renderButton = (props: Partial<Parameters<typeof Button>[0]> = {}) => {
  const onPress = jest.fn();
  return {
    onPress,
    result: render(
      <ThemeProvider>
        <Button title="Unlock this spot" onPress={onPress} {...props} />
      </ThemeProvider>,
    ),
  };
};

test('shows its title and calls onPress once when pressed', async () => {
  const { onPress, result } = renderButton();
  await result;
  await fireEvent.press(screen.getByText('Unlock this spot'));
  expect(onPress).toHaveBeenCalledTimes(1);
});

test('does not call onPress when disabled', async () => {
  const { onPress, result } = renderButton({ disabled: true });
  await result;
  await fireEvent.press(screen.getByText('Unlock this spot'));
  expect(onPress).not.toHaveBeenCalled();
});

test('shows a spinner while loading', async () => {
  const { result } = renderButton({ loading: true });
  await result;
  expect(screen.getByTestId('button-spinner')).toBeTruthy();
});

test('the haptics setting also applies to buttons', async () => {
  usePrefs.setState({ haptics: false });
  const { result } = renderButton();
  await result;
  await fireEvent.press(screen.getByText('Unlock this spot'));
  expect(Haptics.impactAsync).not.toHaveBeenCalled();
  usePrefs.setState({ haptics: true });
  await fireEvent.press(screen.getByText('Unlock this spot'));
  expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
});
