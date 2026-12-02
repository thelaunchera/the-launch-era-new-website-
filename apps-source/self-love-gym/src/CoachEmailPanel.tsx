import { useEffect, useState, type FormEvent } from 'react';
import { coachEmail } from './supabaseClient';

type Props = { language: 'en' | 'es'; onPreferencesChange?: (preferences: Preferences) => void };
type Preferences = { inquiry_followups: boolean; new_client_followups: boolean; session_reminders: boolean; checkin_reminders: boolean };
const triggerEnabled = (key: keyof Preferences) => key !== 'inquiry_followups';
const defaults: Preferences = { inquiry_followups:false, new_client_followups:false, session_reminders:false, checkin_reminders:false };
const clean = (value: unknown) => String(value ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const senderName = (from: any) => Array.isArray(from) ? from.map((item:any)=>item.name || item.email).filter(Boolean).join(', ') : typeof from === 'string' ? from : from?.name || from?.email || '';

export default function CoachEmailPanel({ language, onPreferencesChange }: Props) {
  const es = language === 'es';
  const [status, setStatus] = useState<{connected:boolean;email?:string;provider?:string;sender?:string;replyInbox?:string;inboundReady?:boolean;receivingAddress?:string}>({connected:false});
  const [preferences, setPreferences] = useState<Preferences>(defaults);
  const [threads, setThreads] = useState<any[]>([]);
  const [selectedThread, setSelectedThread] = useState<any|null>(null);
  const [threadMessages, setThreadMessages] = useState<any[]>([]);
  const [replyBody, setReplyBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [replyBusy, setReplyBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  async function refresh() {
    const [connection, prefs, inbox] = await Promise.all([coachEmail.status(), coachEmail.preferences(), coachEmail.inbox(20)]);
    setStatus(connection);
    setPreferences(prefs);
    onPreferencesChange?.(prefs);
    setThreads(Array.isArray(inbox.threads) ? inbox.threads : []);
  }
  useEffect(() => {
    refresh().catch(cause => setError(cause instanceof Error ? cause.message : 'Could not load email settings.'));
  }, []);

  async function openThread(thread: any) {
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await coachEmail.thread(thread.id);
      setSelectedThread(thread);
      setThreadMessages(Array.isArray(result.messages) ? result.messages : []);
      setReplyBody('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not open this conversation.');
    } finally { setBusy(false); }
  }
  async function toggle(key: keyof Preferences, value: boolean) {
    const next = { ...preferences, [key]:value };
    setPreferences(next); onPreferencesChange?.(next); setError('');
    try { await coachEmail.preferences({ [key]:value }); }
    catch (cause) {
      setPreferences(preferences); onPreferencesChange?.(preferences);
      setError(cause instanceof Error ? cause.message : 'Could not save this setting.');
    }
  }
  async function sendReply(event: FormEvent) {
    event.preventDefault();
    if (!selectedThread || !threadMessages.length || !replyBody.trim()) return;
    const last = threadMessages[threadMessages.length - 1];
    setReplyBusy(true); setError(''); setNotice('');
    try {
      await coachEmail.reply(selectedThread.id, last.id, replyBody.trim());
      setReplyBody('');
      const refreshed = await coachEmail.thread(selectedThread.id);
      setThreadMessages(Array.isArray(refreshed.messages) ? refreshed.messages : []);
      await refresh();
      setNotice(es ? 'Respuesta enviada desde Self Love Gym.' : 'Reply sent from Self Love Gym.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not send reply.');
    } finally { setReplyBusy(false); }
  }

  const labels: {key:keyof Preferences;title:string;detail:string}[] = [
    {key:'inquiry_followups',title:es?'Nuevos inquiries':'New inquiries',detail:es?'Disponible cuando las consultas estén conectadas al espacio de cada coach.':'Available once inquiry leads are connected to each coach workspace.'},
    {key:'new_client_followups',title:es?'Bienvenida a nuevos clientes':'New client welcome',detail:es?'Guarda tu preferencia. El envío automático se activará cuando el programador esté conectado.':'Save your preference. Automatic sending will start when the follow-up scheduler is connected.'},
    {key:'session_reminders',title:es?'Recordatorios de sesiones':'Session reminders',detail:es?'Guarda tu preferencia. El envío automático se activará cuando el programador esté conectado.':'Save your preference. Automatic sending will start when the follow-up scheduler is connected.'},
    {key:'checkin_reminders',title:es?'Recordatorios de check-in':'Check-in reminders',detail:es?'Guarda tu preferencia. El envío automático se activará cuando el programador esté conectado.':'Save your preference. Automatic sending will start when the follow-up scheduler is connected.'},
  ];
  return <section className="panel settings-panel coach-email-panel" style={{gridColumn:'1 / -1'}}>
    <span className="eyebrow">{es?'CORREO DE COACHING':'COACHING EMAIL'}</span>
    <h2>{es?'Correo central de Self Love Gym':'Self Love Gym central email'}</h2>
    <p>{es?'Los correos salen desde la dirección oficial de Self Love Gym. Cada coach conserva sus propios clientes, preferencias y conversaciones en Coach Desk.':'Emails are sent from the official Self Love Gym address. Each coach keeps their own clients, preferences and conversations in Coach Desk.'}</p>
    <div className="coach-email-connection">
      <div><strong>{status.sender || 'Self Love Gym <hello@thelaunchera.com>'}</strong><small>{status.provider || 'Resend'} · {es?'Bandeja de respuestas':'Reply inbox'}: {status.replyInbox || 'coaching@thelaunchera.com'}</small></div>
      <span className="coach-email-status">{status.connected ? (es?'Envío conectado':'Sending connected') : (es?'No conectado':'Not connected')}</span>
    </div>
    {!status.inboundReady && <div className="coach-email-forwarding" role="note">
      <strong>{es?'Falta activar la recepción de respuestas':'One inbox step remains for incoming replies'}</strong>
      <p>{es?'En el proveedor donde recibes el correo de coaching@thelaunchera.com, configura el reenvío de esa dirección a esta dirección segura de Resend:':'In the email provider that receives coaching@thelaunchera.com, forward that address to this Resend receiving address:'}</p>
      <code>{status.receivingAddress || 'd2021805@nupelke.resend.app'}</code>
      <small>{es?'No cambies los registros MX del dominio. Solo configura el reenvío de esa dirección.':'Do not change the domain MX records. Set up forwarding for this address only.'}</small>
    </div>}
    {notice && <p role="status">{notice}</p>}{error && <p role="alert" className="form-error">{error}</p>}
    <div className="coach-email-pref-heading"><h3>{es?'Preferencias de seguimiento':'Follow-up preferences'}</h3><small>{es?'Los borradores son editables. Los seguimientos automáticos siguen apagados hasta conectar el programador.':'Drafts remain editable. Automatic follow-ups stay off until the scheduler is connected.'}</small></div>
    <div className="coach-email-preferences">{labels.map(item=><label key={item.key} className="coach-email-pref"><span><strong>{item.title}</strong><small>{item.detail}</small></span><input type="checkbox" checked={preferences[item.key]} disabled={!status.connected || busy || !triggerEnabled(item.key)} onChange={e=>toggle(item.key,e.target.checked)} /></label>)}</div>
    <div className="coach-email-pref-heading"><h3>{es?'Bandeja de respuestas':'Reply inbox'}</h3><button type="button" className="secondary-button" disabled={!status.connected || busy} onClick={()=>refresh().catch(cause=>setError(cause.message))}>{es?'Actualizar':'Refresh'}</button></div>
    {threads.length ? <div className="coach-email-inbox">{threads.map(thread=><article key={thread.id}>
      <strong>{thread.subject || (es?'Sin asunto':'No subject')}</strong>
      <small>{thread.unread ? (es?'Sin leer':'Unread') : (thread.folder || 'Inbox')} · {thread.updated_at ? new Date(thread.updated_at).toLocaleString() : ''}</small>
      <button type="button" className="secondary-button" disabled={busy} onClick={()=>openThread(thread)}>{es?'Abrir conversación':'Open conversation'}</button>
    </article>)}</div> : <p className="settings-hint">{es?'Todavía no hay respuestas en esta bandeja.':'No replies have reached this inbox yet.'}</p>}
    {selectedThread && <div className="coach-email-thread">
      <div className="coach-email-thread-heading"><h3>{selectedThread.subject || (es?'Conversación':'Conversation')}</h3><button type="button" className="secondary-button" onClick={()=>{setSelectedThread(null);setThreadMessages([]);}}>{es?'Cerrar':'Close'}</button></div>
      {threadMessages.map((message:any)=><article key={message.id}>
        <strong>{senderName(message.from) || (es?'Remitente':'Sender')}</strong>
        <small>{message.created_at ? new Date(message.created_at).toLocaleString() : ''}</small>
        <p>{clean(message.text || message.html || message.preview || '')}</p>
      </article>)}
      {threadMessages.length>0 && <form className="coach-email-reply" onSubmit={sendReply}>
        <h3>{es?'Responder al cliente':'Reply to client'}</h3>
        <textarea required rows={5} maxLength={12000} value={replyBody} onChange={e=>setReplyBody(e.target.value)} placeholder={es?'Escribe tu respuesta…':'Write your reply…'}/>
        <div><button type="button" className="secondary-button" onClick={()=>setReplyBody('')} disabled={replyBusy}>{es?'Limpiar':'Clear'}</button><button type="submit" className="primary-button" disabled={replyBusy || !replyBody.trim()}>{replyBusy?(es?'Enviando…':'Sending…'):(es?'Enviar respuesta':'Send reply')}</button></div>
      </form>}
    </div>}
  </section>;
}
