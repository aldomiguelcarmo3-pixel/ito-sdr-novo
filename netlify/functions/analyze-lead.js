// netlify/functions/analyze-lead.js
// ─────────────────────────────────────────────────────────────
// Edge Function: Analisa lead com IA e retorna insights SDR
// Chamada pelo frontend via supabase.functions.invoke ou fetch
// ─────────────────────────────────────────────────────────────

import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

export const handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }

  try {
    const { lead_id } = JSON.parse(event.body);

    // Buscar dados completos do lead
    const { data: lead } = await supabase
      .from('leads_dashboard')
      .select('*')
      .eq('id', lead_id)
      .single();

    if (!lead) return { statusCode: 404, body: 'Lead not found' };

    // Buscar últimas interações
    const { data: interactions } = await supabase
      .from('interactions')
      .select('type, content, outcome, created_at')
      .eq('lead_id', lead_id)
      .order('created_at', { ascending: false })
      .limit(5);

    // Buscar consultas anteriores
    const { data: consultations } = await supabase
      .from('consultations')
      .select('consultation_type, scheduled_at, status, return_recommended')
      .eq('lead_id', lead_id)
      .order('scheduled_at', { ascending: false })
      .limit(3);

    // Prompt estratégico baseado nos experts SDR + Quebra de Objeções
    const systemPrompt = `Você é um expert em SDR e quebra de objeções para clínicas médicas de reposição hormonal, bem-estar e estética.

ESPECIALISTAS SDR:
- Thiago Reis (Growth Machine): Cadência, scripts definitivos, nunca perder venda por despreparo
- Diego Cordovez (Meetime): Qualificação SPIN, pré-vendas estruturado, Inside Sales
- Ricardo Corrêa (Ramper): Prospecção ativa, sequências multi-canal, métricas de conversão
- André Siqueira (RD Station): Inbound + Outbound, lead scoring, nutrição de leads

ESPECIALISTAS QUEBRA DE OBJEÇÕES:
- Thiago Concer: A 1ª objeção é uma "mentira defensiva". Perguntas abertas para descobrir a objeção real.
- César Frazão: Ancoragem de preço — mostre o custo de NÃO fazer o tratamento.

SERVIÇOS DA CLÍNICA:
- Reposição Hormonal (feminina e masculina) — implantes de pellets, protocolos avançados
- Tirzepatida — emagrecimento com acompanhamento médico, resultados de 15-20% em 6 meses
- Implantes Hormonais (Pellets subcutâneos) — durabilidade de 3-6 meses
- Soroterapia e Aplicações IM de Vitaminas e Nutrientes — energia, imunidade, recuperação
- PRP e Transplante Capilar — recuperação e espessamento dos fios
- Procedimentos Ginecológicos — saúde íntima feminina
- Estética Avançada e Anti-Aging
- Nutrição Funcional e Emagrecimento assistido

Tratamentos PARTICULARES de alto valor percebido. ROI claro: qualidade de vida, energia, autoestima, performance.

Responda SEMPRE em JSON válido com os campos:
{
  "diagnostico": string,
  "hipotese_silencio": string ou null,
  "estrategia": string,
  "canal_recomendado": "whatsapp" | "telefone" | "email",
  "melhor_horario": string,
  "mensagem_sugerida": string,
  "score_conversao": number,
  "proxima_acao": string,
  "alerta": string ou null,
  "insights": string[]
}`;

    const userPrompt = `Analise este lead:

DADOS DO LEAD:
- Nome: ${lead.full_name}
- Status: ${lead.status}
- Temperatura: ${lead.temperature}
- Score atual: ${lead.calculated_score}
- Dias sem contato: ${lead.days_inactive}
- Canal de origem: ${lead.source_channel}
- Especialidade de interesse: ${lead.doctor_specialty}
- Tipo de consulta: ${lead.consultation_type}
- Queixa principal: ${lead.chief_complaint || 'Não informada'}
- Médico preferido: ${lead.preferred_doctor_name || 'Sem preferência'}
- Plano de saúde: ${lead.health_insurance || 'Não informado'}
- Horários preferidos: ${lead.preferred_schedule || 'Não informado'}
- É VIP: ${lead.is_vip}
- Veio por indicação: ${lead.has_referral}

HISTÓRICO DE INTERAÇÕES (mais recentes):
${interactions?.map(i => `- ${i.type} em ${new Date(i.created_at).toLocaleDateString('pt-BR')}: ${i.content || 'sem conteúdo'} [resultado: ${i.outcome || 'indefinido'}]`).join('\n') || 'Nenhuma interação registrada'}

CONSULTAS:
${consultations?.map(c => `- ${c.consultation_type} em ${new Date(c.scheduled_at).toLocaleDateString('pt-BR')}: ${c.status}`).join('\n') || 'Nenhuma consulta'}

Com base nesses dados, forneça sua análise estratégica completa em JSON.`;

    // Chamar Claude API
    const claudeResponse = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1500,
        system: systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
      }),
    });

    const claudeData = await claudeResponse.json();
    const rawText = claudeData.content[0]?.text || '{}';

    // Parse JSON da resposta
    let analysis;
    try {
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      analysis = JSON.parse(jsonMatch ? jsonMatch[0] : rawText);
    } catch {
      analysis = { diagnostico: rawText, score_conversao: 50 };
    }

    // Salvar insight no banco
    await supabase.from('ai_insights').insert({
      lead_id,
      insight_type: 'full_analysis',
      insight_content: analysis.diagnostico,
      confidence: analysis.score_conversao,
      data_points: {
        days_inactive: lead.days_inactive,
        status: lead.status,
        interactions_count: interactions?.length || 0,
      },
    });

    // Atualizar score do lead se mudou significativamente
    if (Math.abs((analysis.score_conversao || 50) - lead.calculated_score) > 10) {
      await supabase
        .from('leads')
        .update({ score: analysis.score_conversao })
        .eq('id', lead_id);
    }

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(analysis),
    };

  } catch (err) {
    console.error('analyze-lead error:', err);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: err.message }),
    };
  }
};
