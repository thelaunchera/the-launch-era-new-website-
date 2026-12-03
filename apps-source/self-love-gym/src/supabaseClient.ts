import { createClient } from '@supabase/supabase-js';
const supabase = createClient('https://atrkarecooxkzmpkxrdu.supabase.co', 'sb_publishable_1gFrwfVfMlw1JkA1DRGb6g_eSLokc7H', {
  auth: {
    // Keep the default storage key so existing customers stay signed in after this update.
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
const AUTH_RETURN_URL = 'https://thelaunchera.com/apps/self-love-gym/';
const empty = () => ({ revision: 0, clients: [], sessions: [], payments: [], checkins: [], memberships: [], reminders: [] });
export const auth = {
  onPasswordRecovery(callback: () => void) {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') callback();
    });
    return () => subscription.unsubscribe();
  },
  async updatePassword(password: string) {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
  },
  async getUser() {
    const { data, error } = await supabase.auth.getUser();
    // Supabase reports a missing session as an AuthSessionMissingError for signed-out visitors.
    // That is the normal sign-in state, not a workspace failure. Keep real network/auth errors visible.
    if (error) {
      const authError = error as { name?: string; code?: string; message?: string };
      const noSession =
        authError.name === 'AuthSessionMissingError' ||
        authError.code === 'session_not_found' ||
        authError.message === 'Auth session missing!';
      if (noSession) return null;
      throw error;
    }
    if (!data.user) return null;
    const { data: approved, error: approvalError } = await supabase.rpc('coach_is_approved');
    if (approvalError) throw approvalError;
    if (!approved) throw new Error('No active Coach Desk subscription was found for your verified email. Please use the same email as your Stripe purchase, or subscribe at thelaunchera.com/self-love-gym. / No hay una suscripción activa para este correo. Usa el mismo correo de compra o suscríbete en thelaunchera.com/self-love-gym.');
    return { userId: data.user.id, name: data.user.user_metadata?.name || data.user.email || 'Coach', email: data.user.email };
  },
  async signInWithPassword(email: string, password: string) {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  },
  async signUp(email: string, password: string) {
    const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: AUTH_RETURN_URL } });
    if (error) throw error;
    return { session: data.session };
  },
  async resetPassword(email: string) {
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: AUTH_RETURN_URL });
    if (error) throw error;
  },
  async signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  }
};
export const api = {
  async get(_path: string) {
    const { data: user, error: userError } = await supabase.auth.getUser();
    if (userError || !user.user) throw new Error('Sign in required');
    const { data, error } = await supabase.from('coach_workspaces').select('workspace').eq('user_id', user.user.id).maybeSingle();
    if (error) throw error;
    return { data: data?.workspace ?? empty() };
  },
  async put(_path: string, next: Record<string, unknown>) {
    const { data: user, error: userError } = await supabase.auth.getUser();
    if (userError || !user.user) throw new Error('Sign in required');
    const revision = Number(next.revision);
    const workspace = { ...next, revision: revision + 1 };
    if (revision === 0) {
      const { error } = await supabase.from('coach_workspaces').insert({ user_id: user.user.id, workspace });
      if (error) throw new Error(error.code === '23505' ? '409 Conflict' : error.message);
    } else {
      const { data, error } = await supabase.from('coach_workspaces').update({ workspace, updated_at: new Date().toISOString() }).eq('user_id', user.user.id).filter('workspace->>revision', 'eq', String(revision)).select('user_id');
      if (error) throw error;
      if (!data?.length) throw new Error('409 Conflict');
    }
    return { data: workspace };
  }
};


export const coachStripe = {
  async request(action: string, payload: Record<string, unknown> = {}) {
    const { data, error } = await supabase.functions.invoke('coach-owned-stripe', { body: { action, ...payload } });
    if (error) throw error;
    if (!data?.ok) throw new Error(data?.error || 'Stripe billing request failed.');
    return data as Record<string, any>;
  },
};

export type VisitStatus = {
  sessionId: string;
  clientId: string;
  date: string;
  startTime: string;
  status: 'Pending' | 'Confirmed' | 'CannotAttend';
  attendanceStatus: 'Scheduled' | 'Attended' | 'NoShow';
  sentAt: string | null;
  respondedAt: string | null;
};

export type PublicVisit = {
  firstName: string;
  type: string;
  date: string;
  startTime: string;
  minutes: number;
  status: 'Pending' | 'Confirmed' | 'CannotAttend';
};

export const visitConfirmation = {
  async issue(sessionId: string): Promise<string> {
    const { data, error } = await supabase.rpc('issue_coach_visit_link', { p_session_id: sessionId });
    if (error) throw error;
    if (typeof data !== 'string' || !data.startsWith('https://thelaunchera.com/apps/self-love-gym/?visit=')) {
      throw new Error('Could not issue this invitation.');
    }
    return data;
  },
  async list(): Promise<VisitStatus[]> {
    const { data, error } = await supabase.rpc('list_coach_visit_statuses');
    if (error) throw error;
    return Array.isArray(data) ? data as VisitStatus[] : [];
  },
  async get(token: string): Promise<PublicVisit> {
    const { data, error } = await supabase.rpc('get_coach_visit', { p_token: token });
    if (error) throw error;
    if (!data) throw new Error('This link is invalid, expired, or the session was rescheduled.');
    return data as PublicVisit;
  },
  async respond(token: string, response: 'Confirmed' | 'CannotAttend'): Promise<void> {
    const { data, error } = await supabase.rpc('respond_coach_visit', { p_token: token, p_response: response });
    if (error || data !== response) throw error || new Error('Could not confirm attendance.');
  },
  async mark(sessionId: string, status: 'Scheduled' | 'Attended' | 'NoShow'): Promise<void> {
    const { error } = await supabase.rpc('mark_coach_visit_attendance', { p_session_id: sessionId, p_status: status });
    if (error) throw error;
  },
};

