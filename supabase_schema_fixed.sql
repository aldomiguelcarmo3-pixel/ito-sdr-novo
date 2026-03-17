-- ============================================================
-- CLINICALEADS CRM — SUPABASE SCHEMA COMPLETO E CORRIGIDO
-- Reposição Hormonal & Bem-Estar
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- ============================================================
-- ENUM TYPES
-- ============================================================

CREATE TYPE lead_status AS ENUM (
  'novo', 'contatado', 'qualificado', 'agendado', 'compareceu',
  'nao_compareceu', 'em_tratamento', 'ocioso_30', 'ocioso_60',
  'ocioso_90', 'perdido', 'reativado'
);

CREATE TYPE contact_channel AS ENUM (
  'whatsapp', 'telefone', 'email', 'instagram', 'indicacao', 'site', 'outros'
);

CREATE TYPE consultation_type AS ENUM (
  'primeira_consulta', 'consulta_seguimento', 'retorno', 'avaliacao', 'procedimento'
);

CREATE TYPE interaction_type AS ENUM (
  'ligacao_realizada', 'ligacao_nao_atendida', 'whatsapp_enviado',
  'whatsapp_respondido', 'email_enviado', 'email_respondido',
  'agendamento', 'cancelamento', 'consulta_realizada', 'nota_interna'
);

CREATE TYPE alert_type AS ENUM (
  'ociosidade_30', 'ociosidade_60', 'ociosidade_90',
  'aniversario', 'retorno_sugerido', 'no_show_followup',
  'lead_quente', 'reengajamento', 'nova_indicacao'
);

CREATE TYPE alert_priority AS ENUM ('baixa', 'media', 'alta', 'urgente');

-- ============================================================
-- DOCTORS TABLE
-- ============================================================

