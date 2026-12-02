import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, CircleAlert, ExternalLink, Link2, RefreshCw, ShieldCheck } from 'lucide-react';
import { coachStripe } from './supabaseClient';
import type { CoachStripeStatus, StripeOnlineSubscription } from './supabaseClient';
import './StripeConnectPanel.css';

type Props = {
  mode: 'demo' | 'account';
  language: 'en' | 'es';
  onStatusChange?: (status: CoachStripeStatus | null) => void;
};

export function StripeConnectPanel({ mode, language, onStatusChange }: Props) {
  const es = language === 'es';
  const [status, setStatus] = useState<CoachStripeStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const refresh = useCallback(async () => {
    if (mode !== 'account') return;
    setBusy(true);
    try {
      const next = await coachStripe.status();
      setStatus(next);
      onStatusChange?.(next);
      setNotice(next.chargesEnabled && next.payoutsEnabled
        ? (es ? 'Tu cuenta puede recibir pagos.' : 'Your account can accept payments.')
        : next.connected
          ? (es ? 'Stripe necesita completar algunos datos.' : 'Stripe needs a little more information.')
          : '');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : (es ? 'No pudimos revisar Stripe.' : 'Could not check Stripe.'));
    } finally {
      setBusy(false);
    }
  }, [mode, es, onStatusChange]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function connect() {
    setBusy(true);
    setNotice('');
    try {
      const result = await coachStripe.onboard();
      if (result.url) window.location.assign(result.url);
      else await refresh();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : (es ? 'No pudimos abrir Stripe.' : 'Could not open Stripe.'));
      setBusy(false);
    }
  }

  const active = Boolean(status?.chargesEnabled && status?.payoutsEnabled);
  const due = status?.requirementsDue?.length ?? 0;

  return (
    <section className="stripe-connect-card" aria-label={es ? 'Conectar Stripe' : 'Connect Stripe'}>
      <div className="stripe-connect-head">
        <div className="stripe-connect-icon"><ShieldCheck size={22} /></div>
        <div className="stripe-connect-copy">
          <span className="eyebrow">{es ? 'COBROS DE TUS CLIENTES' : 'YOUR CLIENT PAYMENTS'}</span>
          <h2>{es ? 'Conecta tu propio Stripe' : 'Connect your own Stripe'}</h2>
          <p>{es
            ? 'Tus clientes pagan directamente en tu cuenta. The Launch Era no recibe ni retiene el dinero de tus sesiones.'
            : 'Clients pay directly into your Stripe account. The Launch Era does not receive or hold your coaching funds.'}</p>
        </div>
        <span className={active ? 'stripe-connect-pill is-active' : status?.connected ? 'stripe-connect-pill is-attention' : 'stripe-connect-pill'}>
          {active ? (es ? 'Activo' : 'Active') : status?.connected ? (es ? 'Revisar' : 'Action needed') : (es ? 'Sin conectar' : 'Not connected')}
        </span>
      </div>

      {mode === 'demo' ? (
        <div className="stripe-connect-demo">{es ? 'La conexión se configura desde tu espacio privado, no desde la demostración.' : 'Connect Stripe from your private workspace, not from the sample preview.'}</div>
      ) : (
        <>
          {status?.connected && (
            <div className="stripe-connect-details">
              <span><CheckCircle2 size={15} />{es ? 'Cuenta vinculada' : 'Account linked'}</span>
              <span>{status.chargesEnabled ? (es ? 'Cobros habilitados' : 'Charges enabled') : (es ? 'Cobros pendientes' : 'Charges pending')}</span>
              <span>{status.payoutsEnabled ? (es ? 'Depósitos habilitados' : 'Payouts enabled') : (es ? 'Depósitos pendientes' : 'Payouts pending')}</span>
            </div>
          )}
          {due > 0 && <p className="stripe-connect-due"><CircleAlert size={15}/>{es ? 'Stripe solicita información adicional para activar los cobros.' : 'Stripe needs additional information before payments are enabled.'}</p>}
          <div className="stripe-connect-actions">
            <button type="button" className="primary-button" onClick={() => void connect()} disabled={busy}>
              <Link2 size={16}/>{busy ? (es ? 'Abriendo…' : 'Opening…') : status?.connected ? (es ? 'Continuar configuración de Stripe' : 'Continue Stripe setup') : (es ? 'Conectar Stripe' : 'Connect Stripe')}
            </button>
            <button type="button" className="secondary-button" onClick={() => void refresh()} disabled={busy}>
              <RefreshCw size={15}/>{es ? 'Actualizar estado' : 'Refresh status'}
            </button>
            {active && <a className="stripe-connect-dashboard" href="https://dashboard.stripe.com/" target="_blank" rel="noopener noreferrer">{es ? 'Abrir Stripe' : 'Open Stripe'} <ExternalLink size={14}/></a>}
          </div>
          {notice && <p className="stripe-connect-notice" role="status">{notice}</p>}
        </>
      )}
      <p className="stripe-connect-foot">{es
        ? 'Configuración inicial para cuentas de Estados Unidos. Stripe verifica identidad, negocio y cuenta bancaria durante el proceso seguro.'
        : 'Initial setup supports U.S. accounts. Stripe securely verifies identity, business details and bank information during onboarding.'}</p>
    </section>
  );
}

