import { useEffect, useState } from 'react';
import { coachEmail } from './supabaseClient';

type Props = { language: 'en' | 'es'; onPreferencesChange?: (preferences: Preferences) => void };
type Preferences = { inquiry_followups: boolean; new_client_followups: boolean; session_reminders: boolean; checkin_reminders: boolean };
const triggerEnabled = (key: keyof Preferences) => key === 'new_client_followups' || key === 'session_reminders' || key === 'checkin_reminders';
const defaults: Preferences = { inquiry_followups:false, new_client_followups:false, session_reminders:false, checkin_reminders:false };

export default function CoachEmailPanel({ language, onPreferencesChange }: Props) {
  const es = language === 'es';
  const [status, setStatus] = useState<{ connected:boolean; email?:string; provider?:string|null }>({ connected:false });
  const [preferences, setPreferences] = useState<Preferences>(defaults);
  const [messages, setMessages] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [replyDraft, setReplyDraft] = useState<{to:string;subject:string;body:string;replyToMessageId:string}|null>(null);
  const [replyBusy, setReplyBusy] = useState(false);

  async function refresh() {
    const [connection, prefs, inbox] = await Promise.all([coachEmail.status(), coachEmail.preferences(), coachEmail.inbox(15).catch(() => ({messages:[]}))]);
    setStatus(connection);
    setPreferences(prefs);
    onPreferencesChange?.(prefs);
    setMessages(Array.isArray(inbox.messages) ? inbox.messages : []);
  }
  useEffect(() => {
    let live = true;
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const state = params.get('state');
    if (code && state) {
      setBusy(true);
      coachEmail.completeConnect(code, state).then(async result => {
        if (!live) return;
        window.history.replaceState({}, '', window.location.pathname);
        setNotice((es ? 'Correo conectado: ' : 'Email connected: ') + result.email);
        await refresh();
      }).catch(cause => { if (live) setError(cause instanceof Error ? cause.message : 'Could not finish email connection.'); })
        .finally(() => { if (live) setBusy(false); });
    } else {
      refresh().catch(cause => { if (live) setError(cause instanceof Error ? cause.message : 'Could not load email settings.'); });
    }
    return () => { live = false; };
  }, []);

  async function connect() {
    setBusy(true); setError(''); setNotice('');
    try { const url = await coachEmail.connectUrl(); window.location.assign(url); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Email connection is not configured yet.'); setBusy(false); }
  }
  async function disconnect() {
    if (!window.confirm(es ? '¿Desconectar este correo de Coach Desk?' : 'Disconnect this email account from Coach Desk?')) return;
    setBusy(true); setError('');
    try { await coachEmail.disconnect(); setStatus({connected:false}); setMessages([]); setNotice(es ? 'Correo desconectado.' : 'Email disconnected.'); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not disconnect email.'); }
    finally { setBusy(false); }
  }
  async function toggle(key: keyof Preferences, value: boolean) {
    const next = { ...preferences, [key]:value }; setPreferences(next); onPreferencesChange?.(next); setError('');
    try { await coachEmail.preferences({ [key]:value }); }
    catch (cause) { setPreferences(preferences); onPreferencesChange?.(preferences); setError(cause instanceof Error ? cause.message : 'Could not save this setting.'); }
  }

  const labels: {key:keyof Preferences; title:string; detail:string}[] = [
    {key:'inquiry_followups',title:es?'Nuevos inquiries':'New inquiries',detail:es?'Disponible cuando las consultas estén conectadas al espacio de cada coach.':'Inquiry follow-up is unavailable until inquiry leads are connected to each coach's workspace.'},
    {key:'new_client_followups',title:es?'Bienvenida a nuevos clientes':'New client welcome',detail:es?'Preparar un correo de bienvenida editable al añadir un cliente nuevo.':'Prepare an editable welcome email when you add a new client.'},
    {key:'session_reminders',title:es?'Recordatorios de sesiones':'Session reminders',detail:es?'Preparar un correo editable al crear un recordatorio para el cliente.':'Prepare an editable email when you create a client reminder.'},
    {key:'checkin_reminders',title:es?'Recordatorios de check-in':'Check-in reminders',detail:es?'Preparar un seguimiento editable después de registrar el check-in del cliente.':'Prepare an editable follow-up after you record a client check-in.'},
  ];
  return <section className="panel settings-panel coach-email-panel" style={{gridColumn:'1 / -1'}}>
    <span className="eyebrow">{es?'CORREO DEL NEGOCIO':'BUSINESS EMAIL'}</span>
    <h2>{es?'Conecta el correo que ya utilizas':'Connect the email you already use'}</h2>
    <p>{es?'Conecta Gmail u Outlook directamente. Los mensajes saldrán desde tu propia dirección y podrás responder aquí.':'Connect Gmail or Outlook directly. Messages send from your own address; replies can be handled here.'}</p>
    <div className="coach-email-connection">
      <div><strong>{status.connected ? status.email : (es?'Ningún correo conectado':'No email connected')}</strong><small>{status.connected ? (status.provider || (es?'Cuenta conectada':'Connected account')) : (es?'Conexión segura del proveedor':'Secure provider connection')}</small></div>
      {status.connected ? <button type="button" className="secondary-button" disabled={busy} onClick={disconnect}>{es?'Desconectar':'Disconnect'}</button> : <div className="coach-email-provider-actions"><button type="button" className="primary-button" disabled={busy} onClick={()=>connect('google')}>{busy ? (es?'Conectando…':'Connecting…') : 'Connect Gmail'}</button><button type="button" className="secondary-button" disabled={busy} onClick={()=>connect('microsoft')}>{busy ? (es?'Conectando…':'Connecting…') : 'Connect Outlook'}</button></div>}
    </div>
    {notice && <p role="status">{notice}</p>}{error && <p role="alert" className="form-error">{error}</p>}
    <div className="coach-email-pref-heading"><h3>{es?'Activar seguimientos':'Turn on follow-ups'}</h3><small>{es?'Todos comienzan apagados. Solo se envían a clientes o prospectos.':'All are off by default. Messages go only to clients or prospects.'}</small></div>
    <div className="coach-email-preferences">{labels.map(item=><label key={item.key} className="coach-email-pref"><span><strong>{item.title}</strong><small>{item.detail}</small></span><input type="checkbox" checked={preferences[item.key]} disabled={!status.connected || busy || !triggerEnabled(item.key)} onChange={e=>toggle(item.key,e.target.checked)} /></label>)}</div>
    <div className="coach-email-pref-heading"><h3>{es?'Bandeja reciente':'Recent inbox'}</h3><button type="button" className="secondary-button" disabled={!status.connected || busy} onClick={()=>refresh().catch(cause=>setError(cause.message))}>{es?'Actualizar':'Refresh'}</button></div>
    {!status.connected ? <p className="settings-hint">{es?'Conecta tu correo para ver las respuestas de tus clientes aquí.':'Connect your mailbox to see client replies here.'}</p> : messages.length ? <div className="coach-email-inbox">{messages.map((m:any)=>{const sender=m.from?.[0]?.email||'';return <article key={m.id}><strong>{m.subject || (es?'Sin asunto':'No subject')}</strong><small>{sender || m.from?.[0]?.name || '—'} · {m.date ? new Date(m.date*1000).toLocaleString() : ''}</small><p>{String(m.snippet || m.body || '').replace(/<[^>]*>/g,' ').slice(0,220)}</p>{sender && <button type="button" className="secondary-button" onClick={()=>setReplyDraft({to:sender,subject:/^re:/i.test(m.subject||'')?(m.subject||''):'Re: '+(m.subject||''),body:'',replyToMessageId:m.id})}>{es?'Responder':'Reply'}</button>}</article>})}</div> : <p className="settings-hint">{es?'No hay mensajes recientes para mostrar.':'No recent messages to show.'}</p>}
    {replyDraft && <form className="coach-email-reply" onSubmit={async event=>{event.preventDefault();setReplyBusy(true);setError('');try{await coachEmail.send(replyDraft.to,replyDraft.subject,replyDraft.body,'inbox_reply',replyDraft.replyToMessageId);setReplyDraft(null);setNotice(es?'Respuesta enviada desde tu correo.':'Reply sent from your mailbox.');await refresh();}catch(cause){setError(cause instanceof Error?cause.message:'Could not send reply.');}finally{setReplyBusy(false);}}}><h3>{es?'Responder al cliente':'Reply to client'}</h3><small>{replyDraft.to}</small><input required maxLength={200} value={replyDraft.subject} onChange={e=>setReplyDraft({...replyDraft,subject:e.target.value})}/><textarea required rows={5} maxLength={12000} value={replyDraft.body} onChange={e=>setReplyDraft({...replyDraft,body:e.target.value})} placeholder={es?'Escribe tu respuesta…':'Write your reply…'}/><div><button type="button" className="secondary-button" onClick={()=>setReplyDraft(null)} disabled={replyBusy}>{es?'Cancelar':'Cancel'}</button><button type="submit" className="primary-button" disabled={replyBusy}>{replyBusy?(es?'Enviando…':'Sending…'):(es?'Enviar respuesta':'Send reply')}</button></div></form>}
    <p className="settings-hint">{es?'Los seguimientos automáticos permanecen desactivados hasta configurar las credenciales OAuth y probar cada evento.':'Automatic follow-ups stay off until direct Google and Microsoft OAuth are configured and each trigger is tested.'}</p>
  </section>;
}
