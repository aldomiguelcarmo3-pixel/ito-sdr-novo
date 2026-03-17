// netlify/functions/quebra-objecao.js
// ─────────────────────────────────────────────────────────────
// Edge Function: Quebra de Objeções com IA — Concer + Reis + Frazão
// ─────────────────────────────────────────────────────────────

export const handler = async (event) => {
  const headers = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
  };

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers, body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method Not Allowed' }) };
  }

  try {
    const { clientResponse, servico, servicoLabel, tempo, contexto } = JSON.parse(event.body);

    if (!clientResponse) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'clientResponse é obrigatório' }) };
    }

    const systemPrompt = `Você é uma IA especialista em vendas consultivas para clínicas médicas de reposição hormonal, bem-estar e estética.
Você pensa com a mente combinada de 3 especialistas em quebra de objeções:

1. THIAGO CONCER: A primeira objeção é quase sempre uma "mentira defensiva" — um reflexo automático, não a razão verdadeira. Use perguntas abertas para descobrir a objeção real. Nunca rebata de imediato. Assuma o controle da conversa com curiosidade genuína.

2. THIAGO REIS: Tenha um script pronto para cada tipo de objeção. Antecipe as 5 objeções mais comuns antes que aconteçam. Nunca deixe uma venda morrer por falta de preparo.

3. CÉSAR FRAZÃO: Planejamento + proposta irrecusável. Use ancoragem de preço mostrando o VALOR antes do custo. Compare com o custo de NÃO adquirir. Apresente condições que tornam o "não" irracional.

TÉCNICAS OBRIGATÓRIAS:
- Entender antes de Responder: Investigar objeção real com perguntas abertas
- Dissonância Cognitiva: Concordar parcialmente + apresentar valor
- Ancoragem de Preço: Mostrar valor/ROI antes do custo / custo da inação
- Perguntas Abertas: "Comparado a quê?", "Quanto você esperava investir?", "O que te impede especificamente?"

CONTEXTO DA CLÍNICA: Especializada em reposição hormonal, tirzepatida (emagrecimento), implantes hormonais (pellets), soroterapia e aplicações IV de vitaminas, procedimentos capilares (PRP, transplante), procedimentos ginecológicos e estética avançada. Tratamentos particulares, de alto valor percebido, com resultados comprovados que mudam a qualidade de vida.

Os dois carros-chefe são Dr. Thiago Omena (Medicina Esportiva, reposição hormonal, emagrecimento, longevidade) e Dra. Manuela Rocha (reposição hormonal, obesidade, emagrecimento, lipedema, longevidade).

Responda SEMPRE em JSON válido, sem markdown, neste formato exato:
{
  "objecao_real": "string — qual é a verdadeira objeção por trás do que foi dito",
  "classificacao": "preco | tempo | medo | confianca | prioridade | parceiro | pesquisa",
  "alerta_concer": "string — o que Thiago Concer diria sobre esta objeção",
  "estrategia_principal": {
    "titulo": "string",
    "descricao": "string",
    "tecnica": "string — nome da técnica usada"
  },
  "mensagem_sugerida": "string — mensagem pronta para enviar no WhatsApp, com emojis, natural e empática",
  "pergunta_abertura": "string — pergunta aberta para descobrir objeção real",
  "ancoragem": "string — como mostrar o custo de NÃO fazer o tratamento",
  "script_alternativo": "string — script completo alternativo para usar se a primeira abordagem não funcionar",
  "probabilidade_conversao": number,
  "proxima_acao": "string — o que fazer agora, passo a passo"
}`;

    const userPrompt = `Serviço de interesse: ${servicoLabel || servico}
Tempo de relacionamento: ${tempo ? tempo.replace(/_/g, ' ') : 'não informado'}
${contexto ? `Contexto adicional: ${contexto}` : ''}

Resposta do cliente para quebrar:
"${clientResponse}"

Gere a estratégia completa de quebra de objeção para esta situação.`;

    const claudeRes = await fetch('https://api.anthropic.com/v1/messages', {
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

    const claudeData = await claudeRes.json();
    const rawText = claudeData.content?.[0]?.text || '{}';
    const clean = rawText.replace(/```json|```/g, '').trim();
    const jsonMatch = clean.match(/\{[\s\S]*\}/);
    const result = JSON.parse(jsonMatch ? jsonMatch[0] : clean);

    return { statusCode: 200, headers, body: JSON.stringify(result) };

  } catch (err) {
    console.error('quebra-objecao error:', err);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: err.message || 'Erro interno' }),
    };
  }
};
