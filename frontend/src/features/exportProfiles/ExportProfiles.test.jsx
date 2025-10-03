import React, { act } from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

// Mock auth to allow manage permissions
jest.mock('../../lib/auth/AuthContext', () => ({
  useAuth: () => ({ hasRole: (roles) => Array.isArray(roles) ? roles.includes('hr_manager') : roles === 'hr_manager' })
}));

// Mock axios API client to avoid ESM import issues under Jest
jest.mock('../../lib/api/client', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() }
}));

// Mock API used by component
const mockList = jest.fn();
const mockCreate = jest.fn();
const mockUpdate = jest.fn();
const mockDelete = jest.fn();

jest.mock('./api', () => ({
  listExportProfiles: (...args) => mockList(...args),
  createExportProfile: (...args) => mockCreate(...args),
  updateExportProfile: (...args) => mockUpdate(...args),
  deleteExportProfile: (...args) => mockDelete(...args),
}));

import ExportProfiles from './ExportProfiles';

beforeEach(() => {
  jest.clearAllMocks();
});

test('shows error when columns JSON is invalid and prevents submit', async () => {
mockList.mockResolvedValue({ results: [] });
await act(async () => { render(<ExportProfiles />); });

  // Wait for list to load
  await screen.findByText(/Existing Profiles/i);

  // Fill form with invalid JSON
  const formatInput = screen.getByLabelText(/Format key/i);
await act(async () => { await userEvent.clear(formatInput); });
await act(async () => { await userEvent.type(formatInput, 'stanbic'); });

  const columnsTextarea = screen.getByLabelText(/Columns \(JSON array\)/i);
await act(async () => { await userEvent.clear(columnsTextarea); });
await act(async () => { fireEvent.change(columnsTextarea, { target: { value: 'not-json' } }); });

  const createBtn = screen.getByRole('button', { name: /Create/i });
await act(async () => { await userEvent.click(createBtn); });

  // Expect no API call
  expect(mockCreate).not.toHaveBeenCalled();
});

test('creates profile when columns JSON is valid', async () => {
  mockList.mockResolvedValue({ results: [] });
  mockCreate.mockResolvedValue({ id: '1' });

  render(<ExportProfiles />);
  await screen.findByText(/Existing Profiles/i);

  const formatInput = screen.getByLabelText(/Format key/i);
  await userEvent.clear(formatInput);
  await userEvent.type(formatInput, 'stanbic');

  const columnsTextarea = screen.getByLabelText(/Columns \(JSON array\)/i);
await act(async () => { await userEvent.clear(columnsTextarea); });
await act(async () => { fireEvent.change(columnsTextarea, { target: { value: '[{"header":"AccountNumber","source":"bank.account"}]' } }); });

await act(async () => { await userEvent.click(screen.getByRole('button', { name: /Create/i })); });

  await waitFor(() => expect(mockCreate).toHaveBeenCalled());
  const payload = mockCreate.mock.calls[0][0];
  expect(payload).toMatchObject({
    category: 'bank',
    format_key: 'stanbic',
    delimiter: 'csv',
  });
  expect(Array.isArray(payload.columns)).toBe(true);
});

test('PreviewPanel reflects selecting a profile (mocked) and disables manual format/delimiter', async () => {
  mockList.mockResolvedValue({ results: [
    { id: 'p1', category: 'bank', format_key: 'stanbic', delimiter: 'tab', columns: [] }
  ]});

  render(<ExportProfiles />);

  // Wait for test preview UI
  await screen.findByText(/Test export \(preview\)/i);

  // Select Kind Bank already default
  const profileSelect = screen.getByLabelText(/^Profile$/i);
// Wait for mocked option to appear then select
await screen.findByRole('option', { name: /stanbic \(tab\)/i });
await act(async () => { await userEvent.selectOptions(profileSelect, 'p1'); });

  // There are duplicate labels in the page (preview + form), pick the disabled ones in the preview panel
  const formatInputs = screen.getAllByLabelText(/^Format$/i);
  const formatInput = formatInputs.find(el => el.hasAttribute('disabled')) || formatInputs[0];
  const delimiterSelects = screen.getAllByLabelText(/^Delimiter$/i);
  const delimiterSelect = delimiterSelects.find(el => el.hasAttribute('disabled')) || delimiterSelects[0];

  expect(formatInput).toHaveValue('stanbic');
  expect(formatInput).toBeDisabled();
  expect(delimiterSelect).toHaveValue('tab');
  expect(delimiterSelect).toBeDisabled();
});
