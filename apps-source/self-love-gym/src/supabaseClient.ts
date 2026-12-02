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
    // A temporary connection failure must not be interpreted as a signed-out account.
    if (error) throw error;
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

export type CoachStripeStatus = {
  ok?: boolean;
  connected: boolean;
  status: 'not_connected' | 'onboarding' | 'restricted' | 'active';
  accountId?: string;
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
  detailsSubmitted: boolean;
  requirementsDue?: string[];
  disabledReason?: string | null;
};
export type StripeOnlinePayment = {
  id: string;
  client_id?: string | null;
  membership_id?: string | null;
  amount: number;
  currency: string;
  status: string;
  payment_type: string;
  customer_email?: string | null;
  client_name?: string | null;
  description?: string;
  created_at: string;
};
export type StripeOnlineSubscription = {
  id: string;
  client_id?: string | null;
  membership_id?: string | null;
  status: string;
  current_period_end?: string | null;
  cancel_at_period_end: boolean;
  created_at: string;
  client_name?: string | null;
};

async function invokeCoachStripe(name: string, body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) throw new Error(error.message || 'Stripe request failed');
  if (!data?.ok) throw new Error(data?.error || 'Stripe request failed');
  return data;
}
export const coachStripe = {
  async status(): Promise<CoachStripeStatus> {
    return invokeCoachStripe('coach-stripe-connect', { action: 'status' });
  },
  async onboard(): Promise<{ url?: string; connected?: boolean }> {
    return invokeCoachStripe('coach-stripe-connect', { action: 'onboard' });
  },
  async syncMembershipPrice(input: { membershipId: string; name: string; amount: number; interval: 'Monthly' | 'Weekly' | 'One-time' }) {
    return invokeCoachStripe('coach-stripe-service', input);
  },
  async createCheckout(input: { membershipId: string; clientId: string }): Promise<{ url: string; sessionId: string }> {
    return invokeCoachStripe('coach-stripe-checkout', input);
  },
  async payments(): Promise<StripeOnlinePayment[]> {
    const [{ data: payments, error: paymentsError }, { data: workspaceRow, error: workspaceError }] = await Promise.all([
      supabase.from('coach_payments').select('*').order('created_at', { ascending: false }).limit(50),
      supabase.from('coach_workspaces').select('workspace').maybeSingle(),
    ]);
    if (paymentsError) throw paymentsError;
    if (workspaceError) throw workspaceError;
    const clients = Array.isArray(workspaceRow?.workspace?.clients) ? workspaceRow.workspace.clients : [];
    const names = new Map<string, string>(clients.map((client: { id: string; name: string }) => [client.id, client.name] as const));
    return (payments ?? []).map((payment: any) => ({ ...payment, client_name: names.get(payment.client_id) ?? null })) as StripeOnlinePayment[];
  },
  async subscriptions(): Promise<StripeOnlineSubscription[]> {
    const [{ data: subscriptions, error: subscriptionsError }, { data: workspaceRow, error: workspaceError }] = await Promise.all([
      supabase.from('coach_client_subscriptions').select('*').order('updated_at', { ascending: false }).limit(50),
      supabase.from('coach_workspaces').select('workspace').maybeSingle(),
    ]);
    if (subscriptionsError) throw subscriptionsError;
    if (workspaceError) throw workspaceError;
    const clients = Array.isArray(workspaceRow?.workspace?.clients) ? workspaceRow.workspace.clients : [];
    const names = new Map<string, string>(clients.map((client: { id: string; name: string }) => [client.id, client.name] as const));
    return (subscriptions ?? []).map((subscription: any) => ({ ...subscription, client_name: names.get(subscription.client_id) ?? null })) as StripeOnlineSubscription[];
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

export type CoachEmailStatus = { connected: boolean; email?: string; provider?: string | null; grant_status?: string };
export type CoachEmailPreferences = { inquiry_followups: boolean; new_client_followups: boolean; session_reminders: boolean; checkin_reminders: boolean };
export const coachEmail = {
  async invoke(action: string, payload: Record<string, unknown> = {}) {
    const { data, error } = await supabase.functions.invoke('slg-coach-email', { body: { action, ...payload } });
    if (error) throw new Error(error.message || 'Email integration request failed');
    if (!data?.ok) throw new Error(data?.error || 'Email integration request failed');
    return data;
  },
  async status(): Promise<CoachEmailStatus> { return this.invoke('status'); },
  async connectUrl(provider: 'google' | 'microsoft'): Promise<string> { const result = await this.invoke('connect-url', { provider }); return result.url; },
  async completeConnect(code: string, state: string) { return this.invoke('complete-connect', { code, state }); },
  async disconnect() { return this.invoke('disconnect'); },
  async send(to: string, subject: string, body: string, eventKey?: string, replyToMessageId?: string) {
    return this.invoke('send', { to, subject, body, eventKey, replyToMessageId });
  },
  async inbox(limit = 25) { return this.invoke('inbox', { limit }); },
  async preferences(update?: Partial<CoachEmailPreferences>): Promise<CoachEmailPreferences> {
    const result = await this.invoke('preferences', update ? { update } : {});
    return result.preferences;
  },
};
