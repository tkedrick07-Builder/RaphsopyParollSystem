// Jest setup for React Testing Library
import '@testing-library/jest-dom';

// Stub URL.createObjectURL used by downloads
if (!global.URL.createObjectURL) {
  global.URL.createObjectURL = () => 'blob:mock';
}

// Suppress noisy act warnings and router future flags in test output
const originalError = console.error;
console.error = (...args) => {
  const msg = args && args[0] ? String(args[0]) : '';
  if (
    msg.includes('not wrapped in act(') ||
    msg.includes('ReactDOMTestUtils.act is deprecated') ||
    msg.includes('React Router Future Flag Warning')
  ) {
    return;
  }
  originalError(...args);
};

const originalWarn = console.warn;
console.warn = (...args) => {
  const msg = args && args[0] ? String(args[0]) : '';
  if (msg.includes('React Router Future Flag Warning')) return;
  originalWarn(...args);
};
