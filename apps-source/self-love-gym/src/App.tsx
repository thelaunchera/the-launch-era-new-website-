import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  Activity,
  ArrowDownToLine,
  ArrowRight,
  CalendarDays,
  Check,
  ChevronRight,
  CircleDollarSign,
  ClipboardCheck,
  Clock3,
  Heart,
  LayoutDashboard,
  LogIn,
  LogOut,
  Mail,
  MessageCircle,
  Send,
  CreditCard,
  ExternalLink,
  Bell,
  Plus,
  Search,
  Settings2,
  MoreHorizontal,
  Trash2,
  UsersRound,
  X,
} from 'lucide-react';
import CoachCalendar, { formatStart } from './CoachCalendar';
import VisitResponse from './VisitResponse';
import ClientProfile from './ClientProfile';
import { api, auth, ownerAccess, visitConfirmation, coachEmailQueue, coachEmailMailbox } from './supabaseClient';
import type { VisitStatus, CoachEmailQueueItem, CoachEmailInboxItem, CoachInquiry, CoachAssignmentOption } from './supabaseClient';
import { translateUi } from './i18n';
import type { Language } from './i18n';

type Client = {
  id: string;
  name: string;
  focus: string;
  status: 'Active' | 'Paused';
  joined: string;
  checkInDay: string;
  email?: string;
  phone?: string;
};
type Session = {
  id: string;
  clientId: string;
  date: string;
  startTime?: string;
  minutes: number;
  type: string;
  note: string;
};
type Payment = {
  id: string;
  clientId: string;
  amount: number;
  due: string;
  status: 'Due' | 'Paid';
  method?: 'Cash' | 'Check' | 'Other' | '';
  paidAt?: string;
  checkNumber?: string;
};
type Membership = {
  id: string;
  clientId: string;
  name: string;
  amount: number;
  interval: 'Monthly' | 'Weekly';
  nextDue: string;
  status: 'Active' | 'Paused';
  paymentLink: string;
};
type Reminder = {
  id: string;
  clientId: string;
  subject: string;
  message: string;
  due: string;
  status: 'Pending' | 'Done';
};
type CheckIn = {
  id: string;
  clientId: string;
  date: string;
  energy: string;
  note: string;
};
type Workspace = {
  clients: Client[];
  sessions: Session[];
  payments: Payment[];
  checkins: CheckIn[];
  memberships: Membership[];
  reminders: Reminder[];
  revision: number;
};
type Account = { userId: string; name?: string; email?: string };
type Section = 'Overview' | 'Clients' | 'Calendar' | 'Sessions' | 'Memberships' | 'Payments' | 'Messages' | 'Check-ins' | 'Settings';
type Kind = 'client' | 'session' | 'payment' | 'checkin' | 'membership' | 'reminder';

const localDateKey = (value: Date) => [value.getFullYear(), String(value.getMonth() + 1).padStart(2, '0'), String(value.getDate()).padStart(2, '0')].join('-');
const today = () => localDateKey(new Date());
const shifted = (days: number) => {
  const value = new Date();
  value.setDate(value.getDate() + days);
  return localDateKey(value);
};
const uid = () => crypto.randomUUID();
const money = (amount: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);

