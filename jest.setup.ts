import 'react-native-gesture-handler/jestSetup';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('expo-crypto', () => ({ randomUUID: () => require('crypto').randomUUID() }));

jest.mock('@maplibre/maplibre-react-native', () => {
  const React = require('react');
  const Stub = ({ children }: { children?: React.ReactNode }) => React.createElement(React.Fragment, null, children);
  return { __esModule: true, Map: Stub, Camera: () => null, GeoJSONSource: Stub, Layer: () => null, Marker: Stub };
});

jest.mock('@gorhom/bottom-sheet', () => require('@gorhom/bottom-sheet/mock'));
