// ============================================================
// lib/supabase.js — Cliente Supabase + Todas as queries do CRM
// ============================================================

import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm';

// Configurar no .env ou no painel Netlify
const SUPABASE_URL = window.ENV_SUPABASE_URL || 'https://SEU_PROJETO.supabase.co';
const SUPABASE_ANON_KEY = window.ENV_SUPABASE_ANON_KEY || 'sua_anon_key_aqui';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ─────────────────────────────────────────────
// LEADS
// ─────────────────────────────────────────────

export const leadsAPI = {

  async getAll(filters = {}) {
    let query = supabase
      .from('leads_dashboard')
      .select('*')
      .order('created_at', { ascending: false });

    if (filters.status) query = query.eq('status', filters.status);
    if (filters.temperature) query = query.eq('temperature', filters.temperature);
    if (filters.doctorId) query = query.eq('preferred_doctor_id', filters.doctorId);
    if (filters.search) query = query.ilike('full_name', `%${filters.search}%`);
    if (filters.minDaysInactive) query = query.gte('days_inactive', filters.minDaysInactive);
    if (filters.maxDaysInactive) query = query.lte('days_inactive', filters.maxDaysInactive);

    const { data, error } = await query;
    if (error) throw error;
    return data;
  },

  async getById(id) {
    const { data, error } = await supabase
      .from('leads_dashboard')
      .select('*')
      .eq('id', id)
      .single();
    if (error) throw error;
    return data;
  },

  async create(leadData) {
    const { data, error } = await supabase
      .from('leads')
      .insert([leadData])
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async update(id, updates) {
    const { data, error } = await supabase
      .from('leads')
      .update(updates)
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async updateStatus(id, status) {
    return leadsAPI.update(id, { status });
  },

  async updateScore(id) {
    const { data, error } = await supabase
      .rpc('calculate_lead_score', { lead_uuid: id });
    if (error) throw error;
    return leadsAPI.update(id, { score: data });
  },

  // Leads ociosos por faixa
  async getIdle(minDays = 30, maxDays = null) {
    let query = supabase
      .from('leads_dashboard')
      .select('*')
      .gte('days_inactive', minDays)
      .not('status', 'in', '("perdido","em_tratamento")')
      .order('days_inactive', { ascending: false });

    if (maxDays) query = query.lte('days_inactive', maxDays);
    const { data, error } = await query;
    if (error) throw error;
    return data;
  },

  // Busca por nome ou telefone (fuzzy)
  async search(term) {
    const { data, error } = await supabase
      .from('leads')
      .select('*, doctors!preferred_doctor_id(name, specialty, color_hex)')
      .or(`full_name.ilike.%${term}%,phone.ilike.%${term}%,email.ilike.%${term}%`)
      .limit(20);
    if (error) throw error;
    return data;
  },

  // Funnel de conversão
  async getFunnel() {
    const { data, error } = await supabase
      .from('conversion_funnel')
      .select('*');
    if (error) throw error;
    return data;
  },
};

// ─────────────────────────────────────────────
// CONSULTAS
// ─────────────────────────────────────────────

export const consultationsAPI = {

  async getByLead(leadId) {
    const { data, error } = await supabase
      .from('consultations')
      .select('*, doctors(name, specialty, color_hex)')
      .eq('lead_id', leadId)
      .order('scheduled_at', { ascending: false });
    if (error) throw error;
    return data;
  },

  async getUpcoming(days = 7) {
    const future = new Date();
    future.setDate(future.getDate() + days);

    const { data, error } = await supabase
      .from('consultations')
      .select('*, leads(full_name, phone), doctors(name, color_hex)')
      .gte('scheduled_at', new Date().toISOString())
      .lte('scheduled_at', future.toISOString())
      .eq('status', 'agendada')
      .order('scheduled_at', { ascending: true });
    if (error) throw error;
    return data;
  },

  async create(consultationData) {
    const { data, error } = await supabase
      .from('consultations')
      .insert([consultationData])
      .select()
      .single();
    if (error) throw error;
    // Atualizar status do lead
    await leadsAPI.updateStatus(consultationData.lead_id, 'agendado');
    return data;
  },

  async markAttended(id, leadId) {
    const { data, error } = await supabase
      .from('consultations')
      .update({ status: 'realizada', attended: true, attended_at: new Date().toISOString() })
      .eq('id', id)
      .select().single();
    if (error) throw error;
    await leadsAPI.updateStatus(leadId, 'compareceu');
    return data;
  },

  async markNoShow(id, leadId) {
    const { data, error } = await supabase
      .from('consultations')
      .update({ status: 'no_show', attended: false })
      .eq('id', id)
      .select().single();
    if (error) throw error;

    // Criar alerta automático de no-show
    await alertsAPI.create({
      lead_id: leadId,
      type: 'no_show_followup',
      priority: 'alta',
      title: 'Follow-up de No-Show necessário',
      message: 'Paciente não compareceu. Reagendar com gentileza nas próximas 24h.',
      suggested_action: 'Enviar mensagem de reagendamento no mesmo dia.',
    });

    return data;
  },
};

// ─────────────────────────────────────────────
// INTERAÇÕES
// ─────────────────────────────────────────────

export const interactionsAPI = {

  async getByLead(leadId, limit = 20) {
    const { data, error } = await supabase
      .from('interactions')
      .select('*')
      .eq('lead_id', leadId)
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) throw error;
    return data;
  },

  async create(interaction) {
    // Isso também trigger a function update_lead_idleness no Supabase
    const { data, error } = await supabase
      .from('interactions')
      .insert([{
        ...interaction,
        created_at: new Date().toISOString(),
      }])
      .select().single();
    if (error) throw error;
    return data;
  },

  async logWhatsApp(leadId, content, templateUsed = null, performedBy = 'SDR') {
    return interactionsAPI.create({
      lead_id: leadId,
      type: 'whatsapp_enviado',
      channel: 'whatsapp',
      content,
      template_used: templateUsed,
      performed_by: performedBy,
    });
  },

  async logCall(leadId, { answered, duration, outcome, notes }, performedBy = 'SDR') {
    return interactionsAPI.create({
      lead_id: leadId,
      type: answered ? 'ligacao_realizada' : 'ligacao_nao_atendida',
      channel: 'telefone',
      content: notes,
      outcome,
      duration_seconds: duration,
      performed_by: performedBy,
    });
  },
};

// ─────────────────────────────────────────────
// ALERTAS
// ─────────────────────────────────────────────

export const alertsAPI = {

  async getActive() {
    const { data, error } = await supabase
      .from('active_alerts_view')
      .select('*')
      .limit(50);
    if (error) throw error;
    return data;
  },

  async getByLead(leadId) {
    const { data, error } = await supabase
      .from('alerts')
      .select('*')
      .eq('lead_id', leadId)
      .eq('is_active', true)
      .order('triggered_at', { ascending: false });
    if (error) throw error;
    return data;
  },

  async create(alertData) {
    const { data, error } = await supabase
      .from('alerts')
      .insert([alertData])
      .select().single();
    if (error) throw error;
    return data;
  },

  async markViewed(id) {
    return supabase.from('alerts').update({ viewed_at: new Date().toISOString() }).eq('id', id);
  },

  async markActioned(id) {
    return supabase.from('alerts').update({
      actioned_at: new Date().toISOString(),
      is_active: false,
    }).eq('id', id);
  },

  async dismiss(id) {
    return supabase.from('alerts').update({
      dismissed_at: new Date().toISOString(),
      is_active: false,
    }).eq('id', id);
  },

  // Disparar análise de ociosidade (chamar periodicamente)
  async triggerIdlenessCheck() {
    const { error } = await supabase.rpc('generate_idleness_alerts');
    if (error) throw error;
  },
};

// ─────────────────────────────────────────────
// MÉDICOS
// ─────────────────────────────────────────────

export const doctorsAPI = {

  async getAll() {
    const { data, error } = await supabase
      .from('doctor_performance')
      .select('*')
      .order('name');
    if (error) throw error;
    return data;
  },

  async getPerformance() {
    const { data, error } = await supabase
      .from('doctor_performance')
      .select('*');
    if (error) throw error;
    return data;
  },
};

// ─────────────────────────────────────────────
// TEMPLATES
// ─────────────────────────────────────────────

export const templatesAPI = {

  async getAll(category = null) {
    let query = supabase
      .from('message_templates')
      .select('*')
      .eq('active', true)
      .order('success_rate', { ascending: false });
    if (category) query = query.eq('category', category);
    const { data, error } = await query;
    if (error) throw error;
    return data;
  },

  async getByTrigger(triggerCondition) {
    const { data, error } = await supabase
      .from('message_templates')
      .select('*')
      .eq('trigger_condition', triggerCondition)
      .eq('active', true)
      .order('success_rate', { ascending: false })
      .limit(5);
    if (error) throw error;
    return data;
  },

  // Personalizar template com variáveis do lead
  personalize(template, lead, sdrName = 'Ana') {
    return template.content
      .replace(/{{nome}}/g, lead.full_name?.split(' ')[0] || 'paciente')
      .replace(/{{nome_completo}}/g, lead.full_name || '')
      .replace(/{{medico_preferido}}/g, lead.preferred_doctor_name || 'nossos médicos')
      .replace(/{{medico}}/g, lead.preferred_doctor_name || 'o médico')
      .replace(/{{especialidade_interesse}}/g, lead.doctor_specialty || 'nossa especialidade')
      .replace(/{{assunto_anterior}}/g, lead.chief_complaint || 'sua saúde')
      .replace(/{{sdr_nome}}/g, sdrName)
      .replace(/{{proxima_semana}}/g, 'próxima semana');
  },

  async incrementUsage(id) {
    const { error } = await supabase.rpc('increment', { table: 'message_templates', column: 'times_used', id });
    if (error) console.warn('Could not increment template usage:', error);
  },
};

// ─────────────────────────────────────────────
// AI INSIGHTS (chamadas Claude API via Edge Function)
// ─────────────────────────────────────────────

export const aiAPI = {

  // Gera análise do lead e próxima ação recomendada
  async analyzeLead(leadId) {
    const { data, error } = await supabase.functions.invoke('analyze-lead', {
      body: { lead_id: leadId },
    });
    if (error) throw error;
    return data;
  },

  // Gera mensagem personalizada para o lead
  async generateMessage(leadId, context) {
    const { data, error } = await supabase.functions.invoke('generate-message', {
      body: { lead_id: leadId, context },
    });
    if (error) throw error;
    return data;
  },

  // Score de probabilidade de conversão
  async predictConversion(leadId) {
    const { data, error } = await supabase.functions.invoke('predict-conversion', {
      body: { lead_id: leadId },
    });
    if (error) throw error;
    return data;
  },
};

// ─────────────────────────────────────────────
// MÉTRICAS / KPIs
// ─────────────────────────────────────────────

export const metricsAPI = {

  async getDashboard() {
    const [leads, alerts, funnel] = await Promise.all([
      supabase.from('leads').select('status, temperature, days_inactive').then(r => r.data),
      supabase.from('alerts').select('priority').eq('is_active', true).then(r => r.data),
      leadsAPI.getFunnel(),
    ]);

    return {
      total: leads?.length || 0,
      idle_30: leads?.filter(l => l.days_inactive >= 30 && l.days_inactive < 60).length || 0,
      idle_60: leads?.filter(l => l.days_inactive >= 60 && l.days_inactive < 90).length || 0,
      idle_90: leads?.filter(l => l.days_inactive >= 90).length || 0,
      hot: leads?.filter(l => l.temperature === 'quente').length || 0,
      active_alerts: alerts?.length || 0,
      urgent_alerts: alerts?.filter(a => a.priority === 'urgente').length || 0,
      funnel,
    };
  },

  async saveDailyMetrics() {
    // Calcular métricas do dia e salvar
    const metrics = await metricsAPI.getDashboard();
    const { error } = await supabase
      .from('daily_metrics')
      .upsert({
        date: new Date().toISOString().split('T')[0],
        leads_idle_30: metrics.idle_30,
        leads_idle_60: metrics.idle_60,
        leads_idle_90: metrics.idle_90,
      });
    if (error) console.warn('Could not save metrics:', error);
  },
};

// ─────────────────────────────────────────────
// REAL-TIME SUBSCRIPTIONS
// ─────────────────────────────────────────────

export function subscribeToAlerts(callback) {
  return supabase
    .channel('alerts-realtime')
    .on('postgres_changes', {
      event: 'INSERT',
      schema: 'public',
      table: 'alerts',
    }, (payload) => callback(payload.new))
    .subscribe();
}

export function subscribeToLeads(callback) {
  return supabase
    .channel('leads-realtime')
    .on('postgres_changes', {
      event: '*',
      schema: 'public',
      table: 'leads',
    }, (payload) => callback(payload))
    .subscribe();
}