export const ownerAccess = {
  async isOwner() {
    const { data: user } = await supabase.auth.getUser();
    if (!user.user) return false;
    const { data, error } = await supabase.from('app_admins').select('user_id').eq('user_id', user.user.id).maybeSingle();
    if (error) throw error;
    return Boolean(data);
  },
  async listInvites() {
    const { data, error } = await supabase.from('coach_invites').select('email,created_at').order('created_at', { ascending: false });
    if (error) throw error;
    return data ?? [];
  },
  async invite(email: string) {
    const { data: user, error: userError } = await supabase.auth.getUser();
    if (userError || !user.user) throw new Error('Sign in required');
    const { error } = await supabase.from('coach_invites').insert({ email: email.trim().toLowerCase(), invited_by: user.user.id });
    if (error) throw error;
  },
  async revoke(email: string) {
    const { error } = await supabase.from('coach_invites').delete().eq('email', email);
    if (error) throw error;
  }
};

export type CoachInquiry = {
  id: string;
  email: string;
  full_name: string;
  status: string;
  locale: 'en' | 'es';
  created_at: string;
  assigned_coach_id: string | null;
};
export type CoachAssignmentOption = { coach_id: string; email: string; provider: 'google' | 'microsoft' };

export type CoachEmailQueueItem = {
  id: string;
  event_type: 'inquiry' | 'new_client' | 'session_reminder' | 'checkin_reminder';
  recipient: string;
  subject: string;
  body: string;
  locale: 'en' | 'es';
  status: 'pending' | 'needs_review' | 'failed' | 'sending';
  scheduled_at: string;
  created_at: string;
  approved_at: string | null;
  approved_by: string | null;
  attempt_count: number;
  last_error: string | null;
  locked_at: string | null;
};

async function coachEmailRequest(payload: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke('slg-coach-email', { body: payload });
  if (error) throw error;
  if (!data?.ok) throw new Error(data?.error || 'Coach email action failed.');
  return data;
}

export const coachEmailQueue = {
  async list(): Promise<CoachEmailQueueItem[]> {
    const data = await coachEmailRequest({ action: 'queue-list' });
    return Array.isArray(data.items) ? data.items as CoachEmailQueueItem[] : [];
  },
  async update(item: Pick<CoachEmailQueueItem, 'id' | 'recipient' | 'subject' | 'body' | 'locale'>) {
    await coachEmailRequest({ action: 'queue-update', ...item, message: item.body });
  },
  async approve(id: string) {
    await coachEmailRequest({ action: 'queue-approve', id });
  },
  async cancel(id: string) {
    await coachEmailRequest({ action: 'queue-cancel', id });
  },
  async inquiries(): Promise<{ isAdmin: boolean; inquiries: CoachInquiry[]; coaches: CoachAssignmentOption[] }> {
    const data = await coachEmailRequest({ action: 'inquiry-list' });
    return { isAdmin: Boolean(data.isAdmin), inquiries: Array.isArray(data.inquiries) ? data.inquiries as CoachInquiry[] : [], coaches: Array.isArray(data.coaches) ? data.coaches as CoachAssignmentOption[] : [] };
  },
  async assignInquiry(id: string, coachId: string) {
    await coachEmailRequest({ action: 'inquiry-assign', id, coachId });
  },
};

export const coachEmailMailbox = {
  async status() {
    const data = await coachEmailRequest({ action: 'status' });
    return { connected: Boolean(data.connected), email: data.email as string | undefined, provider: data.provider as string | undefined };
  },
  async connectUrl(provider: 'google' | 'microsoft'): Promise<string> {
    const data = await coachEmailRequest({ action: 'connect-url', provider });
    if (typeof data.url !== 'string' || !data.url.startsWith('https://')) throw new Error('The mailbox connection link is unavailable.');
    return data.url;
  },
  async completeConnect(code: string, state: string) {
    await coachEmailRequest({ action: 'complete-connect', code, state });
  },
  async disconnect() {
    await coachEmailRequest({ action: 'disconnect' });
  },
  async inbox(): Promise<CoachEmailInboxItem[]> {
    const data = await coachEmailRequest({ action: 'inbox', limit: 25 });
    return Array.isArray(data.messages) ? data.messages as CoachEmailInboxItem[] : [];
  },
  async send(to: string, subject: string, body: string, replyToMessageId?: string, locale: 'en' | 'es' = 'en') {
    await coachEmailRequest({ action: 'send', to, subject, body, replyToMessageId, locale, eventKey: 'reply' });
  },
};

export type CoachEmailInboxItem = {
  id: string;
  subject?: string;
  snippet?: string;
  from?: { email?: string; name?: string }[];
  receivedAt?: string;
};
