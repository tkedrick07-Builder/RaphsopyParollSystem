import React from 'react';
import { useQuery } from 'react-query';
import { QRCodeCanvas } from 'qrcode.react';
import { get2faStatus, setup2fa, enable2fa, disable2fa } from './api';
import { notify } from '../../lib/ui/toast';
import { useConfirm } from '../../components/ConfirmProvider';

export default function TwoFactorManage() {
  const confirm = useConfirm();
  const { data: status, refetch } = useQuery(['2fa-status'], get2faStatus);
  const enabled = !!status?.enabled;

  const [loadingSetup, setLoadingSetup] = React.useState(false);
  const [setupData, setSetupData] = React.useState(null);
  const [token, setToken] = React.useState('');
  const [processing, setProcessing] = React.useState(false);

  const doSetup = async () => {
    setLoadingSetup(true);
    try {
      const data = await setup2fa();
      setSetupData(data);
      notify.info('Scan the QR and enter the 6-digit code.');
    } catch (e) {
      notify.error(e?.response?.data?.message || e.message || 'Failed to start 2FA setup');
    } finally {
      setLoadingSetup(false);
    }
  };

  const onEnable = async (e) => {
    e.preventDefault();
    if (!token) return;
    setProcessing(true);
    try {
      await enable2fa(token);
      notify.success('Two-factor enabled');
      setSetupData(null);
      setToken('');
      await refetch();
    } catch (e) {
      notify.error(e?.response?.data?.message || e.message || 'Failed to enable 2FA');
    } finally {
      setProcessing(false);
    }
  };

  const onDisable = async () => {
    const ok = await confirm({ title: 'Disable two-factor authentication?', message: 'You will no longer need a code at sign-in.', confirmText: 'Disable' });
    if (!ok) return;
    setProcessing(true);
    try {
      await disable2fa(token || undefined);
      notify.success('Two-factor disabled');
      setSetupData(null);
      setToken('');
      await refetch();
    } catch (e) {
      notify.error(e?.response?.data?.message || e.message || 'Failed to disable 2FA');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="card" style={{ maxWidth: 640 }}>
      <h2>Two-Factor Authentication</h2>
      {enabled ? (
        <div style={{ display: 'grid', gap: 12, marginTop: 12 }}>
          <div style={{ color: 'var(--color-muted)' }}>Status: Enabled</div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input placeholder="Enter current 2FA code (optional)" value={token} onChange={(e) => setToken(e.target.value)} style={{ padding: 10, borderRadius: 8, border: '1px solid #2b3759', background: '#0f1730', color: 'white', flex: 1 }} />
            <button className="button" type="button" onClick={onDisable} disabled={processing}>{processing ? 'Disabling…' : 'Disable 2FA'}</button>
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 12, marginTop: 12 }}>
          <div style={{ color: 'var(--color-muted)' }}>Status: Disabled</div>
          {!setupData ? (
            <button className="button" type="button" onClick={doSetup} disabled={loadingSetup}>{loadingSetup ? 'Preparing…' : 'Set up 2FA'}</button>
          ) : (
            <>
              <div>
                {setupData?.qrCodeDataUrl ? (
                  <img src={setupData.qrCodeDataUrl} alt="Scan QR" style={{ background: 'white', padding: 8, borderRadius: 8 }} />
                ) : setupData?.otpauthUrl ? (
                  <QRCodeCanvas value={setupData.otpauthUrl} includeMargin size={192} bgColor="#ffffff" />
                ) : null}
              </div>
              <form onSubmit={onEnable} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input placeholder="6-digit code" value={token} onChange={(e) => setToken(e.target.value)} inputMode="numeric" pattern="\d{6}" required style={{ padding: 10, borderRadius: 8, border: '1px solid #2b3759', background: '#0f1730', color: 'white', flex: 1 }} />
                <button className="button" type="submit" disabled={processing}>{processing ? 'Verifying…' : 'Enable 2FA'}</button>
              </form>
            </>
          )}
        </div>
      )}
    </div>
  );
}

