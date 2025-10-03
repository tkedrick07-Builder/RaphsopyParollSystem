import api from '../../lib/api/client';

export async function get2faStatus() {
  const resp = await api.get('/auth/profile');
  return { enabled: !!resp?.data?.data?.user?.two_factor_enabled };
}

export async function setup2fa() {
  // Expects { otpauthUrl, qrCodeDataUrl } or similar from backend
  const resp = await api.get('/auth/2fa/setup');
  return resp.data?.data || {};
}

export async function enable2fa(token) {
  const resp = await api.post('/auth/2fa/enable', { token });
  return resp.data?.data || {};
}

export async function disable2fa(token) {
  const resp = await api.post('/auth/2fa/disable', { token });
  return resp.data?.data || {};
}

