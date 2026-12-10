import 'react-native-gesture-handler/jestSetup';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('expo-crypto', () => ({ randomUUID: () => require('crypto').randomUUID() }));

jest.mock('@rnmapbox/maps', () => {
  const React = require('react');
  const Stub = ({ children }: { children?: React.ReactNode }) => React.createElement(React.Fragment, null, children);
  const Camera = React.forwardRef(() => null);
  return {
    __esModule: true,
    default: {
      setAccessToken: jest.fn(),
      MapView: Stub,
      Camera,
      RasterDemSource: Stub,
      Terrain: Stub,
      Atmosphere: Stub,
      ShapeSource: Stub,
      FillLayer: Stub,
      LocationPuck: Stub,
      MarkerView: Stub,
    },
  };
});

jest.mock('@gorhom/bottom-sheet', () => require('@gorhom/bottom-sheet/mock'));
