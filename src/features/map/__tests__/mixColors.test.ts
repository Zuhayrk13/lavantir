import { mixColors } from '../mapStyles';

test('mixes the fog into the colour of the sea', () => {
  expect(mixColors('#000000', '#ffffff', 0.5)).toBe('#808080');
  expect(mixColors('#74c6dc', '#4a5866', 0)).toBe('#74c6dc');
});
