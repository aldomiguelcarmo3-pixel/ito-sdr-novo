// netlify/functions/daily-idleness-check.js
// ─────────────────────────────────────────────────────────────
// Scheduled Function: Executa diariamente para:
//   1. Atualizar status de ociosidade dos leads
//   2. Gerar alertas inteligentes
//   3. Calcular scores
//   4. Salvar métricas do dia
//
// Configurar no netlify.toml:
// [functions."daily-idleness-check"]
//   schedule = "0 8 * * *"  # 8h todo dia
// ─────────────────────────────────────────────────────────────

import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

export const handler = async (event) => {
  console.log('🔄 Starting daily idleness check...', new Date().toISOString());

  try {
    // 1. Executar função SQL de geração de alertas
    const { error: alertsError } = await supabase.rpc('generate_idleness_alerts');
    if (alertsError) throw alertsError;
    console.log('✅ Idleness alerts generated');

    // 2. Buscar leads ociosos para análise IA individualizada
    const { data: criticalLeads } = await supabase
      .from('leads')
      .select('id, full_name, days_inactive, status')
      .gte('days_inactive', 60)
      .not('status', 'in', '("perdido","em_tratamento")')
      .order('days_inactive', { ascending: false })
      .limit(10); // Analisar os 10 mais críticos com IA

    console.log(`📊 Found ${criticalLeads?.length || 0} critical leads for AI analysis`);

    // 3. Para leads 90+ dias, gerar análise IA (em lotes de 3 para não sobrecarregar)
    const analysis90 = criticalLeads?.filter(l => l.days_inactive >= 90) || [];
    for (const lead of analysis90.slice(0, 3)) {
      try {
        await fetch(`${process.env.URL}/.netlify/functions/analyze-lead`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ lead_id: lead.id }),
        });
        console.log(`🤖 AI analyzed lead: ${lead.full_name}`);
      } catch (e) {
        console.warn(`Could not analyze ${lead.full_name}:`, e.message);
      }
    }

    // 4. Verificar aniversários dos próximos 7 dias
    const today = new Date();
    const next7 = new Date();
    next7.setDate(next7.getDate() + 7);

    const todayMMDD = `${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const next7MMDD = `${String(next7.getMonth() + 1).padStart(2, '0')}-${String(next7.getDate()).padStart(2, '0')}`;

    const { data: birthdays } = await supabase
      .from('leads')
      .select('id, full_name, birth_date')
      .not('birth_date', 'is', null)
      .not('status', 'eq', 'perdido');

    const upcomingBirthdays = birthdays?.filter(l => {
      if (!l.birth_date) return false;
      const bMMDD = l.birth_date.substring(5, 10); // MM-DD
      return bMMDD >= todayMMDD && bMMDD <= next7MMDD;
    }) || [];

    for (const lead of upcomingBirthdays) {
      await supabase.from('alerts').insert({
        lead_id: lead.id,
        type: 'aniversario',
        priority: 'media',
        title: `🎂 Aniversário: ${lead.full_name}`,
        message: `${lead.full_name} faz aniversário em breve. Ótima oportunidade de relacionamento e reativação.`,
        suggested_action: 'Enviar mensagem de aniversário personalizada. Alta taxa de abertura e resposta.',
        suggested_message: `Olá, ${lead.full_name.split(' ')[0]}! 🎂 Em nome de toda equipe da Clínica, desejamos um dia incrível e muita saúde para você!`,
      });
    }

    console.log(`🎂 ${upcomingBirthdays.length} birthday alerts created`);

    // 5. Salvar métricas do dia
    const { data: allLeads } = await supabase
      .from('leads')
      .select('status, days_inactive');

    const metrics = {
      date: today.toISOString().split('T')[0],
      new_leads: allLeads?.filter(l => l.status === 'novo').length || 0,
      leads_idle_30: allLeads?.filter(l => l.days_inactive >= 30 && l.days_inactive < 60).length || 0,
      leads_idle_60: allLeads?.filter(l => l.days_inactive >= 60 && l.days_inactive < 90).length || 0,
      leads_idle_90: allLeads?.filter(l => l.days_inactive >= 90).length || 0,
    };

    await supabase.from('daily_metrics').upsert(metrics);
    console.log('📈 Daily metrics saved:', metrics);

    return {
      statusCode: 200,
      body: JSON.stringify({
        success: true,
        processed: {
          critical_leads: criticalLeads?.length || 0,
          birthdays: upcomingBirthdays.length,
          metrics,
        },
      }),
    };

  } catch (err) {
    console.error('❌ Daily check failed:', err);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: err.message }),
    };
  }
};
