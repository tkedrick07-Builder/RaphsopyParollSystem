import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import { act } from 'react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from 'react-query';

// Mock auth to allow access to server exports
jest.mock('../../lib/auth/AuthContext', () => ({
  useAuth: () => ({ hasRole: () => true })
}));

// Mock route params
jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useParams: () => ({ id: 'run-123' })
}));

// Mock export profiles API used by FormatExportControls
jest.mock('../exportProfiles/api', () => ({
  listExportProfiles: jest.fn(async () => ({ results: [
    { id: 'prof1', category: 'bank', format_key: 'stanbic', delimiter: 'tab', columns: [] },
    { id: 'prof2', category: 'statutory', format_key: 'zra', delimiter: 'csv', columns: [] }
  ] }))
}));

// Mock payroll API used by RunDetail
const mockGetRun = jest.fn(async () => ({ id: 'run-123', period_year: 2025, period_month: 8, status: 'completed', employee_count: 0 }));
const mockListSlips = jest.fn(async () => ({ results: [], totalPages: 1 }));
const mockDownload = jest.fn(async () => new Blob(["id,name\n"], { type: 'text/csv' }));

jest.mock('./api', () => ({
  getPayrollRun: (...args) => mockGetRun(...args),
  listRunPayslips: (...args) => mockListSlips(...args),
  downloadRunExport: (...args) => mockDownload(...args),
}));

import RunDetail from './RunDetail';

function renderWithProviders(ui) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={["/payroll/runs/run-123"]}>
        {ui}
      </MemoryRouter>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  try { localStorage.clear(); } catch (_) {}
});

test('server exports download triggers with default format and params', async () => {
renderWithProviders(<RunDetail />);

  await screen.findByText(/Server exports \(with formats\)/i);

  // Trigger default download (bank, generic, csv)
  const defaultButton = await screen.findByRole('button', { name: /Download bank \(generic\)/i });
  await act(async () => { await userEvent.click(defaultButton); });

  expect(mockDownload).toHaveBeenCalled();
  const args = mockDownload.mock.calls[0];
  expect(args[0]).toBe('run-123');
  expect(args[1]).toBe('bank');
  expect(args[2]).toMatchObject({ format: 'generic', delimiter: 'csv' });
});