function isStripePaymentLink(value: string): boolean {
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' && url.hostname === 'buy.stripe.com' && url.pathname.split('/').filter(Boolean).length > 0;
  } catch {
    return false;
  }
}
const prettyDate = (date: string, language: Language = 'en') =>
  date
    ? new Date(`${date}T12:00:00`).toLocaleDateString(language === 'es' ? 'es-419' : 'en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : '—';

const sample: Workspace = {
  revision: 0,
  clients: [
    {
      id: 'demo-maya',
      name: 'Maya Brooks',
      focus: 'Build strength',
      status: 'Active',
      joined: shifted(-27),
      checkInDay: 'Monday',
    },
    {
      id: 'demo-sofia',
      name: 'Sofia Lane',
      focus: 'Move with confidence',
      status: 'Active',
      joined: shifted(-12),
      checkInDay: 'Friday',
    },
    {
      id: 'demo-jules',
      name: 'Jules Carter',
      focus: 'Feel more energized',
      status: 'Paused',
      joined: shifted(-42),
      checkInDay: 'Wednesday',
    },
    {
      id: 'demo-leo',
      name: 'Leo Rivera',
      focus: 'Improve endurance',
      status: 'Active',
      joined: shifted(-19),
      checkInDay: 'Tuesday',
      email: 'leo@example.com',
    },
  ],
  sessions: [
    {
      id: 'demo-session-1',
      clientId: 'demo-maya',
      date: shifted(-1),
      startTime: '09:00',
      minutes: 45,
      type: 'Strength',
      note: 'Great session.',
    },
    {
      id: 'demo-session-2',
      clientId: 'demo-sofia',
      date: shifted(1),
      startTime: '14:30',
      minutes: 30,
      type: 'Mobility',
      note: 'Hip mobility and breathing work.',
    },
    {
      id: 'demo-session-3',
      clientId: 'demo-leo',
      date: shifted(0),
      startTime: '08:30',
      minutes: 60,
      type: 'Cardio',
      note: 'Interval conditioning and recovery assessment.',
    },
    {
      id: 'demo-session-4',
      clientId: 'demo-maya',
      date: shifted(0),
      startTime: '16:00',
      minutes: 45,
      type: 'Strength',
      note: 'Upper body progression.',
    },
    {
      id: 'demo-session-5',
      clientId: 'demo-leo',
      date: shifted(2),
      startTime: '11:15',
      minutes: 50,
      type: 'Strength',
      note: 'Full body training.',
    },
    {
      id: 'demo-session-6',
      clientId: 'demo-sofia',
      date: shifted(4),
      startTime: '10:00',
      minutes: 30,
      type: 'Pilates',
      note: 'Balance and core stability.',
    },
  ],
  payments: [
    {
      id: 'demo-payment-1',
      clientId: 'demo-maya',
      amount: 90,
      due: shifted(-2),
      status: 'Due',
    },
    {
      id: 'demo-payment-2',
      clientId: 'demo-sofia',
      amount: 75,
      due: shifted(-5),
      status: 'Paid',
    },
  ],
  checkins: [
    {
      id: 'demo-checkin-1',
      clientId: 'demo-sofia',
      date: shifted(-3),
      energy: 'Feeling good',
      note: 'Ready for the next session.',
    },
  ],
  memberships: [{ id: 'demo-membership-1', clientId: 'demo-maya', name: 'Strong Start', amount: 90, interval: 'Monthly', nextDue: shifted(8), status: 'Active', paymentLink: '' }],
  reminders: [{ id: 'demo-reminder-1', clientId: 'demo-sofia', subject: 'Weekly check-in', message: 'Hi Sofia! How are you feeling after this week’s sessions?', due: shifted(1), status: 'Pending' }],
};

function withDefaults(value: Workspace): Workspace {
  return { ...value, memberships: value.memberships ?? [], reminders: value.reminders ?? [] };
}

function loadDemo(): Workspace {
  try {
    const saved = localStorage.getItem('selflovegym-coachdesk-demo-v1');
    return saved ? withDefaults(JSON.parse(saved) as Workspace) : sample;
  } catch {
    return sample;
  }
}

const nav: { name: Section; Icon: typeof LayoutDashboard }[] = [
  { name: 'Overview', Icon: LayoutDashboard },
  { name: 'Clients', Icon: UsersRound },
  { name: 'Calendar', Icon: CalendarDays },
  { name: 'Sessions', Icon: Clock3 },
  { name: 'Memberships', Icon: CreditCard },
  { name: 'Payments', Icon: CircleDollarSign },
  { name: 'Messages', Icon: MessageCircle },
  { name: 'Check-ins', Icon: ClipboardCheck },
  { name: 'Settings', Icon: Settings2 },
];

function CoachDeskSplash({ language }: { language: Language }) {
  const [showSlowHint, setShowSlowHint] = useState(false);
  useEffect(() => {
    const timeout = window.setTimeout(() => setShowSlowHint(true), 10000);
    return () => window.clearTimeout(timeout);
  }, []);

  return (
    <main className="coach-splash" role="status" aria-live="polite" aria-busy="true" aria-label={language === 'es' ? 'Cargando Coach Desk' : 'Loading Coach Desk'}>
      <div className="coach-splash-inner">
        <div className="coach-splash-mark" aria-hidden="true">
          <img src="./favicon.svg" alt="" />
        </div>
        <div className="coach-splash-name">SELF LOVE GYM</div>
        <div className="coach-splash-label">COACH DESK</div>
        <p className="coach-splash-status">{language === 'es' ? 'Preparando tu espacio…' : 'Opening your workspace…'}</p>
        <div className="coach-splash-dots" aria-hidden="true"><i /><i /><i /></div>
        {showSlowHint && (
          <div className="coach-splash-slow">
            <p>{language === 'es' ? 'Está tardando más de lo habitual.' : 'This is taking longer than usual.'}</p>
            <button className="coach-splash-retry" type="button" onClick={() => window.location.reload()}>
              {language === 'es' ? 'Volver a intentar' : 'Try again'}
            </button>
          </div>
        )}
      </div>
    </main>
  );
}

function App() {
  const isPublicPreview = new URLSearchParams(window.location.search).get('demo') === '1';
  const [workspace, setWorkspace] = useState<Workspace>(loadDemo);
  const [account, setAccount] = useState<Account | null>(null);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [creatingAccount, setCreatingAccount] = useState(false);
  const [recoveringPassword, setRecoveringPassword] = useState(() => {
    const query = new URLSearchParams(window.location.search);
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    return query.get('type') === 'recovery' || hash.get('type') === 'recovery';
  });
  const [newPassword, setNewPassword] = useState('');
  const [newPasswordConfirm, setNewPasswordConfirm] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const [isOwner, setIsOwner] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [invites, setInvites] = useState<{ email: string; created_at: string }[]>([]);
  const [inviteNotice, setInviteNotice] = useState('');
  const [mode, setMode] = useState<'demo' | 'account'>('demo');
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [section, setSection] = useState<Section>('Overview');
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [calendarFocusDate, setCalendarFocusDate] = useState(today());
  const [modal, setModal] = useState<Kind | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const sessionStartTimeRef = useRef<HTMLInputElement>(null);
  const [formError, setFormError] = useState('');
  const [search, setSearch] = useState('');
  const [clientFilter, setClientFilter] = useState<'all' | 'active' | 'paused'>('all');
  const [language, setLanguage] = useState<Language>(() => localStorage.getItem('selflovegym-language') === 'es' ? 'es' : 'en');
  const [moreOpen, setMoreOpen] = useState(false);
  const [copiedPaymentLink, setCopiedPaymentLink] = useState<string | null>(null);
  const [visitStatuses, setVisitStatuses] = useState<VisitStatus[]>([]);
  const [visitUrls, setVisitUrls] = useState<Record<string, string>>({});
  const [visitBusy, setVisitBusy] = useState<string | null>(null);
  const [visitNotice, setVisitNotice] = useState('');
  // Automatic follow-ups remain in review until this coach explicitly approves them.
  const [emailQueue, setEmailQueue] = useState<CoachEmailQueueItem[]>([]);
  const [emailQueueLoading, setEmailQueueLoading] = useState(false);
  const [emailQueueBusy, setEmailQueueBusy] = useState<string | null>(null);
  const [emailQueueNotice, setEmailQueueNotice] = useState('');
  const [emailConnection, setEmailConnection] = useState<{ connected: boolean; email?: string; provider?: string }>({ connected: false });
  const [emailConnectionBusy, setEmailConnectionBusy] = useState(false);
  const [emailConnectionNotice, setEmailConnectionNotice] = useState('');
  const [emailInbox, setEmailInbox] = useState<CoachEmailInboxItem[]>([]);
  const [coachInquiries, setCoachInquiries] = useState<CoachInquiry[]>([]);
  const [assignmentCoaches, setAssignmentCoaches] = useState<CoachAssignmentOption[]>([]);
  const [isCoachAdmin, setIsCoachAdmin] = useState(false);
  const [inquiryAssignBusy, setInquiryAssignBusy] = useState<string | null>(null);
  const [emailReply, setEmailReply] = useState<{ to: string; subject: string; body: string; replyToMessageId: string } | null>(null);
  const visitorToken = new URLSearchParams(window.location.search).get('visit');

  useEffect(() => {
    localStorage.setItem('selflovegym-language', language);
    const root = document.getElementById('root');
    if (root) translateUi(root, language);
  }, [language, section, workspace, modal, formError, errorMessage, moreOpen, ready]);

  function navigate(next: Section) {
    setSection(next);
    if (next !== 'Clients') setSelectedClientId(null);
    setMoreOpen(false);
    setSearch('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function restore() {
    setReady(false);
    setErrorMessage('');
    if (isPublicPreview) {
      setAccount({ userId: 'public-preview', name: 'Preview Coach' });
      setWorkspace(loadDemo());
      setIsOwner(false);
      setMode('demo');
      setReady(true);
      return;
    }
    try {
      const user = await auth.getUser();
      if (user) {
        const result = await api.get('/api/workspace');
        setAccount(user);
        const owner = await ownerAccess.isOwner();
        setIsOwner(owner);
        if (owner) setInvites(await ownerAccess.listInvites());
        setWorkspace(withDefaults(result.data as Workspace));
        setMode('account');
        try { setVisitStatuses(await visitConfirmation.list()); } catch { setVisitStatuses([]); }
      } else {
        setAccount(null);
        setWorkspace(withDefaults({ revision: 0, clients: [], sessions: [], payments: [], checkins: [], memberships: [], reminders: [] }));
        setMode('demo');
      }
    } catch (cause) {
      const authError = cause as { name?: string; code?: string; message?: string };
      const missingSession =
        authError?.name === 'AuthSessionMissingError' ||
        authError?.code === 'session_not_found' ||
        authError?.message === 'Auth session missing!';
      setErrorMessage(missingSession ? '' : (cause instanceof Error ? cause.message : 'Your workspace could not load. Please retry before making changes.'));
      setAccount(null);
      setWorkspace(withDefaults({ revision: 0, clients: [], sessions: [], payments: [], checkins: [], memberships: [], reminders: [] }));
      setMode('demo');
    } finally {
      setReady(true);
    }
  }

  useEffect(() => {
    const unsubscribe = auth.onPasswordRecovery(() => {
      setRecoveringPassword(true);
      setCreatingAccount(false);
      setErrorMessage('');
    });
    void restore();
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!account || mode !== 'account' || visitorToken) return;
    const handle = window.setInterval(() => {
      void visitConfirmation.list().then(setVisitStatuses).catch(() => {});
    }, 30000);
    return () => window.clearInterval(handle);
  }, [account, mode, visitorToken]);

  useEffect(() => {
    if (section === 'Messages' && account && mode === 'account') void loadCoachEmailQueue();
  }, [section, account?.userId, mode]);

  useEffect(() => {
    if (!account || mode !== 'account') return;
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code'), state = params.get('state');
    if (!code || !state) return;
    void coachEmailMailbox.completeConnect(code, state).then(async () => {
      params.delete('code'); params.delete('state');
      const query = params.toString();
      window.history.replaceState({}, '', window.location.pathname + (query ? '?' + query : '') + window.location.hash);
      setEmailConnectionNotice(language === 'es' ? 'Correo conectado correctamente.' : 'Mailbox connected successfully.');
      await loadCoachEmailQueue();
    }).catch(cause => setEmailConnectionNotice(cause instanceof Error ? cause.message : 'Mailbox connection could not be completed.'));
  }, [account?.userId, mode]);

  function visitFor(session: Session): VisitStatus | undefined {
    return visitStatuses.find(row =>
      row.sessionId === session.id &&
      row.clientId === session.clientId &&
      row.date === session.date &&
      row.startTime === session.startTime
    );
  }

  async function loadVisitStatuses() {
    try { setVisitStatuses(await visitConfirmation.list()); }
    catch { setErrorMessage('Could not refresh appointment confirmations. Try again.'); }
  }

  async function loadCoachEmailQueue() {
    if (!account || mode !== 'account') { setEmailQueue([]); setEmailConnection({ connected: false }); setEmailInbox([]); setCoachInquiries([]); setAssignmentCoaches([]); setIsCoachAdmin(false); return; }
    setEmailQueueLoading(true);
    try {
      const [items, connection, assignment] = await Promise.all([coachEmailQueue.list(), coachEmailMailbox.status(), coachEmailQueue.inquiries()]);
      setEmailQueue(items);
      setEmailConnection(connection);
      setEmailInbox(connection.connected ? await coachEmailMailbox.inbox() : []);
      setCoachInquiries(assignment.inquiries);
      setAssignmentCoaches(assignment.coaches);
      setIsCoachAdmin(assignment.isAdmin);
      setEmailQueueNotice('');
    } catch (cause) {
      setEmailQueueNotice(cause instanceof Error ? cause.message : 'Could not load automatic email drafts.');
    } finally { setEmailQueueLoading(false); }
  }

  function updateEmailQueueItem(id: string, patch: Partial<Pick<CoachEmailQueueItem, 'recipient' | 'subject' | 'body' | 'locale'>>) {
    setEmailQueue(current => current.map(item => item.id === id ? { ...item, ...patch } : item));
  }

  async function saveEmailQueueItem(item: CoachEmailQueueItem) {
    setEmailQueueBusy(item.id);
    try {
      await coachEmailQueue.update({ id: item.id, recipient: item.recipient, subject: item.subject, body: item.body, locale: item.locale });
      await loadCoachEmailQueue();
      setEmailQueueNotice(language === 'es' ? 'Borrador guardado. Necesita una nueva aprobación.' : 'Draft saved. It needs approval again.');
    } catch (cause) { setEmailQueueNotice(cause instanceof Error ? cause.message : 'Could not save this draft.'); }
    finally { setEmailQueueBusy(null); }
  }

  async function approveEmailQueueItem(item: CoachEmailQueueItem) {
    setEmailQueueBusy(item.id);
    try {
      await coachEmailQueue.approve(item.id);
      await loadCoachEmailQueue();
      setEmailQueueNotice(language === 'es' ? 'Correo aprobado y programado.' : 'Email approved and queued.');
    } catch (cause) { setEmailQueueNotice(cause instanceof Error ? cause.message : 'Could not approve this email.'); }
    finally { setEmailQueueBusy(null); }
  }

  async function cancelEmailQueueItem(item: CoachEmailQueueItem) {
    setEmailQueueBusy(item.id);
    try {
      await coachEmailQueue.cancel(item.id);
      setEmailQueue(current => current.filter(row => row.id !== item.id));
      setEmailQueueNotice(language === 'es' ? 'Correo cancelado antes del envío.' : 'Email cancelled before sending.');
    } catch (cause) { setEmailQueueNotice(cause instanceof Error ? cause.message : 'Could not cancel this email.'); }
    finally { setEmailQueueBusy(null); }
  }

  async function connectCoachMailbox(provider: 'google' | 'microsoft') {
    setEmailConnectionBusy(true);
    setEmailConnectionNotice('');
    try { const url = await coachEmailMailbox.connectUrl(provider); window.location.assign(url); }
    catch (cause) { setEmailConnectionNotice(cause instanceof Error ? cause.message : 'Could not start mailbox connection.'); setEmailConnectionBusy(false); }
  }

  async function disconnectCoachMailbox() {
    setEmailConnectionBusy(true);
    try { await coachEmailMailbox.disconnect(); setEmailConnection({ connected: false }); setEmailInbox([]); await loadCoachEmailQueue(); }
    catch (cause) { setEmailConnectionNotice(cause instanceof Error ? cause.message : 'Could not disconnect this mailbox.'); }
    finally { setEmailConnectionBusy(false); }
  }

  function startEmailReply(message: CoachEmailInboxItem) {
    const to = message.from?.[0]?.email ?? '';
    if (!to) { setEmailQueueNotice(language === 'es' ? 'No encontramos el correo del remitente.' : 'The sender email address is unavailable.'); return; }
    const subject = (message.subject ?? '').startsWith('Re:') ? message.subject ?? '' : 'Re: ' + (message.subject ?? '');
    setEmailReply({ to, subject, body: '', replyToMessageId: message.id });
  }

  async function sendEmailReply() {
    if (!emailReply) return;
    setEmailConnectionBusy(true);
    try {
      await coachEmailMailbox.send(emailReply.to, emailReply.subject, emailReply.body, emailReply.replyToMessageId, language);
      setEmailReply(null);
      await loadCoachEmailQueue();
      setEmailQueueNotice(language === 'es' ? 'Respuesta enviada.' : 'Reply sent.');
    } catch (cause) { setEmailQueueNotice(cause instanceof Error ? cause.message : 'Could not send this reply.'); }
    finally { setEmailConnectionBusy(false); }
  }

  function updateInquiryAssignment(id: string, coachId: string) {
    setCoachInquiries(current => current.map(item => item.id === id ? { ...item, assigned_coach_id: coachId || null } : item));
  }

  async function assignInquiryToCoach(inquiry: CoachInquiry) {
    if (!inquiry.assigned_coach_id) return;
    setInquiryAssignBusy(inquiry.id);
    try {
      await coachEmailQueue.assignInquiry(inquiry.id, inquiry.assigned_coach_id);
      await loadCoachEmailQueue();
      setEmailQueueNotice(language === 'es' ? 'Consulta asignada. Los seguimientos usarán únicamente este coach.' : 'Inquiry assigned. Follow-ups will use only this coach.');
    } catch (cause) { setEmailQueueNotice(cause instanceof Error ? cause.message : 'Could not assign this inquiry.'); }
    finally { setInquiryAssignBusy(null); }
  }

  async function issueVisit(session: Session) {
    if (mode !== 'account') {
      setVisitNotice(language === 'es' ? 'Los enlaces privados se crean en el Coach Desk real, no en la vista de prueba.' : 'Private RSVP links are created in your real Coach Desk, not in sample preview.');
      return;
    }
    setVisitBusy(session.id);
    setErrorMessage('');
    try {
      const url = await visitConfirmation.issue(session.id);
      setVisitUrls(current => ({ ...current, [session.id]: url }));
      setVisitNotice(language === 'es' ? 'Enlace privado creado. Puedes copiarlo o abrir un mensaje para enviarlo.' : 'Private link created. Copy it or open a message to send it.');
      await loadVisitStatuses();
    } catch (cause) {
      setErrorMessage(cause instanceof Error ? cause.message : 'Could not create your visit invitation.');
    } finally { setVisitBusy(null); }
  }

  async function copyVisit(session: Session) {
    const url = visitUrls[session.id];
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setVisitNotice(language === 'es' ? 'Enlace copiado. Puedes enviarlo a tu cliente.' : 'Link copied. You can send it to your client.');
    } catch {
      setVisitNotice(language === 'es' ? 'Mantén presionado el enlace visible para copiarlo.' : 'Select the visible link to copy it manually.');
    }
  }

  function shareVisit(session: Session, channel: 'email' | 'sms') {
    const url = visitUrls[session.id];
    const client = workspace.clients.find(item => item.id === session.clientId);
    if (!url || !client) return;
    const firstName = client.name.split(' ')[0];
    const message = `Hi ${firstName}! Your ${session.type} session is scheduled for ${prettyDate(session.date)} at ${formatStart(session.startTime, language)}. Please confirm whether you will attend using this link: ${url}`;
    compose(client, message, 'Please confirm your training visit', channel);
  }

  async function markVisit(session: Session, status: 'Attended' | 'NoShow') {
    if (mode !== 'account') { setVisitNotice('Attendance changes are available in your private workspace.'); return; }
    setVisitBusy(session.id);
    try {
      await visitConfirmation.mark(session.id, status);
      await loadVisitStatuses();
      setVisitNotice(status === 'Attended' ? 'Attendance recorded.' : 'No-show recorded.');
    } catch (cause) { setErrorMessage(cause instanceof Error ? cause.message : 'Could not save attendance.'); }
    finally { setVisitBusy(null); }
  }

  async function save(next: Workspace) {
    if (busy.current || !ready || errorMessage.includes('could not load'))
      return false;
    busy.current = true;
    setSaving(true);
    setErrorMessage('');
    if (mode === 'demo') {
      try {
        localStorage.setItem(
          'selflovegym-coachdesk-demo-v1',
          JSON.stringify(next)
        );
        setWorkspace(next);
        busy.current = false;
        setSaving(false);
        return true;
      } catch {
        setErrorMessage(
          'Could not save this preview on your device. Check browser storage.'
        );
        busy.current = false;
        setSaving(false);
        return false;
      }
    }
    try {
      const result = await api.put('/api/workspace', next);
      setWorkspace(result.data as Workspace);
      return true;
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : '';
      setErrorMessage(
        message.includes('409')
          ? 'This workspace changed in another tab. Reload before editing.'
          : 'Could not save your change. Your previous data is still here; please retry.'
      );
      return false;
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  function openModal(kind: Kind, item?: Client | Session | Payment | CheckIn | Membership | Reminder, clientId?: string, sessionDate?: string) {
    if (kind === 'client') {
      const current = item as Client | undefined;
      setForm({
        id: current?.id ?? '',
        name: current?.name ?? '',
        focus: current?.focus ?? '',
        status: current?.status ?? 'Active',
        joined: current?.joined ?? today(),
        checkInDay: current?.checkInDay ?? 'Monday',
        email: current?.email ?? '',
        phone: current?.phone ?? '',
      });
    } else if (kind === 'session') {
      const current = item as Session | undefined;
      setForm({
        id: current?.id ?? '',
        clientId: current?.clientId ?? clientId ?? workspace.clients[0]?.id ?? '',
        date: current?.date ?? sessionDate ?? today(),
        startTime: current?.startTime ?? '',
        minutes: String(current?.minutes ?? 45),
        type: current?.type ?? 'Strength',
        note: current?.note ?? '',
      });
    } else if (kind === 'payment') {
      const current = item as Payment | undefined;
      setForm({
        id: current?.id ?? '',
        clientId: current?.clientId ?? workspace.clients[0]?.id ?? '',
        amount: String(current?.amount ?? ''),
        due: current?.due ?? today(),
        status: current?.status ?? 'Due',
        method: current?.method ?? '',
        paidAt: current?.paidAt ?? '',
        checkNumber: current?.checkNumber ?? '',
      });
    } else if (kind === 'membership') {
      const current = item as Membership | undefined;
      setForm({ id: current?.id ?? '', clientId: current?.clientId ?? clientId ?? workspace.clients[0]?.id ?? '', name: current?.name ?? '', amount: String(current?.amount ?? ''), interval: current?.interval ?? 'Monthly', nextDue: current?.nextDue ?? today(), status: current?.status ?? 'Active', paymentLink: current?.paymentLink ?? '' });
    } else if (kind === 'reminder') {
      const current = item as Reminder | undefined;
      setForm({ id: current?.id ?? '', clientId: current?.clientId ?? clientId ?? workspace.clients[0]?.id ?? '', subject: current?.subject ?? '', message: current?.message ?? '', due: current?.due ?? today(), status: current?.status ?? 'Pending' });
    } else {
      const current = item as CheckIn | undefined;
      setForm({
        id: current?.id ?? '',
        clientId: current?.clientId ?? workspace.clients[0]?.id ?? '',
        date: current?.date ?? today(),
        energy: current?.energy ?? 'Feeling good',
        note: current?.note ?? '',
      });
    }
    setFormError('');
    setModal(kind);
  }

  async function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!modal) return;
    const startTimeValue = modal === 'session' ? (sessionStartTimeRef.current?.value || form.startTime || '') : (form.startTime || '');
    if (modal === 'client' && !form.name?.trim()) {
      setFormError('Enter a client name.');
      return;
    }
    if (modal !== 'client' && !form.clientId) {
      setFormError('Add a client first.');
      return;
    }
    if (modal === 'session' && (!/^([01]\d|2[0-3]):[0-5]\d$/.test(startTimeValue)) && !form.id) {
      setFormError('Choose a start time to place this session on the calendar.');
      return;
    }
    if (modal === 'session' && startTimeValue && !/^([01]\d|2[0-3]):[0-5]\d$/.test(startTimeValue)) {
      setFormError('Enter a valid session start time.');
      return;
    }
    if (
      modal === 'session' &&
      (!Number.isFinite(Number(form.minutes)) || Number(form.minutes) < 1 || Number(form.minutes) > 600)
    ) {
      setFormError('Enter a valid session length.');
      return;
    }
    if (
      modal === 'payment' &&
      (!form.amount ||
        !Number.isFinite(Number(form.amount)) ||
        Number(form.amount) < 0)
    ) {
      setFormError('Enter a valid amount.');
      return;
    }
    if (modal === 'membership' && (!form.name?.trim() || !form.amount || Number(form.amount) <= 0 || !Number.isFinite(Number(form.amount)))) {
      setFormError('Enter a membership name and a valid price.');
      return;
    }
    if (modal === 'membership' && form.paymentLink && !isStripePaymentLink(form.paymentLink)) {
      setFormError(language === 'es' ? 'Pega un enlace válido de Stripe que comience con https://buy.stripe.com/. Comprueba en Stripe que sea recurrente y de tu propia cuenta.' : 'Paste a valid Stripe Payment Link beginning with https://buy.stripe.com/. Confirm in Stripe that it belongs to your account and uses recurring billing.');
      return;
    }
    if (modal === 'reminder' && (!form.subject?.trim() || !form.message?.trim())) {
      setFormError('Add a subject and message.');
      return;
    }
    if (modal === 'client' && form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setFormError('Enter a valid email address.');
      return;
    }
    if (modal === 'payment' && form.status === 'Paid' && !['Cash', 'Check', 'Other'].includes(form.method)) {
      setFormError('Choose how the client paid.');
      return;
    }
    const recordId = form.id || uid();
    const next: Workspace = structuredClone(workspace);
    if (modal === 'client') {
      const item: Client = {
        id: recordId,
        name: form.name.trim(),
        focus: form.focus.trim(),
        status: form.status as Client['status'],
        joined: form.joined,
        checkInDay: form.checkInDay,
        email: form.email.trim(),
        phone: form.phone.trim(),
      };
      next.clients = form.id
        ? next.clients.map(row => (row.id === form.id ? item : row))
        : [...next.clients, item];
    } else if (modal === 'session') {
      const item: Session = {
        id: recordId,
        clientId: form.clientId,
        date: form.date,
        startTime: startTimeValue || undefined,
        minutes: Number(form.minutes),
        type: form.type,
        note: form.note.trim(),
      };
      next.sessions = form.id
        ? next.sessions.map(row => (row.id === form.id ? item : row))
        : [...next.sessions, item];
    } else if (modal === 'payment') {
      const item: Payment = {
        id: recordId,
        clientId: form.clientId,
        amount: Number(form.amount),
        due: form.due,
        status: form.status as Payment['status'],
        method: form.status === 'Paid' ? form.method as Payment['method'] : '',
        paidAt: form.status === 'Paid' ? (form.paidAt || today()) : '',
        checkNumber: form.status === 'Paid' && form.method === 'Check' ? form.checkNumber.trim() : '',
      };
      next.payments = form.id
        ? next.payments.map(row => (row.id === form.id ? item : row))
        : [...next.payments, item];
    } else if (modal === 'membership') {
      const item: Membership = { id: recordId, clientId: form.clientId, name: form.name.trim(), amount: Number(form.amount), interval: form.interval as Membership['interval'], nextDue: form.nextDue, status: form.status as Membership['status'], paymentLink: form.paymentLink.trim() };
      next.memberships = form.id ? next.memberships.map(row => row.id === form.id ? item : row) : [...next.memberships, item];
    } else if (modal === 'reminder') {
      const item: Reminder = { id: recordId, clientId: form.clientId, subject: form.subject.trim(), message: form.message.trim(), due: form.due, status: form.status as Reminder['status'] };
      next.reminders = form.id ? next.reminders.map(row => row.id === form.id ? item : row) : [...next.reminders, item];
    } else {
      const item: CheckIn = {
        id: recordId,
        clientId: form.clientId,
        date: form.date,
        energy: form.energy,
        note: form.note.trim(),
      };
      next.checkins = form.id
        ? next.checkins.map(row => (row.id === form.id ? item : row))
        : [...next.checkins, item];
    }
    if (await save(next)) {
      setModal(null);
      if (modal === 'session') setCalendarFocusDate(form.date);
    }
  }

  async function remove(kind: Kind, recordId: string) {
    const label =
      kind === 'client'
        ? 'this client and all their sessions, memberships, payments, reminders and check-ins'
        : `this ${kind === 'checkin' ? 'check-in' : kind}`;
    const prompt = language === 'es'
      ? kind === 'client'
        ? '¿Borrar este cliente y todas sus sesiones, membresías, pagos, recordatorios y seguimientos? No se puede deshacer.'
        : '¿Borrar este registro? No se puede deshacer.'
      : `Delete ${label}? This cannot be undone.`;
    if (!window.confirm(prompt)) return;
    const next: Workspace = structuredClone(workspace);
    if (kind === 'client') {
      next.clients = next.clients.filter(item => item.id !== recordId);
      next.sessions = next.sessions.filter(item => item.clientId !== recordId);
      next.payments = next.payments.filter(item => item.clientId !== recordId);
      next.checkins = next.checkins.filter(item => item.clientId !== recordId);
      next.memberships = next.memberships.filter(item => item.clientId !== recordId);
      next.reminders = next.reminders.filter(item => item.clientId !== recordId);
    } else if (kind === 'session')
      next.sessions = next.sessions.filter(item => item.id !== recordId);
    else if (kind === 'payment')
      next.payments = next.payments.filter(item => item.id !== recordId);
    else if (kind === 'membership')
      next.memberships = next.memberships.filter(item => item.id !== recordId);
    else if (kind === 'reminder')
      next.reminders = next.reminders.filter(item => item.id !== recordId);
    else next.checkins = next.checkins.filter(item => item.id !== recordId);
    await save(next);
  }

  function compose(client: Client, message: string, subject = 'A note from your coach', channel: 'email' | 'sms' = 'email') {
    if (mode === 'demo') {
      setErrorMessage('Preview only: sign in and add a real client to compose messages.');
      return;
    }
    if (channel === 'email' && client.email) {
      window.location.href = `mailto:${encodeURIComponent(client.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`;
    } else if (channel === 'sms' && client.phone) {
      window.location.href = `sms:${client.phone.replace(/[^+\d]/g, '')}?body=${encodeURIComponent(message)}`;
    } else setErrorMessage(`Add ${channel === 'email' ? 'an email' : 'a phone number'} to this client first.`);
  }

  async function completeReminder(item: Reminder) {
    await save({ ...workspace, reminders: workspace.reminders.map(row => row.id === item.id ? { ...row, status: 'Done' as const } : row) });
  }

  async function signIn() {
    setErrorMessage('');
    setAuthNotice('');
    if (!loginEmail.trim() || loginPassword.length < 6) {
      setErrorMessage(language === 'es' ? 'Ingresa tu correo y una contraseña de al menos 6 caracteres.' : 'Enter your email and a password of at least 6 characters.');
      return;
    }
    try {
      if (creatingAccount) {
        const response = await auth.signUp(loginEmail.trim(), loginPassword);
        if (!response.session) {
          setAuthNotice(language === 'es' ? 'Revisa tu correo para confirmar tu cuenta. Después inicia sesión.' : 'Check your email to confirm your account, then sign in.');
          setCreatingAccount(false);
          setLoginPassword('');
          return;
        }
      } else {
        await auth.signInWithPassword(loginEmail.trim(), loginPassword);
      }
      setLoginPassword('');
      await restore();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Sign-in failed. Please try again.';
      setErrorMessage(!creatingAccount && /invalid login credentials/i.test(message)
        ? (language === 'es' ? 'No pudimos iniciar sesión. Si es tu primera vez, toca «Crear una cuenta nueva». Si ya te registraste, revisa o restablece tu contraseña.' : 'Unable to sign in. If this is your first visit, select “Create a new account”. Otherwise, check your password or reset it.')
        : message);
    }
  }

  async function finishPasswordRecovery() {
    setErrorMessage('');
    if (newPassword.length < 8) {
      setErrorMessage(language === 'es' ? 'Usa una contraseña de al menos 8 caracteres.' : 'Use a password with at least 8 characters.');
      return;
    }
    if (newPassword !== newPasswordConfirm) {
      setErrorMessage(language === 'es' ? 'Las contraseñas no coinciden.' : 'The passwords do not match.');
      return;
    }
    try {
      await auth.updatePassword(newPassword);
      setNewPassword('');
      setNewPasswordConfirm('');
      setRecoveringPassword(false);
      setCreatingAccount(false);
      setAuthNotice(language === 'es' ? 'Contraseña actualizada. Ya puedes entrar a tu cuenta.' : 'Password updated. You can now sign in.');
      await restore();
    } catch (cause) {
      setErrorMessage(cause instanceof Error ? cause.message : 'Could not update password');
    }
  }

  async function signOut() {
    if (isPublicPreview) { window.location.href = '/self-love-gym/'; return; }
    await auth.signOut();
    setAccount(null);
    setIsOwner(false);
    setInvites([]);
    setMode('demo');
    setWorkspace(withDefaults({ revision: 0, clients: [], sessions: [], payments: [], checkins: [], memberships: [], reminders: [] }));
    setSection('Overview');
  }

  function exportCsv() {
    const header = [
      'Client',
      'Status',
      'Focus',
      'Sessions',
      'Paid USD',
      'Due USD',
      'Last check-in',
    ];
    const rows = workspace.clients.map(client => {
      const payments = workspace.payments.filter(
        item => item.clientId === client.id
      );
      const last = workspace.checkins
        .filter(item => item.clientId === client.id)
        .sort((a, b) => b.date.localeCompare(a.date))[0];
      return [
        client.name,
        client.status,
        client.focus,
        String(
          workspace.sessions.filter(item => item.clientId === client.id).length
        ),
        String(
          payments
            .filter(item => item.status === 'Paid')
            .reduce((sum, item) => sum + item.amount, 0)
        ),
        String(
          payments
            .filter(item => item.status === 'Due')
            .reduce((sum, item) => sum + item.amount, 0)
        ),
        last?.date ?? '',
      ];
    });
    const csv = [header, ...rows]
      .map(row =>
        row.map(value => `"${String(value).replaceAll('"', '""')}"`).join(',')
      )
      .join('\r\n');
    const url = URL.createObjectURL(
      new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' })
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = 'coach-desk-clients.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const clientName = (id: string) =>
    workspace.clients.find(client => client.id === id)?.name ?? 'Client';
  const visibleClients = useMemo(
    () =>
      workspace.clients.filter(item =>
        (clientFilter === 'all' || item.status.toLowerCase() === clientFilter) &&
        `${item.name} ${item.focus}`
          .toLowerCase()
          .includes(search.toLowerCase())
      ),
    [workspace.clients, search, clientFilter]
  );
  const due = workspace.payments.filter(item => item.status === 'Due');
  const dueTotal = due.reduce((sum, item) => sum + item.amount, 0);
  const paidTotal = workspace.payments
    .filter(item => item.status === 'Paid')
    .reduce((sum, item) => sum + item.amount, 0);
  const upcoming = [...workspace.sessions]
    .filter(item => item.date >= today())
    .sort((a, b) => a.date.localeCompare(b.date) || (a.startTime || '99:99').localeCompare(b.startTime || '99:99'));
  const sortedSessions = [...workspace.sessions].sort((a, b) =>
    b.date.localeCompare(a.date) || (b.startTime || '').localeCompare(a.startTime || '')
  );
  const sortedPayments = [...workspace.payments].sort((a, b) =>
    b.due.localeCompare(a.due)
  );
  const sortedCheckins = [...workspace.checkins].sort((a, b) =>
    b.date.localeCompare(a.date)
  );
  const sortedMemberships = [...workspace.memberships].sort((a, b) => a.nextDue.localeCompare(b.nextDue));
  const sortedReminders = [...workspace.reminders].sort((a, b) => a.due.localeCompare(b.due));
  const pendingReminders = sortedReminders.filter(item => item.status === 'Pending');
  const todayKey = today();
  const paymentsToReview = due.filter(item => item.due <= todayKey);
  const remindersToReview = pendingReminders.filter(item => item.due <= todayKey);
  const sessionsToday = upcoming.filter(item => item.date === todayKey);
  const needsAttention = paymentsToReview.length + remindersToReview.length + sessionsToday.length;
  const selectedClient = workspace.clients.find(item => item.id === selectedClientId);

  const action =
    section === 'Overview' || section === 'Clients'
      ? 'client'
      : section === 'Calendar' || section === 'Sessions'
        ? 'session'
        : section === 'Memberships'
          ? 'membership'
        : section === 'Payments'
          ? 'payment'
          : section === 'Messages'
            ? 'reminder'
          : 'checkin';
  const actionLabel =
    section === 'Overview' || section === 'Clients'
      ? 'Add client'
      : section === 'Calendar' || section === 'Sessions'
        ? 'Log session'
        : section === 'Memberships'
          ? 'Add membership'
        : section === 'Payments'
          ? 'Add payment'
          : section === 'Messages'
            ? 'Plan reminder'
          : 'Add check-in';

  // A guest invitation is deliberately outside the private coach sign-in.
  if (visitorToken) return <VisitResponse token={visitorToken} language={language} />;

  // Keep the branded loader on screen until Supabase has restored the session.
  if (!ready) return <CoachDeskSplash language={language} />;

  if (recoveringPassword) {
    return (
      <div className="shell" style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', padding: 24 }}>
        <main className="panel" style={{ width: '100%', maxWidth: 470, padding: 32, textAlign: 'center' }}>
          <div className="brand-mark" style={{ margin: '0 auto 20px' }}><span>SL</span></div>
          <span className="eyebrow">SELF LOVE GYM · COACH DESK</span>
          <h1>{language === 'es' ? 'Crea una contraseña nueva' : 'Create a new password'}</h1>
          <p>{language === 'es' ? 'Escribe tu nueva contraseña para recuperar tu acceso.' : 'Set your new password to regain access to your account.'}</p>
          <div className="language-switch" role="group" aria-label="Language / Idioma" style={{ justifyContent: 'center', margin: '20px 0' }}>
            <button className={language === 'en' ? 'selected' : ''} onClick={() => setLanguage('en')}>English</button>
            <button className={language === 'es' ? 'selected' : ''} onClick={() => setLanguage('es')}>Español</button>
          </div>
          {errorMessage && <p role="alert">{errorMessage}</p>}
          <form onSubmit={event => { event.preventDefault(); void finishPasswordRecovery(); }} style={{ display: 'grid', gap: 12, textAlign: 'left' }}>
            <label>{language === 'es' ? 'Nueva contraseña' : 'New password'}<input type="password" minLength={8} required autoComplete="new-password" value={newPassword} onChange={event => setNewPassword(event.target.value)} style={{ width: '100%', padding: 12 }} /></label>
            <label>{language === 'es' ? 'Confirmar contraseña' : 'Confirm password'}<input type="password" minLength={8} required autoComplete="new-password" value={newPasswordConfirm} onChange={event => setNewPasswordConfirm(event.target.value)} style={{ width: '100%', padding: 12 }} /></label>
            <button className="primary-button" type="submit" style={{ width: '100%', justifyContent: 'center', padding: 15 }}>{language === 'es' ? 'Guardar contraseña' : 'Save new password'}</button>
          </form>
          <p style={{ fontSize: 11, marginTop: 20 }}>POWERED BY THE LAUNCH ERA</p>
        </main>
      </div>
    );
  }

  if (!account) {
    return (
      <div className="shell" style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', padding: 24 }}>
        <main className="panel" style={{ width: '100%', maxWidth: 470, padding: 32, textAlign: 'center' }}>
          <div className="brand-mark" style={{ margin: '0 auto 20px' }}><span>SL</span></div>
          <span className="eyebrow">SELF LOVE GYM · COACH DESK</span>
          <h1>{language === 'es' ? 'Tu espacio de entrenamiento, organizado.' : 'Your coaching space, beautifully organized.'}</h1>
          <p>{creatingAccount ? (language === 'es' ? '¿Es tu primera vez? Usa el mismo correo de tu compra, crea tu cuenta y confírmala. Tu suscripción activa permitirá entrar.' : 'First time here? Create your account with the same email used at checkout, then confirm it. An active subscription unlocks your workspace.') : (language === 'es' ? 'Entra para gestionar clientes, sesiones, membresías y pagos desde un solo lugar.' : 'Sign in to manage clients, sessions, memberships and payments in one place.')}</p>
          {errorMessage && <p role="alert">{errorMessage}</p>}
          {authNotice && <p role="status">{authNotice}</p>}
          <div className="language-switch" role="group" aria-label="Language / Idioma" style={{ justifyContent: 'center', margin: '20px 0' }}>
            <button className={language === 'en' ? 'selected' : ''} onClick={() => setLanguage('en')}>English</button>
            <button className={language === 'es' ? 'selected' : ''} onClick={() => setLanguage('es')}>Español</button>
          </div>
          <p style={{ fontWeight: 700, marginBottom: 8 }}>{creatingAccount ? (language === 'es' ? 'CREAR TU CUENTA' : 'CREATE YOUR ACCOUNT') : (language === 'es' ? 'ENTRAR A TU CUENTA' : 'SIGN IN')}</p>
          <form onSubmit={event => { event.preventDefault(); void signIn(); }} style={{ display: 'grid', gap: 12, textAlign: 'left' }}>
            <label>{language === 'es' ? 'Correo electrónico' : 'Email'}<input type="email" autoComplete="email" required value={loginEmail} onChange={event => setLoginEmail(event.target.value)} style={{ width: '100%', padding: 12 }} /></label>
            <label>{language === 'es' ? 'Contraseña' : 'Password'}<input type="password" autoComplete={creatingAccount ? 'new-password' : 'current-password'} minLength={6} required value={loginPassword} onChange={event => setLoginPassword(event.target.value)} style={{ width: '100%', padding: 12 }} /></label>
          <button type="submit" className="primary-button" disabled={!ready} style={{ width: '100%', justifyContent: 'center', padding: 15 }}>
            <LogIn size={18} /> {ready ? (creatingAccount ? (language === 'es' ? 'Crear cuenta' : 'Create account') : (language === 'es' ? 'Iniciar sesión' : 'Sign in to your account')) : (language === 'es' ? 'Cargando…' : 'Loading…')}
          </button>
          </form>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, margin: '16px 0 24px' }}>
            <button type="button" className="primary-button" onClick={() => { setCreatingAccount(true); setErrorMessage(''); setAuthNotice(''); }} style={{ width: '100%', justifyContent: 'center', padding: 14, background: creatingAccount ? undefined : '#f1ddf4', color: creatingAccount ? undefined : '#24172c' }}>{language === 'es' ? 'Crear una cuenta nueva' : 'Create a new account'}</button>
            <button type="button" className="text-action" onClick={() => { setCreatingAccount(false); setErrorMessage(''); setAuthNotice(''); }} style={{ width: '100%', padding: 12 }}>{language === 'es' ? 'Ya tengo una cuenta · Iniciar sesión' : 'I already have an account · Sign in'}</button>
          </div>
          {!creatingAccount && <button type="button" className="text-action" onClick={async () => {
            setErrorMessage('');
            if (!loginEmail.trim()) { setErrorMessage(language === 'es' ? 'Escribe primero tu correo electrónico.' : 'Enter your email address first.'); return; }
            try {
              await auth.resetPassword(loginEmail.trim());
              setAuthNotice(language === 'es' ? 'Si existe una cuenta con ese correo, recibirás instrucciones para restablecer la contraseña.' : 'If an account exists for this email, you will receive password reset instructions.');
            } catch (cause) { setErrorMessage(cause instanceof Error ? cause.message : 'Could not request password reset'); }
          }} style={{ margin: '0 auto 14px' }}>{language === 'es' ? '¿Olvidaste tu contraseña?' : 'Forgot your password?'}</button>}
          <p style={{ fontSize: 12, marginTop: 8 }}>{language === 'es' ? 'Acceso privado: usa el mismo correo de tu compra. Solo las suscripciones activas y la administradora pueden entrar.' : 'Private access: use your purchase email. Only active subscribers and the owner can sign in.'}</p>
          <p style={{ marginTop: 20, fontSize: 12 }}><a href="./terms.html">{language === 'es' ? 'Términos' : 'Terms'}</a> · <a href="./privacy.html">{language === 'es' ? 'Privacidad' : 'Privacy'}</a></p>
          <p style={{ fontSize: 11 }}>POWERED BY THE LAUNCH ERA</p>
        </main>
      </div>
    );
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">
            <span>SL</span>
          </div>
          <div>
            <strong>Self Love Gym</strong>
            <span>COACH DESK</span>
          </div>
        </div>
        <div className="sidebar-caption">WORKSPACE</div>
        <nav className="side-nav" aria-label="Main navigation">
          {nav.map(({ name, Icon }) => (
            <button
              key={name}
              className={`nav-item ${section === name ? 'active' : ''}`}
              onClick={() => {
                navigate(name);
              }}
            >
              <Icon size={19} strokeWidth={1.9} />
              <span>{name}</span>
              {name === 'Payments' && due.length > 0 && <i>{due.length}</i>}
            </button>
          ))}
        </nav>
        <div className="sidebar-spacer" />
        <div className="sidebar-note">
          <div className="note-icon">
            <Activity size={18} />
          </div>
          <strong>Less admin. More coaching.</strong>
          <p>
            Your clients, sessions and follow-ups, together in one calm place.
          </p>
        </div>
        <div className="sidebar-foot">
          <span className="avatar">{account?.name?.[0] ?? 'S'}</span>
          <div>
            <strong>{account.name}</strong>
            <span>
              Your private workspace
            </span>
          </div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="mobile-brand">
            <span className="brand-mark">
              <span>SL</span>
            </span>
            <strong>Self Love Gym</strong>
          </div>
          <span className="topbar-label">
            COACH DESK <span> / {section}</span>
          </span>
          <div className="top-actions">
            <span className="today-tag">{prettyDate(today(), language)}</span>
            <span className="topbar-private-label">{isPublicPreview ? (language === 'es' ? 'Modo de demostración' : 'Sample preview') : (language === 'es' ? 'Espacio privado' : 'Private workspace')}</span>
          </div>
        </header>

        {!ready ? (
          <div className="loading">Opening your workspace…</div>
        ) : (
          <>
            {isPublicPreview && (
              <div className="demo-strip">
                <span className="demo-dot" />
                <span>
                  <strong>{language === 'es' ? 'Demostración interactiva' : 'Interactive preview'}</strong> · {language === 'es' ? 'Explora con clientes ficticios. Los cambios se quedan en tu navegador.' : 'Explore with fictional clients. Changes stay in your browser.'}
                </span>
                <button
                  onClick={() => {
                    if (window.confirm(language === 'es' ? '¿Restablecer los datos ficticios de la vista de prueba?' : 'Reset fictional preview data?')) {
                      localStorage.removeItem('selflovegym-coachdesk-demo-v1');
                      setWorkspace(sample);
                      setErrorMessage('');
                    }
                  }}
                >
                  {language === 'es' ? 'Reiniciar demo' : 'Reset preview'}
                </button>
              </div>
            )}
            {errorMessage && (
              <div className="error-banner" role="alert">
                {errorMessage}
                <button onClick={() => void restore()}>Reload</button>
              </div>
            )}

            <div className="content">
              <div className={section === 'Overview' ? 'page-heading overview-heading' : (section === 'Clients' && selectedClient ? 'page-heading coach-profile-page-title' : 'page-heading')}>
                <div>
                  <div className="eyebrow">
                    {section === 'Overview'
                      ? 'COACH DESK'
                      : 'COACHING WORKSPACE'}
                  </div>
                  <h1>
                    {section === 'Overview'
                       ? (language === 'es' ? 'Resumen de hoy' : "Today's overview")
                       : section === 'Calendar' ? (language === 'es' ? 'Calendario de clientes' : 'Client calendar')
                       : section}
                  </h1>
                  <p>
                    {section === 'Overview'
                       ? (language === 'es' ? 'Todo lo importante de tus clientes, en un lugar.' : 'Your clients, sessions and follow-ups in one place.')
                       : section === 'Calendar'
                        ? (language === 'es' ? 'Todas las citas de tus clientes, con horarios y detalles.' : 'Every client appointment, time and detail in one calendar.')
                       : section === 'Clients'
                        ? 'Every client, their focus and their next step.'
                        : section === 'Sessions'
                          ? 'A clear record of the work you do together.'
                          : section === 'Memberships'
                            ? 'Recurring plans and each client’s payment link.'
                          : section === 'Settings'
                            ? 'Make this space feel like yours and keep it close on your device.'
                          : section === 'Payments'
                            ? 'Record cash and check payments without mixing them with online charges.'
                            : section === 'Messages'
                              ? 'Write a personal note and keep reminders on your list.'
                            : 'The conversations that keep your coaching personal.'}
                  </p>
                </div>
                {section !== 'Settings' && section !== 'Overview' && !(section === 'Clients' && selectedClient) && <button
                  className="primary-button"
                  onClick={() => openModal(action)}
                  disabled={
                    saving || (action !== 'client' && !workspace.clients.length)
                  }
                >
                  <Plus size={18} />
                  {actionLabel}
                </button>}
              </div>

              {section === 'Overview' && (
                <>
                  <section className="action-center" aria-label={language === 'es' ? 'Prioridades de hoy' : "Today's priorities"}>
                    <div className="action-center-heading">
                      <div>
                        <span className="eyebrow">{language === 'es' ? 'TU AGENDA' : 'YOUR WORKLIST'}</span>
                        <h2>{language === 'es' ? 'Lo que necesita tu atención' : 'What needs your attention'}</h2>
                      </div>
                      <span className="attention-count">{needsAttention > 0 ? needsAttention : (workspace.clients.length === 0 ? '01' : '✓')}</span>
                    </div>
                    <div className="attention-list">
                      {paymentsToReview.length > 0 && <button className="attention-row" type="button" onClick={() => navigate('Payments')}>
                        <span className="attention-icon"><CircleDollarSign size={20}/></span>
                        <span className="attention-details"><strong>{language === 'es' ? 'Pagos por revisar' : 'Payments to review'}</strong><small>{language === 'es' ? `${paymentsToReview.length} ${paymentsToReview.length === 1 ? 'registro pendiente' : 'registros pendientes'} · pagos manuales` : `${paymentsToReview.length} outstanding manual ${paymentsToReview.length === 1 ? 'record' : 'records'}`}</small></span>
                        <ArrowRight size={18} className="attention-arrow" />
                      </button>}
                      {remindersToReview.length > 0 && <button className="attention-row" type="button" onClick={() => navigate('Messages')}>
                        <span className="attention-icon"><Bell size={20}/></span>
                        <span className="attention-details"><strong>{language === 'es' ? 'Recordatorios listos para revisar' : 'Reminders ready to review'}</strong><small>{language === 'es' ? `${remindersToReview.length} para hoy o antes · envío manual` : `${remindersToReview.length} due today or earlier · send manually`}</small></span>
                        <ArrowRight size={18} className="attention-arrow" />
                      </button>}
                      {sessionsToday.length > 0 && <button className="attention-row" type="button" onClick={() => { setCalendarFocusDate(today()); navigate('Calendar'); }}>
                        <span className="attention-icon"><CalendarDays size={20}/></span>
                        <span className="attention-details"><strong>{language === 'es' ? 'Sesiones de hoy' : "Today's sessions"}</strong><small>{language === 'es' ? `${sessionsToday.length} ${sessionsToday.length === 1 ? 'sesión registrada' : 'sesiones registradas'}` : `${sessionsToday.length} ${sessionsToday.length === 1 ? 'scheduled session' : 'scheduled sessions'}`}</small></span>
                        <ArrowRight size={18} className="attention-arrow" />
                      </button>}
                      {needsAttention === 0 && workspace.clients.length === 0 && <button className="attention-row" type="button" onClick={() => openModal('client')}>
                        <span className="attention-icon"><UsersRound size={20}/></span>
                        <span className="attention-details"><strong>{language === 'es' ? 'Añade tu primer cliente' : 'Add your first client'}</strong><small>{language === 'es' ? 'Abre su ficha y empieza a llevar sus registros.' : 'Create a profile to start keeping records.'}</small></span>
                        <ArrowRight size={18} className="attention-arrow" />
                      </button>}
                      {needsAttention === 0 && workspace.clients.length > 0 && <button className="attention-row" type="button" onClick={() => navigate('Clients')}>
                        <span className="attention-icon"><Check size={20}/></span>
                        <span className="attention-details"><strong>{language === 'es' ? 'Todo al día' : 'All caught up'}</strong><small>{language === 'es' ? 'No hay pagos vencidos, recordatorios pendientes ni sesiones para hoy.' : 'No overdue payments, due reminders or sessions today.'}</small></span>
                        <ArrowRight size={18} className="attention-arrow" />
                      </button>}
                    </div>
                  </section>
                  <section className="dashboard-shortcuts" aria-label={language === 'es' ? 'Acciones rápidas' : 'Quick actions'}>
                    <div className="dashboard-shortcuts-title">{language === 'es' ? 'Acciones rápidas' : 'Quick actions'}</div>
                    <div className="dashboard-shortcuts-grid">
                      <button type="button" onClick={() => openModal('client')}><UsersRound size={19}/><span>{language === 'es' ? 'Nuevo cliente' : 'New client'}</span><Plus size={15}/></button>
                      <button type="button" onClick={() => openModal('session')} disabled={!workspace.clients.length}><CalendarDays size={19}/><span>{language === 'es' ? 'Registrar sesión' : 'Log session'}</span><Plus size={15}/></button>
                      <button type="button" onClick={() => openModal('payment')} disabled={!workspace.clients.length}><CircleDollarSign size={19}/><span>{language === 'es' ? 'Anotar pago' : 'Record payment'}</span><Plus size={15}/></button>
                    </div>
                  </section>
                  <div className="stats">
                    <div className="stat stat-feature">
                      <span>ACTIVE CLIENTS</span>
                      <div>
                        <strong>
                          {
                            workspace.clients.filter(
                              item => item.status === 'Active'
                            ).length
                          }
                        </strong>
                        <UsersRound size={25} />
                      </div>
                      <small>People in your care</small>
                    </div>
                    <div className="stat">
                      <span>UPCOMING SESSIONS</span>
                      <div>
                        <strong>{upcoming.length}</strong>
                        <CalendarDays size={24} />
                      </div>
                      <small>On your calendar</small>
                    </div>
                    <div className="stat">
                      <span>PAYMENTS DUE</span>
                      <div>
                        <strong>{money(dueTotal)}</strong>
                        <CircleDollarSign size={24} />
                      </div>
                      <small>{`${due.length} ${due.length === 1 ? 'open entry' : 'open entries'}`}</small>
                    </div>
                    <div className="stat">
                      <span>RECORDED AS PAID</span>
                      <div>
                        <strong>{money(paidTotal)}</strong>
                        <Check size={24} />
                      </div>
                      <small>Manual records only</small>
                    </div>
                  </div>
                  <div className="overview-grid">
                    <section className="panel">
                      <div className="panel-heading">
                        <div>
                          <span className="eyebrow">COMING UP</span>
                          <h2>Next sessions</h2>
                        </div>
                        <button
                          className="arrow-button"
                          onClick={() => navigate('Calendar')}
                        >
                          View all <ArrowRight size={16} />
                        </button>
                      </div>
                      {upcoming.length ? (
                        upcoming.slice(0, 4).map(item => (
                          <button className="list-row coach-upcoming-action" type="button" onClick={() => { setCalendarFocusDate(item.date); navigate('Calendar'); }} key={item.id}>
                            <div className="date-tile">
                              <b>
                                {new Date(
                                  `${item.date}T12:00:00`
                                ).toLocaleDateString('en-US', {
                                  day: '2-digit',
                                })}
                              </b>
                              <span>
                                {new Date(
                                  `${item.date}T12:00:00`
                                ).toLocaleDateString('en-US', {
                                  month: 'short',
                                })}
                              </span>
                            </div>
                            <div className="row-main">
                              <strong>{clientName(item.clientId)}</strong>
                              <small>
                                {formatStart(item.startTime, language)} · {item.type} · {item.minutes} min
                              </small>
                            </div>
                            <ChevronRight size={17} />
                          </button>
                        ))
                      ) : (
                        <div className="empty-mini">
                          No upcoming sessions yet. Add one when you're ready.
                        </div>
                      )}
                    </section>
                    <section className="panel soft-panel">
                      <div className="panel-heading">
                        <div>
                          <span className="eyebrow">STAY CONNECTED</span>
                          <h2>Check-in notes</h2>
                        </div>
                        <button
                          className="arrow-button"
                          onClick={() => setSection('Check-ins')}
                        >
                          View all <ArrowRight size={16} />
                        </button>
                      </div>
                      {sortedCheckins.length ? (
                        sortedCheckins.slice(0, 3).map(item => (
                          <div className="quote-row" key={item.id}>
                            <div className="circle-avatar">
                              {clientName(item.clientId).slice(0, 1)}
                            </div>
                            <div>
                              <div className="quote-top">
                                <strong>{clientName(item.clientId)}</strong>
                                <small>{prettyDate(item.date, language)}</small>
                              </div>
                              <p>{item.note || item.energy}</p>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="empty-mini">
                          A little note after each check-in goes a long way.
                        </div>
                      )}
                    </section>
                  </div>
                </>
              )}

              {section === 'Calendar' && (
                <CoachCalendar
                  language={language}
                  sessions={workspace.sessions}
                  clients={workspace.clients}
                  focusDate={calendarFocusDate}
                  onNewSession={date => openModal('session', undefined, undefined, date)}
                  onEditSession={item => openModal('session', item)}
                  onOpenClient={id => { navigate('Clients'); setSelectedClientId(id); }}
                  visitFor={visitFor}
                  inviteUrlFor={item => visitUrls[item.id]}
                  onIssueVisit={item => void issueVisit(item)}
                  onCopyVisit={item => void copyVisit(item)}
                  onShareVisit={(item, channel) => shareVisit(item, channel)}
                  onMarkVisit={(item, status) => void markVisit(item, status)}
                  visitBusy={visitBusy}
                />
              )}

              {section === 'Clients' && (selectedClient ? (
                <ClientProfile
                  language={language}
                  client={selectedClient}
                  sessions={workspace.sessions.filter(item => item.clientId === selectedClient.id)}
                  payments={workspace.payments.filter(item => item.clientId === selectedClient.id)}
                  memberships={workspace.memberships.filter(item => item.clientId === selectedClient.id)}
                  checkins={workspace.checkins.filter(item => item.clientId === selectedClient.id)}
                  onBack={() => setSelectedClientId(null)}
                  onEdit={() => openModal('client', selectedClient)}
                  onNewSession={() => openModal('session', undefined, selectedClient.id)}
                  onOpenCalendar={date => { setCalendarFocusDate(date); navigate('Calendar'); }}
                />
              ) : (
                <section className="panel list-panel">
                  <div className="list-toolbar">
                    <div>
                      <span className="eyebrow">YOUR PEOPLE</span>
                      <h2>
                        {workspace.clients.length}{' '}
                        {workspace.clients.length === 1 ? 'client' : 'clients'}
                      </h2>
                    </div>
                    <div className="toolbar-right">
                      <label className="search-box">
                        <Search size={17} />
                        <input
                          placeholder="Search clients"
                          value={search}
                          onChange={event => setSearch(event.target.value)}
                        />
                      </label>
                      <button
                        className="secondary-button"
                        onClick={exportCsv}
                        disabled={!workspace.clients.length}
                      >
                        <ArrowDownToLine size={17} /> Export CSV
                      </button>
                    </div>
                  </div>
                  <div className="coach-client-filter" role="group" aria-label={language === 'es' ? 'Filtrar clientes por estado' : 'Filter clients by status'}>
                    {(['all', 'active', 'paused'] as const).map(value => (
                      <button type="button" key={value} aria-pressed={clientFilter === value}
                        className={clientFilter === value ? 'active' : ''}
                        onClick={() => setClientFilter(value)}>
                        {value === 'all' ? (language === 'es' ? 'Todos' : 'All')
                          : value === 'active' ? (language === 'es' ? 'Activos' : 'Active')
                          : (language === 'es' ? 'En pausa' : 'Paused')}
                      </button>
                    ))}
                  </div>
                  {visibleClients.length ? (
                    visibleClients.map(item => (
                      <div className="client-row" key={item.id}>
                        <button type="button" className="client-avatar coach-client-avatar-button" onClick={() => setSelectedClientId(item.id)} aria-label={language === 'es' ? `Abrir ficha de ${item.name}` : `Open ${item.name}'s profile`}>
                          {item.name
                            .split(' ')
                            .map(word => word[0])
                            .slice(0, 2)
                            .join('')
                            .toUpperCase()}
                        </button>
                        <div className="client-info">
                          <button type="button" className="coach-client-name-button" onClick={() => setSelectedClientId(item.id)}><strong>{item.name}</strong></button>
                          <span>
                            {item.focus || 'No focus added'} · Check-in{' '}
                            {item.checkInDay}
                          </span>
                          <button type="button" className="coach-profile-link" onClick={() => setSelectedClientId(item.id)}>
                            {language === 'es' ? 'Ver ficha' : 'View profile'} <ArrowRight size={14}/>
                          </button>
                        </div>
                        <span
                          className={`badge ${item.status === 'Active' ? 'green' : 'muted'}`}
                        >
                          {item.status}
                        </span>
                        <div className="row-actions">
                          <button
                            onClick={() => openModal('client', item)}
                            aria-label={`Edit ${item.name}`}
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => void remove('client', item.id)}
                            aria-label={`Delete ${item.name}`}
                          >
                            <Trash2 size={17} />
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="empty-large">
                      {search
                        ? 'No clients match that search.'
                        : 'Your client list starts here. Add the first person you coach.'}
                    </div>
                  )}
                </section>
              ))}

              {section === 'Sessions' && (
                <section className="panel list-panel">
                  <div className="list-toolbar">
                    <div>
                      <span className="eyebrow">TIME TOGETHER</span>
                      <h2>Session log</h2>
                    </div>
                    <span className="helper">
                      {language === 'es' ? 'Confirmación antes de cada visita. Enviar por correo/SMS abre tu aplicación de mensajes; el envío automático aún no está conectado.' : 'RSVP before each visit. Email/SMS opens a message draft; automatic delivery is not connected yet.'}
                    </span>
                  </div>
                  {visitNotice && <p role="status" className="form-hint">{visitNotice}</p>}
                  {sortedSessions.length ? (
                    sortedSessions.map(item => (
                      <div className="record-row" key={item.id}>
                        <div className="record-icon lavender">
                          <Clock3 size={20} />
                        </div>
                        <div className="record-main">
                          <strong>{clientName(item.clientId)}</strong>
                          <span>
                            {formatStart(item.startTime, language)} · {item.type} · {item.minutes} minutes
                            {item.note ? ` · ${item.note}` : ''}
                          </span>
                          <small style={{ display: 'block', marginTop: 6 }}>
                            RSVP: {visitFor(item)?.status === 'Confirmed' ? (language === 'es' ? 'Confirmado ✓' : 'Confirmed ✓') : visitFor(item)?.status === 'CannotAttend' ? (language === 'es' ? 'No puede asistir' : 'Cannot attend') : (language === 'es' ? 'Pendiente' : 'Pending')} · {visitFor(item)?.attendanceStatus === 'Attended' ? 'Attended' : visitFor(item)?.attendanceStatus === 'NoShow' ? 'No show' : 'Not marked'}
                            {item.date === shifted(1) ? (language === 'es' ? ' · Enviar recordatorio hoy' : ' · Send reminder today') : ''}
                          </small>
                          {visitUrls[item.id] && <p style={{ overflowWrap: 'anywhere', marginTop: 6, fontSize: 11 }}><a href={visitUrls[item.id]} target="_blank" rel="noreferrer">Private RSVP link</a> · {visitUrls[item.id]}</p>}
                        </div>
                        <span className="record-date">
                          {prettyDate(item.date, language)}
                        </span>
                        <div className="row-actions" style={{ flexWrap: 'wrap' }}>
                          <button onClick={() => void issueVisit(item)} disabled={visitBusy === item.id}>{visitBusy === item.id ? 'Working…' : visitFor(item) ? 'New RSVP link' : 'Create RSVP link'}</button>
                          {visitUrls[item.id] && <>
                            <button onClick={() => void copyVisit(item)}>Copy link</button>
                            <button onClick={() => shareVisit(item, 'email')}>Email</button>
                            <button onClick={() => shareVisit(item, 'sms')}>SMS</button>
                          </>}
                          {visitFor(item) && <><button onClick={() => void markVisit(item, 'Attended')} disabled={visitBusy === item.id}>Attended</button><button onClick={() => void markVisit(item, 'NoShow')} disabled={visitBusy === item.id}>No-show</button></>}
                          <button onClick={() => openModal('session', item)}>
                            Edit
                          </button>
                          <button
                            onClick={() => void remove('session', item.id)}
                            aria-label="Delete session"
                          >
                            <Trash2 size={17} />
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="empty-large">
                      No sessions yet. Log a session to keep your schedule
                      together.
                    </div>
                  )}
                </section>
              )}

              {section === 'Memberships' && (
                <>
                  <section className="stripe-connection-panel" aria-label={language === 'es' ? 'Cobrar con Stripe' : 'Collect payments with Stripe'}>
                    <div className="stripe-connection-summary">
                      <div>
                        <span className="eyebrow">{language === 'es' ? 'MEMBRESÍAS ONLINE' : 'ONLINE MEMBERSHIPS'}</span>
                        <h2>{language === 'es' ? 'Comparte tu enlace de pago de Stripe' : 'Share your Stripe payment link'}</h2>
                        <p>{language === 'es'
                          ? 'Usa un Payment Link de tu propia cuenta de Stripe para cobrar una membresía semanal o mensual. Añade el enlace aquí y selecciona la misma frecuencia para mantener tu registro organizado. Tus clientes pagan directamente en Stripe y los fondos se procesan en la cuenta que configuraste allí.'
                          : 'Use a Payment Link from your own Stripe account to collect a weekly or monthly membership payment. Add the link here and choose the same billing frequency to keep your records organized. Clients pay directly through Stripe, with funds processed in the account you configured there.'}</p>
                      </div>
                      <span className="stripe-connection-status"><Check size={16}/>{language === 'es' ? 'Cobros por enlace disponibles' : 'Payment Links supported'}</span>
                    </div>
                    <div className="stripe-manual-actions stripe-primary-actions">
                      <button type="button" className="primary-button" onClick={() => openModal('membership')} disabled={!workspace.clients.length}>
                        {language === 'es' ? 'Añadir enlace a una membresía' : 'Add link to a membership'} <Plus size={16}/>
                      </button>
                      <a className="secondary-button" href="https://dashboard.stripe.com/payment-links/create/standard-pricing" target="_blank" rel="noopener noreferrer">
                        {language === 'es' ? 'Crear enlace en Stripe' : 'Create link in Stripe'} <ExternalLink size={16}/>
                      </a>
                    </div>
                    <details className="stripe-manual-details">
                      <summary>{language === 'es' ? 'Cómo funcionan los cobros' : 'How payments work'} <ChevronRight size={17}/></summary>
                      <div className="stripe-manual-body">
                        <p>{language === 'es'
                          ? 'El enlace debe pertenecer a tu propia cuenta de Stripe y usar un precio recurrente semanal o mensual. Asegúrate de que la frecuencia coincida con la que guardas aquí. Stripe procesa los pagos y las renovaciones; Coach Desk guarda y comparte el enlace, pero no confirma automáticamente los cobros ni administra cancelaciones o reembolsos.'
                          : 'The link must belong to your own Stripe account and use a recurring weekly or monthly price. Make sure its billing frequency matches the one saved here. Stripe processes payments and renewals; Coach Desk stores and shares the link but cannot verify link ownership, billing frequency or whether a payment succeeded, and does not manage cancellations or refunds.'}</p>
                      </div>
                    </details>
                  </section>
                  <section className="panel list-panel"><div className="list-toolbar"><div><span className="eyebrow">YOUR PLANS</span><h2>Client memberships</h2></div><span className="helper">{language === 'es' ? 'Los pagos se reciben directamente en tu Stripe' : 'Payments go directly to your Stripe account'}</span></div>
                    {sortedMemberships.length ? sortedMemberships.map(item => {
                      const client = workspace.clients.find(row => row.id === item.clientId);
                      return <div className="record-row" key={item.id}><div className="record-icon lavender"><CreditCard size={20} /></div><div className="record-main"><strong>{item.name} · {client?.name ?? 'Client'}</strong><span>{money(item.amount)} / {item.interval.toLowerCase()} · Next review {prettyDate(item.nextDue, language)} · {item.status}</span></div>
                        <div className="row-actions membership-actions">
                          {isStripePaymentLink(item.paymentLink) && mode === 'account' ? <>
                            <a href={item.paymentLink} target="_blank" rel="noopener noreferrer">{language === 'es' ? 'Abrir cobro' : 'Open checkout'}</a>
                            <button type="button" onClick={async () => {
                              try {
                                await navigator.clipboard.writeText(item.paymentLink);
                                setCopiedPaymentLink(item.id);
                              } catch {
                                setErrorMessage(language === 'es' ? 'No se pudo copiar. Abre el enlace y cópialo desde Stripe.' : 'Could not copy. Open the link and copy it from Stripe.');
                              }
                            }}>{copiedPaymentLink === item.id ? (language === 'es' ? 'Copiado ✓' : 'Copied ✓') : (language === 'es' ? 'Copiar enlace' : 'Copy link')}</button>
                            <button type="button" onClick={() => client && compose(client, `Hi ${client.name.split(' ')[0]}! Here is the link for your ${item.name} membership: ${item.paymentLink}`, `${item.name} membership`)}>{language === 'es' ? 'Enviar correo' : 'Email link'}</button>
                            <button type="button" onClick={() => client && compose(client, `Hi ${client.name.split(' ')[0]}! Here is your ${item.name} membership link: ${item.paymentLink}`, '', 'sms')}>{language === 'es' ? 'Enviar SMS' : 'Text link'}</button>
                          </> : mode === 'demo' ? <span className="helper">{language === 'es' ? 'Vista de prueba' : 'Preview only'}</span>
                          : <button type="button" onClick={() => openModal('membership', item)}>{language === 'es' ? 'Pegar enlace de cobro' : 'Add payment link'}</button>}
                          <button onClick={() => openModal('membership', item)}>Edit</button><button onClick={() => void remove('membership', item.id)} aria-label="Delete membership"><Trash2 size={17} /></button>
                        </div></div>;
                    }) : <div className="empty-large">Create the first membership for a client.</div>}
                  </section>
                  <p className="section-note">{language === 'es' ? 'Los pagos online se administran directamente en Stripe. Coach Desk solo guarda los enlaces que añadas manualmente y no confirma los cobros.' : 'Online payments are managed directly in Stripe. Coach Desk only saves the links you enter manually and cannot confirm charges.'}</p>
                </>
              )}

              {section === 'Payments' && (
                <section className="panel list-panel">
                  <div className="list-toolbar">
                    <div>
                      <span className="eyebrow">CLEAR AND SIMPLE</span>
                      <h2>Payment log</h2>
                    </div>
                    <span className="helper">
                      Cash and check records · online billing stays in Stripe
                    </span>
                  </div>
                  {sortedPayments.length ? (
                    sortedPayments.map(item => (
                      <div className="record-row" key={item.id}>
                        <div className="record-icon peach">
                          <CircleDollarSign size={20} />
                        </div>
                        <div className="record-main">
                          <strong>{clientName(item.clientId)}</strong>
                          <span>
                            Due {prettyDate(item.due, language)} · {money(item.amount)}
                            {item.status === 'Paid' ? ` · ${item.method || 'Method not recorded'}${item.method === 'Check' && item.checkNumber ? ` #${item.checkNumber}` : ''} · ${prettyDate(item.paidAt || item.due, language)}` : ''}
                          </span>
                        </div>
                        <button
                          className={`badge badge-button ${item.status === 'Paid' ? 'green' : 'amber'}`}
                          disabled={saving}
                          onClick={() => openModal('payment', item)}
                          title="Edit payment record"
                        >
                          {item.status === 'Paid' ? '✓ Paid' : 'Record payment'}
                        </button>
                        <div className="row-actions">
                          <button onClick={() => openModal('payment', item)}>
                            Edit
                          </button>
                          <button
                            onClick={() => void remove('payment', item.id)}
                            aria-label="Delete payment"
                          >
                            <Trash2 size={17} />
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="empty-large">
                      No payments recorded yet. Add an entry when you need it.
                    </div>
                  )}
                </section>
              )}

              {section === 'Messages' && (
                <>
                  <div className="membership-intro message-intro"><div><span className="eyebrow">PERSONAL FOLLOW-UPS</span><h2>Messages with intention.</h2><p>{language === 'es' ? 'Revisa los seguimientos preparados automáticamente y aprueba cada mensaje antes de enviarlo. Los recordatorios personales siguen siendo borradores que puedes abrir y enviar desde tu correo o SMS.' : 'Review follow-ups prepared automatically and approve each message before it sends. Personal reminders remain drafts you can open and send from your email or SMS app.'}</p></div><Bell size={36} /></div>
                  {mode === 'account' && (
                    <section className="panel list-panel">
                      <div className="list-toolbar"><div><span className="eyebrow">EMAIL AUTOMATION</span><h2>{language === 'es' ? 'Revisar antes de enviar' : 'Review before sending'}</h2></div><button onClick={() => void loadCoachEmailQueue()} disabled={emailQueueLoading}>{language === 'es' ? 'Actualizar' : 'Refresh'}</button></div>
                      <p className="section-note">{language === 'es' ? 'Nada se envía hasta que lo apruebes. Cuando un mensaje empieza a procesarse, ya no se puede cancelar.' : 'Nothing sends until you approve it. Once a message starts processing, it can no longer be cancelled.'}</p>
                      <div className="row-actions" style={{ flexWrap: 'wrap', marginBottom: 14 }}>
                        {emailConnection.connected ? <><span className="helper">{language === 'es' ? 'Conectado:' : 'Connected:'} {emailConnection.email} · {emailConnection.provider === 'google' ? 'Gmail' : 'Outlook'}</span><button onClick={() => void disconnectCoachMailbox()} disabled={emailConnectionBusy}>{language === 'es' ? 'Desconectar' : 'Disconnect'}</button></> : <><button onClick={() => void connectCoachMailbox('google')} disabled={emailConnectionBusy}>{language === 'es' ? 'Conectar Gmail' : 'Connect Gmail'}</button><button onClick={() => void connectCoachMailbox('microsoft')} disabled={emailConnectionBusy}>{language === 'es' ? 'Conectar Outlook' : 'Connect Outlook'}</button></>}
                      </div>
                      {emailConnectionNotice && <p role="status">{emailConnectionNotice}</p>}
                      {emailQueueNotice && <p role="status">{emailQueueNotice}</p>}
                      {emailQueueLoading ? <div className="empty-large">{language === 'es' ? 'Cargando borradores…' : 'Loading drafts…'}</div> : emailQueue.length ? emailQueue.map(item => {
                        const locked = Boolean(item.locked_at) || item.status === 'sending';
                        const approved = Boolean(item.approved_at);
                        const busy = emailQueueBusy === item.id;
                        return <div className="record-row" key={item.id}>
                          <div className="record-icon peach"><Mail size={20} /></div>
                          <div className="record-main" style={{ flex: 1, minWidth: 0 }}>
                            <strong>{item.event_type.replaceAll('_', ' ')} · {item.status.replaceAll('_', ' ')}</strong>
                            <small>{prettyDate(item.scheduled_at.slice(0, 10), language)} · {approved ? (language === 'es' ? 'Aprobado' : 'Approved') : (language === 'es' ? 'Requiere aprobación' : 'Needs approval')}</small>
                            <div className="field"><label>{language === 'es' ? 'Para' : 'To'}</label><input type="email" value={item.recipient} disabled={locked} onChange={event => updateEmailQueueItem(item.id, { recipient: event.target.value })} /></div>
                            <div className="field"><label>{language === 'es' ? 'Asunto' : 'Subject'}</label><input value={item.subject} disabled={locked} onChange={event => updateEmailQueueItem(item.id, { subject: event.target.value })} /></div>
                            <div className="field"><label>{language === 'es' ? 'Mensaje' : 'Message'}</label><textarea rows={3} value={item.body} disabled={locked} onChange={event => updateEmailQueueItem(item.id, { body: event.target.value })} /></div>
                            {item.last_error && <small role="alert">{item.last_error}</small>}
                            {locked && <small>{language === 'es' ? 'El worker ya está procesando este mensaje.' : 'The worker is already processing this message.'}</small>}
                          </div>
                          <div className="row-actions membership-actions" style={{ alignSelf: 'flex-start', flexWrap: 'wrap' }}>
                            <button onClick={() => void saveEmailQueueItem(item)} disabled={locked || busy}>{language === 'es' ? 'Guardar' : 'Save draft'}</button>
                            <button onClick={() => void approveEmailQueueItem(item)} disabled={locked || busy || approved || !emailConnection.connected}>{approved ? (language === 'es' ? 'Aprobado' : 'Approved') : (language === 'es' ? 'Aprobar y enviar' : 'Approve & queue')}</button>
                            <button onClick={() => void cancelEmailQueueItem(item)} disabled={locked || busy}>{language === 'es' ? 'Cancelar' : 'Cancel'}</button>
                          </div>
                        </div>;
                      }) : <div className="empty-large">{language === 'es' ? 'No hay borradores automáticos pendientes.' : 'No automatic drafts are waiting for review.'}</div>}
                    </section>
                  )}
                  {mode === 'account' && isCoachAdmin && (
                    <section className="panel list-panel">
                      <div className="list-toolbar"><div><span className="eyebrow">INQUIRY ROUTING</span><h2>{language === 'es' ? 'Asignar consultas a coaches' : 'Assign inquiries to coaches'}</h2></div><button onClick={() => void loadCoachEmailQueue()}>{language === 'es' ? 'Actualizar' : 'Refresh'}</button></div>
                      <p className="section-note">{language === 'es' ? 'Solo las consultas asignadas generan seguimientos. Elige un coach con Gmail u Outlook conectado.' : 'Only assigned inquiries generate follow-ups. Choose a coach with Gmail or Outlook connected.'}</p>
                      {!assignmentCoaches.length && <p className="helper">{language === 'es' ? 'Todavía no hay coaches con buzones conectados.' : 'No coaches have connected mailboxes yet.'}</p>}
                      {coachInquiries.length ? coachInquiries.map(inquiry => <div className="record-row" key={inquiry.id}>
                        <div className="record-icon peach"><Mail size={20} /></div>
                        <div className="record-main" style={{ flex: 1, minWidth: 0 }}>
                          <strong>{inquiry.full_name}</strong>
                          <small>{inquiry.email} · {inquiry.status}</small>
                          <select value={inquiry.assigned_coach_id ?? ''} onChange={event => updateInquiryAssignment(inquiry.id, event.target.value)} disabled={!assignmentCoaches.length} style={{ width: '100%', minHeight: 42, marginTop: 8 }}>
                            <option value="">{language === 'es' ? 'Sin asignar' : 'Unassigned'}</option>
                            {assignmentCoaches.map(coach => <option key={coach.coach_id} value={coach.coach_id}>{coach.email} · {coach.provider === 'google' ? 'Gmail' : 'Outlook'}</option>)}
                          </select>
                        </div>
                        <div className="row-actions"><button onClick={() => void assignInquiryToCoach(inquiry)} disabled={!inquiry.assigned_coach_id || inquiryAssignBusy === inquiry.id}>{inquiryAssignBusy === inquiry.id ? (language === 'es' ? 'Guardando…' : 'Saving…') : (language === 'es' ? 'Asignar' : 'Assign')}</button></div>
                      </div>) : <div className="empty-large">{language === 'es' ? 'No hay consultas abiertas para asignar.' : 'No open inquiries to assign.'}</div>}
                    </section>
                  )}
                  {mode === 'account' && emailConnection.connected && (
                    <section className="panel list-panel">
                      <div className="list-toolbar"><div><span className="eyebrow">CONNECTED MAILBOX</span><h2>{language === 'es' ? 'Bandeja de entrada' : 'Inbox'}</h2></div><button onClick={() => void loadCoachEmailQueue()}>{language === 'es' ? 'Actualizar' : 'Refresh'}</button></div>
                      {emailInbox.length ? emailInbox.map(message => <div className="record-row" key={message.id}>
                        <div className="record-icon peach"><Mail size={20} /></div>
                        <div className="record-main"><strong>{message.subject || (language === 'es' ? 'Sin asunto' : 'No subject')}</strong><span>{message.from?.[0]?.email || 'Unknown sender'}</span><small>{message.snippet || ''}</small></div>
                        <div className="row-actions"><button onClick={() => startEmailReply(message)}>{language === 'es' ? 'Responder' : 'Reply'}</button></div>
                      </div>) : <div className="empty-large">{language === 'es' ? 'No hay mensajes en la bandeja.' : 'No messages in this inbox yet.'}</div>}
                      {emailReply && <form className="panel" onSubmit={event => { event.preventDefault(); void sendEmailReply(); }} style={{ marginTop: 14 }}>
                        <div className="field"><label>{language === 'es' ? 'Para' : 'To'}</label><input type="email" value={emailReply.to} onChange={event => setEmailReply(current => current ? { ...current, to: event.target.value } : current)} required /></div>
                        <div className="field"><label>{language === 'es' ? 'Asunto' : 'Subject'}</label><input value={emailReply.subject} onChange={event => setEmailReply(current => current ? { ...current, subject: event.target.value } : current)} required /></div>
                        <div className="field"><label>{language === 'es' ? 'Mensaje' : 'Message'}</label><textarea rows={4} value={emailReply.body} onChange={event => setEmailReply(current => current ? { ...current, body: event.target.value } : current)} required /></div>
                        <div className="row-actions"><button type="button" onClick={() => setEmailReply(null)}>{language === 'es' ? 'Cerrar' : 'Cancel'}</button><button type="submit" disabled={emailConnectionBusy || !emailReply.body.trim()}>{language === 'es' ? 'Enviar respuesta' : 'Send reply'}</button></div>
                      </form>}
                    </section>
                  )}
                  <section className="panel list-panel"><div className="list-toolbar"><div><span className="eyebrow">REMINDER LIST</span><h2>Planned messages</h2></div><span className="helper">{`${pendingReminders.filter(item => item.due <= today()).length} due today or earlier`}</span></div>
                    {sortedReminders.length ? sortedReminders.map(item => {
                      const client = workspace.clients.find(row => row.id === item.clientId);
                      return <div className="record-row" key={item.id}><div className="record-icon peach"><Bell size={20} /></div><div className="record-main"><strong>{item.subject} · {client?.name ?? 'Client'}</strong><span>{item.message}</span><small>{prettyDate(item.due, language)} · {item.status === 'Done' ? 'Completed manually' : item.due <= today() ? 'Ready to send' : 'Upcoming'}</small></div><div className="row-actions membership-actions">{item.status === 'Pending' && <><button onClick={() => client && compose(client, item.message, item.subject)}><Mail size={15} /> Open email draft</button><button onClick={() => client && compose(client, item.message, item.subject, 'sms')}><Send size={15} /> Open SMS draft</button><button onClick={() => void completeReminder(item)}>Mark done</button></>}<button onClick={() => openModal('reminder', item)}>Edit</button><button onClick={() => void remove('reminder', item.id)} aria-label="Delete reminder"><Trash2 size={17} /></button></div></div>;
                    }) : <div className="empty-large">No reminders yet. Plan a personal follow-up for a client.</div>}
                  </section>
                  <p className="section-note">Mark a reminder done only after you have sent the message yourself.</p>
                  <section className="panel list-panel"><div className="list-toolbar"><div><span className="eyebrow">COMPOSE NOW</span><h2>Quick message</h2></div></div><div className="message-client-list">{workspace.clients.map(client => <div key={client.id}><strong>{client.name}</strong><div className="row-actions"><button onClick={() => compose(client, `Hi ${client.name.split(' ')[0]}! Just checking in. How are you feeling this week?`, 'Checking in')}><Mail size={15} /> Open email draft</button><button onClick={() => compose(client, `Hi ${client.name.split(' ')[0]}! Just checking in. How are you feeling this week?`, '', 'sms')}><MessageCircle size={15} /> Open SMS draft</button></div></div>)}</div></section>
                </>
              )}

              {section === 'Check-ins' && (
                <section className="panel list-panel">
                  <div className="list-toolbar">
                    <div>
                      <span className="eyebrow">A PERSONAL TOUCH</span>
                      <h2>Weekly check-ins</h2>
                    </div>
                    <span className="helper">
                      Private notes for your own records
                    </span>
                  </div>
                  {sortedCheckins.length ? (
                    sortedCheckins.map(item => (
                      <div className="record-row checkin-row" key={item.id}>
                        <div className="record-icon blue">
                          <Heart size={20} />
                        </div>
                        <div className="record-main">
                          <strong>
                            {clientName(item.clientId)}{' '}
                            <span className="energy">{item.energy}</span>
                          </strong>
                          <span>{item.note || 'No note added'}</span>
                        </div>
                        <span className="record-date">
                          {prettyDate(item.date, language)}
                        </span>
                        <div className="row-actions">
                          <button onClick={() => openModal('checkin', item)}>
                            Edit
                          </button>
                          <button
                            onClick={() => void remove('checkin', item.id)}
                            aria-label="Delete check-in"
                          >
                            <Trash2 size={17} />
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="empty-large">
                      No check-ins recorded yet. Keep a short note after your
                      next conversation.
                    </div>
                  )}
                </section>
              )}

              {section === 'Settings' && (
                <div className="settings-grid">
                  {false && isOwner && <section className="panel settings-panel" style={{ gridColumn: '1 / -1' }}>
                    <span className="eyebrow">OWNER · ADMIN ACCESS</span>
                    <h2>{language === 'es' ? 'Controla quién puede entrar' : 'Control who can join'}</h2>
                    <p>{language === 'es' ? 'Solo las personas que autorices aquí podrán acceder a su espacio. Crear una cuenta no da acceso automáticamente.' : 'Only people you approve here can access a workspace. Creating an account does not grant access.'}</p>
                    <form onSubmit={async event => {
                      event.preventDefault();
                      try {
                        await ownerAccess.invite(inviteEmail);
                        setInvites(await ownerAccess.listInvites());
                        setInviteEmail('');
                        setInviteNotice(language === 'es' ? 'Correo autorizado. La persona ya puede registrarse y confirmar su correo.' : 'Email approved. This person can now register and verify their email.');
                      } catch (cause) { setInviteNotice(cause instanceof Error ? cause.message : 'Could not approve email'); }
                    }} style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                      <input type="email" required value={inviteEmail} onChange={event => setInviteEmail(event.target.value)} placeholder="coach@example.com" aria-label="Email to approve" style={{ flex: 1, minWidth: 170, padding: 12 }} />
                      <button className="primary-button" type="submit">{language === 'es' ? 'Autorizar correo' : 'Approve email'}</button>
                    </form>
                    {inviteNotice && <p role="status">{inviteNotice}</p>}
                    {invites.map(item => <div key={item.email} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center', marginTop: 12 }}>
                      <span>{item.email}</span>
                      <button type="button" onClick={async () => { try { await ownerAccess.revoke(item.email); setInvites(await ownerAccess.listInvites()); setInviteNotice(language === 'es' ? 'Acceso revocado' : 'Access revoked'); } catch (cause) { setInviteNotice(cause instanceof Error ? cause.message : 'Could not revoke access'); } }}>{language === 'es' ? 'Revocar' : 'Revoke'}</button>
                    </div>)}
                  </section>}
                  <section className="panel settings-panel">
                    <span className="eyebrow">{language === 'es' ? 'IDIOMA' : 'LANGUAGE'}</span>
                    <h2>{language === 'es' ? 'Elige cómo quieres ver la app' : 'Choose your language'}</h2>
                    <p>{language === 'es' ? 'Puedes cambiarlo cuando quieras. Tu preferencia se guarda en este dispositivo.' : 'Switch whenever you like. Your choice is saved on this device.'}</p>
                    <div className="language-switch" role="group" aria-label="Language / Idioma">
                      <button className={language === 'en' ? 'selected' : ''} aria-pressed={language === 'en'} onClick={() => setLanguage('en')}>English</button>
                      <button className={language === 'es' ? 'selected' : ''} aria-pressed={language === 'es'} onClick={() => setLanguage('es')}>Español</button>
                    </div>
                  </section>
                  <section className="panel settings-panel">
                    <span className="eyebrow">{language === 'es' ? 'AYUDA' : 'HELP'}</span>
                    <h2>{language === 'es' ? 'Pon la app en tu pantalla' : 'Add the app to your screen'}</h2>
                    <p>{language === 'es' ? 'Abre este mismo enlace en el dispositivo donde la quieres usar.' : 'Open this same link on the device where you want to use it.'}</p>
                    <div className="install-steps">
                      <div><strong>iPhone / iPad · Safari</strong><span>{language === 'es' ? 'Toca Compartir → Añadir a pantalla de inicio → Añadir.' : 'Tap Share → Add to Home Screen → Add.'}</span></div>
                      <div><strong>Android · Chrome</strong><span>{language === 'es' ? 'Toca el menú de tres puntos → Añadir a pantalla principal o Instalar app.' : 'Tap the three-dot menu → Add to Home screen or Install app.'}</span></div>
                      <div><strong>{language === 'es' ? 'Computadora · Chrome' : 'Computer · Chrome'}</strong><span>{language === 'es' ? 'Abre el menú de tres puntos → Transmitir, guardar y compartir → Instalar página como app.' : 'Open the three-dot menu → Cast, save, and share → Install page as app.'}</span></div>
                    </div>
                    <p className="settings-hint">{language === 'es' ? 'Tus registros privados se guardan en tu cuenta.' : 'Your private records are saved to your account.'}</p>
                  </section>
                  <section className="panel settings-panel">
                    <span className="eyebrow">{language === 'es' ? 'ACCESO A TU CUENTA' : 'YOUR ACCOUNT'}</span>
                    <h2>{language === 'es' ? 'Tu sesión se mantiene iniciada' : 'Stay signed in on this device'}</h2>
                    <p>{language === 'es' ? 'Coach Desk recordará tu acceso en este dispositivo mientras la sesión esté vigente. Si cierras sesión, borras los datos del navegador o cambias de navegador, tendrás que entrar otra vez.' : "Coach Desk remembers your login on this device while your session remains valid. Signing out, clearing browser data or switching browsers requires another sign-in."}</p>
                    <span className="account-identity">{account.email}</span>
                    <button className="secondary-button signout-button" type="button" onClick={() => {
                      if (window.confirm(language === 'es' ? '¿Cerrar sesión? Tendrás que volver a iniciar sesión con tu contraseña.' : 'Sign out? You will need your password the next time you sign in.')) {
                        void signOut();
                      }
                    }}><LogOut size={17}/>{language === 'es' ? 'Cerrar sesión' : 'Sign out'}</button>
                  </section>
                  <section className="panel settings-panel">
                    <span className="eyebrow">{language === 'es' ? 'LEGALES' : 'LEGAL'}</span>
                    <h2>{language === 'es' ? 'Tus datos y condiciones' : 'Your data and terms'}</h2>
                    <p>{language === 'es' ? 'Consulta cómo funciona este servicio y qué información guarda.' : 'Read how the service works and what information it keeps.'}</p>
                    <div className="legal-links"><a href="terms.html" target="_blank" rel="noopener noreferrer">{language === 'es' ? 'Términos y condiciones' : 'Terms & conditions'} <ExternalLink size={15} /></a><a href="privacy.html" target="_blank" rel="noopener noreferrer">{language === 'es' ? 'Política de privacidad' : 'Privacy policy'} <ExternalLink size={15} /></a></div>
                    <p className="settings-hint">{language === 'es' ? '¿Necesitas ayuda? Escríbenos a hello@thelaunchera.com.' : 'Need help? Email hello@thelaunchera.com.'}</p>
                  </section>
                </div>
              )}

              <footer className="content-footer">
                <span>SELF LOVE GYM · COACH DESK <b>· POWERED BY THE LAUNCH ERA</b></span>
                <span>
                  {'PRIVATE WORKSPACE'}{' '}
                  {saving ? '· SAVING…' : ''}
                </span>
              </footer>
            </div>
          </>
        )}
      </main>

      {moreOpen && <div className="more-menu" role="menu" aria-label={language === 'es' ? 'Otras secciones' : 'More sections'}>{nav.filter(item => ['Sessions', 'Memberships', 'Messages', 'Check-ins', 'Settings'].includes(item.name)).map(({ name, Icon }) => <button key={name} role="menuitem" onClick={() => navigate(name)}><Icon size={18} />{language === 'es' ? ({ Sessions: 'Sesiones', Memberships: 'Membresías', Messages: 'Mensajes', 'Check-ins': 'Seguimientos', Settings: 'Ajustes' } as Record<string, string>)[name] : name}</button>)}</div>}
      <nav className="bottom-nav" aria-label="Mobile navigation">
        {nav.filter(item => ['Overview', 'Clients', 'Calendar', 'Payments'].includes(item.name)).map(({ name, Icon }) => (
          <button
            key={name}
            className={section === name ? 'active' : ''}
            onClick={() => navigate(name)}
          >
            <Icon size={20} />
            <span>{name}</span>
          </button>
        ))}
        <button className={moreOpen || ['Sessions', 'Memberships', 'Messages', 'Check-ins', 'Settings'].includes(section) ? 'active' : ''} onClick={() => setMoreOpen(value => !value)} aria-expanded={moreOpen} aria-label={language === 'es' ? 'Más secciones' : 'More sections'}><MoreHorizontal size={20} /><span>{language === 'es' ? 'Más' : 'More'}</span></button>
      </nav>

      {modal && (
        <div
          className="modal-backdrop"
          onMouseDown={event => {
            if (event.target === event.currentTarget) setModal(null);
          }}
        >
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label={`${form.id ? 'Edit' : 'Add'} ${modal}`}
          >
            <div className="modal-heading">
              <div>
                <span className="eyebrow">COACH DESK</span>
                <h2>
                  {form.id ? 'Edit' : 'Add'}{' '}
                  {modal === 'checkin' ? 'check-in' : modal}
                </h2>
              </div>
              <button
                className="icon-button"
                onClick={() => setModal(null)}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>
            <form onSubmit={event => void submitForm(event)}>
              {modal === 'client' ? (
                <>
                  <label>
                    Client name
                    <input
                      maxLength={80}
                      value={form.name}
                      onChange={event =>
                        setForm({ ...form, name: event.target.value })
                      }
                      placeholder="e.g. Maya Brooks"
                    />
                  </label>
                  <label>
                    Focus / goal
                    <input
                      maxLength={100}
                      value={form.focus}
                      onChange={event =>
                        setForm({ ...form, focus: event.target.value })
                      }
                      placeholder="e.g. Build strength"
                    />
                  </label>
                  <div className="form-grid">
                    <label>
                      Joined
                      <input
                        type="date"
                        value={form.joined}
                        onChange={event =>
                          setForm({ ...form, joined: event.target.value })
                        }
                        required
                      />
                    </label>
                    <label>
                      Status
                      <select
                        value={form.status}
                        onChange={event =>
                          setForm({ ...form, status: event.target.value })
                        }
                      >
                        <option>Active</option>
                        <option>Paused</option>
                      </select>
                    </label>
                  </div>
                  <div className="form-grid"><label>Email for messages<input type="email" maxLength={120} value={form.email} onChange={event => setForm({ ...form, email: event.target.value })} placeholder="client@example.com" /></label><label>Mobile phone<input type="tel" maxLength={40} value={form.phone} onChange={event => setForm({ ...form, phone: event.target.value })} placeholder="+1 555 000 0000" /></label></div>
                  <label>
                    Check-in day
                    <select
                      value={form.checkInDay}
                      onChange={event =>
                        setForm({ ...form, checkInDay: event.target.value })
                      }
                    >
                      {[
                        'Monday',
                        'Tuesday',
                        'Wednesday',
                        'Thursday',
                        'Friday',
                        'Saturday',
                        'Sunday',
                      ].map(day => (
                        <option key={day}>{day}</option>
                      ))}
                    </select>
                  </label>
                </>
              ) : (
                <>
                  <label>
                    Client
                    <select
                      value={form.clientId}
                      onChange={event =>
                        setForm({ ...form, clientId: event.target.value })
                      }
                      required
                    >
                      {workspace.clients.map(item => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  {modal === 'session' && (
                    <>
                      <div className="form-grid">
                        <label>
                          Date
                          <input
                            type="date"
                            value={form.date}
                            onChange={event =>
                              setForm({ ...form, date: event.target.value })
                            }
                            required
                          />
                        </label>
                        <label>
                          {language === 'es' ? 'Hora de inicio' : 'Start time'}
                          <input
                            type="time"
                            step="900"
                            ref={sessionStartTimeRef}
                            defaultValue={form.startTime || ''}
                            required={!form.id}
                          />
                        </label>
                        <label>
                          Minutes
                          <input
                            type="number"
                            min="1"
                            max="600"
                            value={form.minutes}
                            onChange={event =>
                              setForm({ ...form, minutes: event.target.value })
                            }
                            required
                          />
                        </label>
                      </div>
                      <label>
                        Type
                        <select
                          value={form.type}
                          onChange={event =>
                            setForm({ ...form, type: event.target.value })
                          }
                        >
                          <option>Strength</option>
                          <option>Pilates</option>
                          <option>Mobility</option>
                          <option>Cardio</option>
                          <option>Other</option>
                        </select>
                      </label>
                      <label>
                        Private note
                        <textarea
                          maxLength={240}
                          value={form.note}
                          onChange={event =>
                            setForm({ ...form, note: event.target.value })
                          }
                          placeholder="Optional note"
                        />
                      </label>
                    </>
                  )}
                  {modal === 'payment' && (
                    <>
                      <div className="form-grid">
                        <label>
                          Amount (USD)
                          <input
                            type="number"
                            min="0"
                            max="100000"
                            step="0.01"
                            value={form.amount}
                            onChange={event =>
                              setForm({ ...form, amount: event.target.value })
                            }
                            required
                          />
                        </label>
                        <label>
                          Due date
                          <input
                            type="date"
                            value={form.due}
                            onChange={event =>
                              setForm({ ...form, due: event.target.value })
                            }
                            required
                          />
                        </label>
                      </div>
                      <label>
                        Status
                        <select
                          value={form.status}
                          onChange={event =>
                            setForm({ ...form, status: event.target.value })
                          }
                        >
                          <option>Due</option>
                          <option>Paid</option>
                        </select>
                      </label>
                      {form.status === 'Paid' && <><div className="form-grid"><label>Paid with<select value={form.method} onChange={event => setForm({ ...form, method: event.target.value })}><option value="">Select method</option><option>Cash</option><option>Check</option><option>Other</option></select></label><label>Date received<input type="date" value={form.paidAt || today()} onChange={event => setForm({ ...form, paidAt: event.target.value })} /></label></div>{form.method === 'Check' && <label>Check number (optional)<input maxLength={40} value={form.checkNumber} onChange={event => setForm({ ...form, checkNumber: event.target.value })} placeholder="e.g. 1042" /></label>}</>}
                      <p className="form-hint">
                        Manual record only. No charge is made here.
                      </p>
                    </>
                  )}
                  {modal === 'membership' && <><label>Membership name<input maxLength={80} value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} placeholder="e.g. Strong Start" required /></label><div className="form-grid"><label>Price (USD)<input type="number" step="0.01" min="0.01" max="100000" value={form.amount} onChange={event => setForm({ ...form, amount: event.target.value })} required /></label><label>Frequency<select value={form.interval} onChange={event => setForm({ ...form, interval: event.target.value })}><option>Monthly</option><option>Weekly</option></select></label></div><div className="form-grid"><label>Next review date<input type="date" value={form.nextDue} onChange={event => setForm({ ...form, nextDue: event.target.value })} required /></label><label>Status<select value={form.status} onChange={event => setForm({ ...form, status: event.target.value })}><option>Active</option><option>Paused</option></select></label></div><label>Stripe Payment Link (recurring subscription)<input type="url" maxLength={500} value={form.paymentLink} onChange={event => setForm({ ...form, paymentLink: event.target.value })} placeholder="https://buy.stripe.com/..." /></label><p className="form-hint">{language === 'es' ? 'Pega un Payment Link recurrente de tu propia cuenta de Stripe. Selecciona la misma frecuencia (semanal o mensual). Stripe procesa los pagos y las transferencias. Coach Desk no verifica la titularidad del enlace, la frecuencia ni los pagos.' : 'Paste a recurring Payment Link from your own Stripe account. Select the matching frequency (weekly or monthly). Stripe processes payments and payouts. Coach Desk does not verify link ownership, billing frequency or payments.'}</p></>}
                  {modal === 'reminder' && <><label>Subject<input maxLength={100} value={form.subject} onChange={event => setForm({ ...form, subject: event.target.value })} placeholder="e.g. Session tomorrow" required /></label><label>Message<textarea maxLength={1000} value={form.message} onChange={event => setForm({ ...form, message: event.target.value })} placeholder="Write a personal note..." required /></label><label>Remind me on<input type="date" value={form.due} onChange={event => setForm({ ...form, due: event.target.value })} required /></label><label>Status<select value={form.status} onChange={event => setForm({ ...form, status: event.target.value })}><option>Pending</option><option>Done</option></select></label><p className="form-hint">Appears in your reminder list. You must open the email or text composer and send it yourself.</p></>}
                  {modal === 'checkin' && (
                    <>
                      <label>
                        Date
                        <input
                          type="date"
                          value={form.date}
                          onChange={event =>
                            setForm({ ...form, date: event.target.value })
                          }
                          required
                        />
                      </label>
                      <label>
                        How did it feel?
                        <select
                          value={form.energy}
                          onChange={event =>
                            setForm({ ...form, energy: event.target.value })
                          }
                        >
                          <option>Feeling good</option>
                          <option>Finding my rhythm</option>
                          <option>Need some support</option>
                          <option>Taking it easy</option>
                        </select>
                      </label>
                      <label>
                        Conversation note
                        <textarea
                          maxLength={240}
                          value={form.note}
                          onChange={event =>
                            setForm({ ...form, note: event.target.value })
                          }
                          placeholder="What should you remember for next time?"
                        />
                      </label>
                    </>
                  )}
                </>
              )}
              {formError && (
                <p className="form-error" role="alert">
                  {formError}
                </p>
              )}
              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setModal(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="primary-button"
                  disabled={saving}
                >
                  {saving ? 'Saving…' : 'Save changes'}{' '}
                  <ArrowRight size={17} />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;