type ActivityProps = { mode: 'demo' | 'account'; language: 'en' | 'es' };
export function StripePaymentsPanel({ mode, language }: ActivityProps) {
  const es = language === 'es';
  const [rows, setRows] = useState<any[]>([]);
  const [subscriptions, setSubscriptions] = useState<StripeOnlineSubscription[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (mode !== 'account') return;
    setBusy(true); setError('');
    try {
      const [paymentRows, subscriptionRows] = await Promise.all([coachStripe.payments(), coachStripe.subscriptions()]);
      setRows(paymentRows);
      setSubscriptions(subscriptionRows);
    }
    catch (cause) { setError(cause instanceof Error ? cause.message : (es ? 'No se pudieron cargar los pagos.' : 'Could not load payments.')); }
    finally { setBusy(false); }
  }, [mode, es]);

  useEffect(() => { void load(); }, [load]);

  if (mode === 'demo') return <section className="stripe-online-payments"><div className="stripe-online-heading"><div><span className="eyebrow">{es ? 'PAGOS ONLINE' : 'ONLINE PAYMENTS'}</span><h2>{es ? 'Pagos confirmados por Stripe' : 'Stripe-confirmed payments'}</h2></div></div><p>{es ? 'Los pagos reales aparecerán aquí después de conectar Stripe.' : 'Real payments will appear here after you connect Stripe.'}</p></section>;

  return (
    <section className="stripe-online-payments">
      <div className="stripe-online-heading">
        <div><span className="eyebrow">{es ? 'PAGOS ONLINE' : 'ONLINE PAYMENTS'}</span><h2>{es ? 'Confirmados por Stripe' : 'Confirmed by Stripe'}</h2></div>
        <button type="button" className="secondary-button" onClick={() => void load()} disabled={busy}><RefreshCw size={14}/>{es ? 'Actualizar' : 'Refresh'}</button>
      </div>
      {error && <p className="stripe-online-error" role="alert">{error}</p>}
      {busy && !rows.length ? <p className="stripe-online-empty">{es ? 'Cargando pagos…' : 'Loading payments…'}</p> : rows.length ? rows.map(row => (
        <div className="stripe-online-row" key={row.id}>
          <div><strong>{row.client_name || row.customer_email || (es ? 'Cliente' : 'Client')}</strong><span>{row.description || (row.payment_type === 'subscription' ? (es ? 'Membresía' : 'Membership') : (es ? 'Pago único' : 'One-time payment'))} · {new Date(row.paid_at || row.created_at).toLocaleDateString(es ? 'es-US' : 'en-US')}</span></div>
          <div className="stripe-online-amount"><strong>{new Intl.NumberFormat(es ? 'es-US' : 'en-US',{style:'currency',currency:String(row.currency||'usd').toUpperCase()}).format(Number(row.amount||0)/100)}</strong><span className={'stripe-payment-status '+String(row.status)}>{row.status === 'succeeded' ? (es ? 'Pagado' : 'Paid') : row.status === 'failed' ? (es ? 'Fallido' : 'Failed') : row.status === 'refunded' ? (es ? 'Reembolsado' : 'Refunded') : row.status === 'partially_refunded' ? (es ? 'Reembolso parcial' : 'Partially refunded') : (es ? 'Pendiente' : 'Pending')}</span></div>
        </div>
      )) : <p className="stripe-online-empty">{es ? 'Todavía no hay pagos online confirmados.' : 'No Stripe-confirmed online payments yet.'}</p>}
      <div className="stripe-subscription-heading"><strong>{es ? 'Suscripciones de clientes' : 'Client subscriptions'}</strong><span>{subscriptions.length}</span></div>
      {subscriptions.length ? subscriptions.map(subscription => (
        <div className="stripe-online-row" key={subscription.id}>
          <div><strong>{subscription.client_name || (es ? 'Cliente' : 'Client')}</strong><span>{es ? 'Membresía' : 'Membership'} · {subscription.current_period_end ? (es ? 'Periodo hasta ' : 'Period through ') + new Date(subscription.current_period_end).toLocaleDateString(es ? 'es-US' : 'en-US') : (es ? 'Sin fecha de renovación' : 'No renewal date')}</span></div>
          <div className="stripe-online-amount"><span className={'stripe-payment-status '+subscription.status}>{subscription.status.replaceAll('_',' ')}</span><span>{subscription.cancel_at_period_end ? (es ? 'Cancela al finalizar el periodo' : 'Cancels at period end') : ''}</span></div>
        </div>
      )) : <p className="stripe-online-empty">{es ? 'Todavía no hay suscripciones conectadas.' : 'No connected client subscriptions yet.'}</p>}
    </section>
  );
}
