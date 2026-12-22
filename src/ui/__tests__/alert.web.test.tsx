import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { ThemeProvider } from '..';
import { Alert, AlertHost } from '../alert.web';

test('browser dialogs show their buttons, run the chosen one and then show the next dialog', async () => {
  const remove = jest.fn();
  await render(
    <ThemeProvider>
      <AlertHost />
    </ThemeProvider>,
  );
  await act(async () => {
    Alert.alert('Delete this post?', 'It is gone for good.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', onPress: remove }]);
    Alert.alert('Second');
  });
  expect(screen.getByText('It is gone for good.')).toBeTruthy();
  expect(screen.queryByText('Second')).toBeNull();
  await fireEvent.press(screen.getByText('Delete'));
  expect(remove).toHaveBeenCalledTimes(1);
  await fireEvent.press(screen.getByText('OK'));
  expect(screen.queryByText('Second')).toBeNull();
});