CREATE TABLE doctors (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name            VARCHAR(150) NOT NULL,
  specialty       VARCHAR(200),
  crm             VARCHAR(30),
  phone           VARCHAR(20),
  email           VARCHAR(100),
  avatar_initials VARCHAR(3),
  color_hex       VARCHAR(7) DEFAULT '#6366f1',
  active          BOOLEAN DEFAULT true,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO doctors (name, specialty, crm, avatar_initials, color_hex) VALUES
  ('Dr. Thiago Omena',       'Medicina Esportiva - Reposicao Hormonal - Emagrecimento - Longevidade',  NULL, 'TO', '#6366f1'),
  ('Dra. Manuela Rocha',     'Reposicao Hormonal - Obesidade - Emagrecimento - Lipedema - Longevidade',NULL, 'MR', '#ec4899'),
  ('Dra. Tassiana Ribeiro',  'Reposicao Hormonal - Longevidade',                                       NULL, 'TR', '#8b5cf6'),
  ('Dra. Paula Zanforlin',   'Psiquiatria - Reposicao Hormonal',                                       NULL, 'PZ', '#14b8a6'),
  ('Dra. Camilla dos Anjos', 'Ginecologia e Obstetricia - Reposicao Hormonal - Longevidade',           NULL, 'CA', '#f43f5e'),
  ('Dra. Rosangela Coelho',  'Ginecologia e Obstetricia - Reposicao Hormonal - Longevidade',           NULL, 'RC', '#f97316'),
  ('Dr. Leandro Barreto',    'Neurocirurgia - Neurologia - Reposicao Hormonal - Longevidade',          NULL, 'LB', '#ef4444'),
  ('Dra. Melissa Parente',   'Reposicao Hormonal - Longevidade',                                       NULL, 'MP', '#a855f7'),
  ('Dra. Raphaella Pontes',  'Reposicao Hormonal - Longevidade',                                       NULL, 'RP', '#0ea5e9'),
  ('Dr. Clenio',             'Cardiologia - Reposicao Hormonal - Longevidade',                         NULL, 'DC', '#06b6d4'),
  ('Dr. Caio',               'Reposicao Hormonal - Longevidade',                                       NULL, 'DC', '#f59e0b'),
  ('Dra. Giovanna',          'Reposicao Hormonal - Longevidade',                                       NULL, 'DG', '#84cc16'),
  ('Nutri Barbara',          'Nutricao Funcional - Nutricionista Renomada',                            NULL, 'NB', '#22c55e'),
  ('Dr. Anderson',           'Reposicao Hormonal - Longevidade - Procedimentos Capilares',             NULL, 'DA', '#3b82f6');

-- ============================================================
-- LEADS TABLE
-- ============================================================

CREATE TABLE leads (
  id                     UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  full_name              VARCHAR(200) NOT NULL,
  phone                  VARCHAR(20)  NOT NULL,
  phone_whatsapp         VARCHAR(20),
  email                  VARCHAR(150),
  birth_date             DATE,
  cpf                    VARCHAR(14),
  source_channel         contact_channel DEFAULT 'outros',
  source_detail          VARCHAR(200),
  status                 lead_status DEFAULT 'novo',
  temperature            VARCHAR(10) DEFAULT 'frio',
  score                  INTEGER DEFAULT 0 CHECK (score >= 0 AND score <= 100),
  interest_specialty     VARCHAR(100),
  preferred_doctor_id    UUID REFERENCES doctors(id),
  consultation_type      consultation_type DEFAULT 'primeira_consulta',
  chief_complaint        TEXT,
  health_insurance       VARCHAR(100),
  preferred_schedule     VARCHAR(100),
  last_contact_date      TIMESTAMPTZ,
  last_consultation_date TIMESTAMPTZ,
  next_contact_scheduled TIMESTAMPTZ,
  days_inactive          INTEGER DEFAULT 0,
  assigned_to            VARCHAR(100),
  tags                   TEXT[],
  objections             TEXT[],
  notes                  TEXT,
  is_vip                 BOOLEAN DEFAULT false,
  has_referral           BOOLEAN DEFAULT false,
  referral_name          VARCHAR(200),
  birthday_contacted     BOOLEAN DEFAULT false,
  created_at             TIMESTAMPTZ DEFAULT NOW(),
  updated_at             TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- CONSULTATIONS TABLE
-- ============================================================

CREATE TABLE consultations (
  id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  lead_id               UUID NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  doctor_id             UUID NOT NULL REFERENCES doctors(id),
  consultation_type     consultation_type NOT NULL,
  scheduled_at          TIMESTAMPTZ NOT NULL,
  duration_minutes      INTEGER DEFAULT 30,
  status                VARCHAR(30) DEFAULT 'agendada',
  confirmed             BOOLEAN DEFAULT false,
  confirmation_sent     BOOLEAN DEFAULT false,
  attended              BOOLEAN,
  attended_at           TIMESTAMPTZ,
  return_recommended    BOOLEAN DEFAULT false,
  return_in_days        INTEGER,
  return_date           DATE,
  value                 DECIMAL(10,2),
  payment_method        VARCHAR(50),
  health_insurance_used VARCHAR(100),
  sdr_notes             TEXT,
  created_at            TIMESTAMPTZ DEFAULT NOW(),
  updated_at            TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- INTERACTIONS TABLE
-- ============================================================

CREATE TABLE interactions (
  id                       UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  lead_id                  UUID NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  consultation_id          UUID REFERENCES consultations(id),
  type                     interaction_type NOT NULL,
  channel                  contact_channel,
  subject                  VARCHAR(300),
  content                  TEXT,
  template_used            VARCHAR(100),
  outcome                  VARCHAR(100),
  objection_raised         VARCHAR(300),
  objection_handled        BOOLEAN DEFAULT false,
  ai_sentiment             VARCHAR(20),
  ai_summary               TEXT,
  ai_suggested_next_action TEXT,
  performed_by             VARCHAR(100),
  duration_seconds         INTEGER,
  created_at               TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- ALERTS TABLE
-- ============================================================

CREATE TABLE alerts (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  lead_id           UUID NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  type              alert_type NOT NULL,
  priority          alert_priority DEFAULT 'media',
  title             VARCHAR(300) NOT NULL,
  message           TEXT NOT NULL,
  suggested_action  TEXT,
  suggested_message TEXT,
  triggered_at      TIMESTAMPTZ DEFAULT NOW(),
  scheduled_for     TIMESTAMPTZ,
  viewed_at         TIMESTAMPTZ,
  actioned_at       TIMESTAMPTZ,
  dismissed_at      TIMESTAMPTZ,
  is_active         BOOLEAN DEFAULT true,
  created_at        TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- MESSAGE TEMPLATES TABLE
-- ============================================================

CREATE TABLE message_templates (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name              VARCHAR(200) NOT NULL,
  category          VARCHAR(100),
  channel           contact_channel,
  subject           VARCHAR(300),
  content           TEXT NOT NULL,
  trigger_condition VARCHAR(200),
  best_time_to_send VARCHAR(100),
  times_used        INTEGER DEFAULT 0,
  success_rate      DECIMAL(5,2) DEFAULT 0,
  active            BOOLEAN DEFAULT true,
  created_at        TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO message_templates (name, category, channel, content, trigger_condition, best_time_to_send) VALUES
('Primeiro Contato Caloroso', 'primeiro_contato', 'whatsapp',
'Ola, {{nome}}! Aqui e {{sdr_nome}} da Clinica. Vi que voce entrou em contato conosco e gostaria de entender como podemos te ajudar com {{assunto_anterior}}. Somos especializados em reposicao hormonal, bem-estar e estetica. Voce tem 2 minutinhos para conversarmos?',
'novo_lead', 'Terca a Quinta, 9h-11h'),

('Reativacao Suave 30 dias', 'reativacao', 'whatsapp',
'Oi, {{nome}}! Tudo bem? Percebi que faz um tempo que nao conversamos. Lembrei de voce e queria saber como esta se sentindo. Voce tinha interesse em {{assunto_anterior}}. Esse cuidado com voce mesmo ainda esta nos seus planos?',
'ocioso_30', 'Segunda a Quarta, 10h-12h'),

('Reativacao Urgencia 60 dias', 'reativacao', 'whatsapp',
'Ola, {{nome}}! Sei que a rotina e corrida, mas seu bem-estar nao pode esperar! Faz 2 meses que nao conseguimos conversar. Temos horarios disponiveis essa semana com {{medico_preferido}}. Posso verificar o melhor horario pra voce?',
'ocioso_60', 'Segunda a Quinta, 10h-12h'),

('Reativacao Impacto 90 dias', 'reativacao', 'whatsapp',
'{{nome}}, ola! Aqui e {{sdr_nome}} da Clinica novamente. Ja faz 3 meses desde nosso ultimo contato e nao consigo deixar de pensar na sua saude hormonal. Seria o valor? A disponibilidade de horario? Me conta, quero genuinamente ajudar voce a se sentir bem de novo!',
'ocioso_90', 'Terca a Quinta, 10h-12h'),

('Follow-up No-Show', 'reengajamento', 'whatsapp',
'Oi, {{nome}}! Percebi que hoje nao conseguiu vir para sua consulta com {{medico}}. Sem problema! Acontece. Posso reagendar para voce? O tratamento que planejamos vai fazer muita diferenca na sua qualidade de vida!',
'no_show', 'Mesmo dia ate 19h'),

('Quebra Objecao - Preco', 'quebra_objecao', 'whatsapp',
'{{nome}}, entendo completamente. Investir na propria saude exige planejamento! O custo de NAO tratar seu desequilibrio hormonal (cansaco, ganho de peso, queda de cabelo, falta de libido) e muito maior que o tratamento. Temos opcoes: parcelamento sem juros e pacotes com desconto. Quanto voce conseguiria investir mensalmente em se sentir bem?',
'objecao_preco', NULL),

('Quebra Objecao - Sem Tempo', 'quebra_objecao', 'whatsapp',
'{{nome}}, sei que sua rotina e intensa! Por isso trabalhamos com horarios flexiveis. Horarios disponiveis: Manha cedo 7h30 e 8h, Final do dia 18h e 18h30, Sabados de manha. A aplicacao de soroterapia, por exemplo, leva apenas 40 min. Qual encaixa na sua semana?',
'objecao_tempo', NULL),

('Tirzepatida - Interesse', 'primeiro_contato', 'whatsapp',
'Ola, {{nome}}! Vi que voce tem interesse na Tirzepatida. E o tratamento mais eficaz de emagrecimento da atualidade! Nossa equipe tem protocolo medico completo e acompanhamento personalizado. Os resultados medios sao de 15-20% de reducao de peso em 6 meses. Posso te enviar mais detalhes?',
'tirzepatida', 'Terca a Quinta, 9h-11h'),

('Mensagem de Aniversario', 'relacionamento', 'whatsapp',
'Feliz Aniversario, {{nome}}! Em nome de toda a equipe da Clinica, desejamos um dia especial e muita saude! Como presente, preparamos uma condicao especial para voce comecar ou continuar seu cuidado este ano. Me chame quando quiser saber mais!',
'aniversario', 'No dia do aniversario, 9h');

-- ============================================================
-- PIPELINE STAGES TABLE
-- ============================================================

CREATE TABLE pipeline_stages (
  id             SERIAL PRIMARY KEY,
  name           VARCHAR(100) NOT NULL,
  description    TEXT,
  status_mapping lead_status NOT NULL,
  order_position INTEGER,
  color_hex      VARCHAR(7),
  icon           VARCHAR(50)
);

INSERT INTO pipeline_stages (name, description, status_mapping, order_position, color_hex, icon) VALUES
  ('Novos Leads',   'Leads recem capturados',               'novo',          1, '#6366f1', 'UserPlus'),
  ('Em Contato',    'Contato iniciado, aguardando resposta', 'contatado',     2, '#f59e0b', 'Phone'),
  ('Qualificados',  'Lead qualificado, interesse confirmado','qualificado',   3, '#8b5cf6', 'Star'),
  ('Agendados',     'Consulta agendada',                    'agendado',      4, '#14b8a6', 'Calendar'),
  ('Compareceu',    'Realizou a consulta',                  'compareceu',    5, '#22c55e', 'CheckCircle'),
  ('Em Tratamento', 'Paciente ativo em tratamento',         'em_tratamento', 6, '#06b6d4', 'Heart'),
  ('Ociosos',       'Sem resposta ha 30+ dias',             'ocioso_30',     7, '#f97316', 'Clock'),
  ('Reativados',    'Leads reativados com sucesso',         'reativado',     8, '#ec4899', 'Zap');

-- ============================================================
-- AI INSIGHTS TABLE
-- ============================================================

CREATE TABLE ai_insights (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  lead_id         UUID NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  insight_type    VARCHAR(100),
  insight_content TEXT NOT NULL,
  confidence      DECIMAL(5,2),
  data_points     JSONB,
  applied         BOOLEAN DEFAULT false,
  applied_at      TIMESTAMPTZ,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- DAILY METRICS TABLE
-- ============================================================

CREATE TABLE daily_metrics (
  id                     UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  date                   DATE NOT NULL DEFAULT CURRENT_DATE,
  new_leads              INTEGER DEFAULT 0,
  contacts_made          INTEGER DEFAULT 0,
  appointments_scheduled INTEGER DEFAULT 0,
  appointments_attended  INTEGER DEFAULT 0,
  leads_reactivated      INTEGER DEFAULT 0,
  contact_rate           DECIMAL(5,2),
  scheduling_rate        DECIMAL(5,2),
  show_rate              DECIMAL(5,2),
  leads_idle_30          INTEGER DEFAULT 0,
  leads_idle_60          INTEGER DEFAULT 0,
  leads_idle_90          INTEGER DEFAULT 0,
  created_at             TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(date)
);

-- ============================================================
-- FUNCTIONS & TRIGGERS
-- ============================================================

-- Recomputes days_inactive because NOW() is volatile and cannot be used
-- in a GENERATED ALWAYS AS expression.
CREATE OR REPLACE FUNCTION refresh_days_inactive()
RETURNS TRIGGER AS $$
BEGIN
  NEW.days_inactive := CASE
    WHEN NEW.last_contact_date IS NOT NULL
      THEN EXTRACT(DAY FROM (NOW() - NEW.last_contact_date))::INTEGER
    ELSE EXTRACT(DAY FROM (NOW() - NEW.created_at))::INTEGER
  END;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER leads_refresh_days_inactive
  BEFORE INSERT OR UPDATE ON leads
  FOR EACH ROW EXECUTE FUNCTION refresh_days_inactive();

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER leads_updated_at
  BEFORE UPDATE ON leads
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER consultations_updated_at
  BEFORE UPDATE ON consultations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE OR REPLACE FUNCTION update_lead_idleness()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE leads
  SET
    last_contact_date = NOW(),
    status = CASE
      WHEN status IN ('ocioso_30', 'ocioso_60', 'ocioso_90') THEN 'reativado'::lead_status
      ELSE status
    END
  WHERE id = NEW.lead_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER interaction_updates_lead
  AFTER INSERT ON interactions
  FOR EACH ROW EXECUTE FUNCTION update_lead_idleness();

CREATE OR REPLACE FUNCTION generate_idleness_alerts()
RETURNS void AS $$
BEGIN
  INSERT INTO alerts (lead_id, type, priority, title, message, suggested_action)
  SELECT l.id, 'ociosidade_30', 'media',
    'Lead ocioso 30 dias: ' || l.full_name,
    l.full_name || ' sem contato ha ' || l.days_inactive || ' dias.',
    'Enviar mensagem de reativacao suave.'
  FROM leads l
  WHERE l.days_inactive >= 30 AND l.days_inactive < 60
    AND l.status NOT IN ('perdido', 'em_tratamento')
    AND NOT EXISTS (
      SELECT 1 FROM alerts a WHERE a.lead_id = l.id AND a.type = 'ociosidade_30'
        AND a.created_at > NOW() - INTERVAL '7 days' AND a.is_active = true
    );

  INSERT INTO alerts (lead_id, type, priority, title, message, suggested_action)
  SELECT l.id, 'ociosidade_60', 'alta',
    'Lead critico 60 dias: ' || l.full_name,
    l.full_name || ' esta ha ' || l.days_inactive || ' dias sem responder.',
    'Usar abordagem de urgencia. Mencionar disponibilidade limitada.'
  FROM leads l
  WHERE l.days_inactive >= 60 AND l.days_inactive < 90
    AND l.status NOT IN ('perdido', 'em_tratamento')
    AND NOT EXISTS (
      SELECT 1 FROM alerts a WHERE a.lead_id = l.id AND a.type = 'ociosidade_60'
        AND a.created_at > NOW() - INTERVAL '7 days' AND a.is_active = true
    );

  INSERT INTO alerts (lead_id, type, priority, title, message, suggested_action)
  SELECT l.id, 'ociosidade_90', 'urgente',
    'URGENTE Lead 90+ dias: ' || l.full_name,
    l.full_name || ' ha ' || l.days_inactive || ' dias SEM RESPOSTA. Ultima chance.',
    'Ligacao direta obrigatoria. Se nao atender, enviar audio no WhatsApp.'
  FROM leads l
  WHERE l.days_inactive >= 90
    AND l.status NOT IN ('perdido', 'em_tratamento')
    AND NOT EXISTS (
      SELECT 1 FROM alerts a WHERE a.lead_id = l.id AND a.type = 'ociosidade_90'
        AND a.created_at > NOW() - INTERVAL '14 days' AND a.is_active = true
    );

  UPDATE leads SET status = 'ocioso_30'
  WHERE days_inactive >= 30 AND days_inactive < 60
    AND status NOT IN ('perdido', 'em_tratamento', 'ocioso_60', 'ocioso_90');

  UPDATE leads SET status = 'ocioso_60'
  WHERE days_inactive >= 60 AND days_inactive < 90
    AND status NOT IN ('perdido', 'em_tratamento', 'ocioso_90');

  UPDATE leads SET status = 'ocioso_90'
  WHERE days_inactive >= 90
    AND status NOT IN ('perdido', 'em_tratamento');
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION calculate_lead_score(lead_uuid UUID)
RETURNS INTEGER AS $$
DECLARE
  v_score             INTEGER := 0;
  v_lead              leads%ROWTYPE;
  v_interaction_count INTEGER;
BEGIN
  SELECT * INTO v_lead FROM leads WHERE id = lead_uuid;

  v_score := v_score + CASE v_lead.status
    WHEN 'novo'          THEN 10
    WHEN 'contatado'     THEN 20
    WHEN 'qualificado'   THEN 40
    WHEN 'agendado'      THEN 60
    WHEN 'compareceu'    THEN 70
    WHEN 'em_tratamento' THEN 90
    WHEN 'reativado'     THEN 50
    WHEN 'ocioso_30'     THEN 15
    WHEN 'ocioso_60'     THEN  8
    WHEN 'ocioso_90'     THEN  3
    ELSE 0
  END;

  v_score := v_score - LEAST(v_lead.days_inactive / 3, 40);

  v_score := v_score + CASE v_lead.source_channel
    WHEN 'indicacao' THEN 15
    WHEN 'whatsapp'  THEN 10
    WHEN 'instagram' THEN  8
    WHEN 'site'      THEN 12
    ELSE 5
  END;

  IF v_lead.preferred_doctor_id IS NOT NULL THEN
    v_score := v_score + 10;
  END IF;

  SELECT COUNT(*) INTO v_interaction_count FROM interactions WHERE lead_id = lead_uuid;
  v_score := v_score + LEAST(v_interaction_count * 2, 20);

  IF v_lead.is_vip THEN v_score := v_score + 15; END IF;

  RETURN GREATEST(0, LEAST(100, v_score));
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- VIEWS
-- ============================================================

CREATE VIEW leads_dashboard AS
SELECT
  l.*,
  d.name      AS preferred_doctor_name,
  d.specialty AS doctor_specialty,
  d.color_hex AS doctor_color,
  (SELECT COUNT(*) FROM consultations c WHERE c.lead_id = l.id) AS total_consultations,
  (SELECT COUNT(*) FROM interactions  i WHERE i.lead_id = l.id) AS total_interactions,
  (SELECT MAX(c.scheduled_at) FROM consultations c WHERE c.lead_id = l.id) AS last_consultation_at,
  (SELECT COUNT(*) FROM alerts a WHERE a.lead_id = l.id AND a.is_active = true AND a.actioned_at IS NULL) AS active_alerts,
  calculate_lead_score(l.id) AS calculated_score
FROM leads l
LEFT JOIN doctors d ON l.preferred_doctor_id = d.id;

CREATE VIEW conversion_funnel AS
SELECT status, COUNT(*) AS total, AVG(days_inactive) AS avg_days_inactive, AVG(score) AS avg_score
FROM leads
GROUP BY status
ORDER BY CASE status
  WHEN 'novo' THEN 1 WHEN 'contatado' THEN 2 WHEN 'qualificado' THEN 3
  WHEN 'agendado' THEN 4 WHEN 'compareceu' THEN 5 WHEN 'em_tratamento' THEN 6
  WHEN 'reativado' THEN 7 WHEN 'ocioso_30' THEN 8 WHEN 'ocioso_60' THEN 9
  WHEN 'ocioso_90' THEN 10 WHEN 'perdido' THEN 11 ELSE 12
END;

CREATE VIEW active_alerts_view AS
SELECT a.*, l.full_name, l.phone, l.status AS lead_status, l.days_inactive, l.temperature, d.name AS preferred_doctor_name
FROM alerts a
JOIN  leads   l ON a.lead_id = l.id
LEFT JOIN doctors d ON l.preferred_doctor_id = d.id
WHERE a.is_active = true AND a.actioned_at IS NULL AND a.dismissed_at IS NULL
ORDER BY CASE a.priority WHEN 'urgente' THEN 1 WHEN 'alta' THEN 2 WHEN 'media' THEN 3 WHEN 'baixa' THEN 4 END, a.triggered_at DESC;

CREATE VIEW doctor_performance AS
SELECT
  d.id, d.name, d.specialty, d.color_hex,
  COUNT(DISTINCT l.id)  AS total_leads,
  COUNT(DISTINCT CASE WHEN l.status = 'em_tratamento' THEN l.id END) AS active_patients,
  COUNT(DISTINCT c.id)  AS total_consultations,
  COUNT(DISTINCT CASE WHEN c.status = 'realizada' THEN c.id END) AS completed_consultations,
  COUNT(DISTINCT CASE WHEN c.status = 'no_show'   THEN c.id END) AS no_shows,
  ROUND(AVG(CASE WHEN c.status = 'realizada' THEN 1.0 ELSE 0.0 END) * 100, 1) AS show_rate
FROM doctors d
LEFT JOIN leads         l ON l.preferred_doctor_id = d.id
LEFT JOIN consultations c ON c.doctor_id = d.id
WHERE d.active = true
GROUP BY d.id, d.name, d.specialty, d.color_hex;

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

ALTER TABLE leads         ENABLE ROW LEVEL SECURITY;
ALTER TABLE consultations ENABLE ROW LEVEL SECURITY;
ALTER TABLE interactions  ENABLE ROW LEVEL SECURITY;
ALTER TABLE alerts        ENABLE ROW LEVEL SECURITY;

CREATE POLICY "leads_auth"         ON leads         FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "consultations_auth" ON consultations FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "interactions_auth"  ON interactions  FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "alerts_auth"        ON alerts        FOR ALL USING (auth.role() = 'authenticated');

-- ============================================================
-- INDEXES
-- ============================================================

CREATE INDEX idx_leads_status           ON leads(status);
CREATE INDEX idx_leads_days_inactive    ON leads(days_inactive);
CREATE INDEX idx_leads_last_contact     ON leads(last_contact_date);
CREATE INDEX idx_leads_temperature      ON leads(temperature);
CREATE INDEX idx_leads_preferred_doctor ON leads(preferred_doctor_id);
CREATE INDEX idx_alerts_lead_id         ON alerts(lead_id);
CREATE INDEX idx_alerts_priority        ON alerts(priority);
CREATE INDEX idx_alerts_active          ON alerts(is_active) WHERE is_active = true;
CREATE INDEX idx_interactions_lead_id   ON interactions(lead_id);
CREATE INDEX idx_consultations_lead_id  ON consultations(lead_id);
CREATE INDEX idx_consultations_doctor   ON consultations(doctor_id);
CREATE INDEX idx_leads_name_trgm        ON leads USING gin(full_name gin_trgm_ops);

