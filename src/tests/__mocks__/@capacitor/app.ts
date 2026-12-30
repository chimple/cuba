export const App = {
  exitApp: jest.fn(),
  addListener: jest.fn(() => ({
    remove: jest.fn(),
  })),
};
