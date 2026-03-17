# 🏥 ClinicaLeads CRM — Guia de Instalação Completo

> Sistema CRM inteligente para clínica de Reposição Hormonal & Bem-Estar  
> Stack: HTML/CSS/JS + Supabase (banco de dados) + Netlify (hospedagem) + Claude AI (IA)

---

## 📦 Estrutura de Arquivos

```
clinicaleads/
├── index.html                          ← Frontend completo (abrir no browser)
├── netlify.toml                        ← Configuração do deploy Netlify
├── package.json                        ← Dependências Node.js
├── .env.example                        ← Modelo de variáveis de ambiente
├── .gitignore                          ← Arquivos a ignorar no Git
├── supabase_schema.sql                 ← Schema completo do banco de dados
├── src/
│   └── lib/
│       └── supabase.js                 ← Camada de API (Supabase)
└── netlify/
    └── functions/
        ├── analyze-lead.js             ← IA: análise de lead individual
        ├── quebra-objecao.js           ← IA: quebra de objeções
        └── daily-idleness-check.js     ← Cron: alertas diários automáticos
```

---

## 🗂️ ETAPA 1 — Configurar o Supabase (Banco de Dados)

### 1.1 Acessar o SQL Editor

1. Acesse [https://supabase.com](https://supabase.com) e faça login
2. Abra seu projeto: **norfwniyefnmmypxwoam**
3. No menu lateral esquerdo, clique em **"SQL Editor"**
4. Clique em **"New Query"**

### 1.2 Executar o Schema

1. Abra o arquivo `supabase_schema.sql` em um editor de texto
2. Copie **todo o conteúdo** (Ctrl+A → Ctrl+C)
3. Cole no SQL Editor do Supabase
4. Clique em **"Run"** (ícone ▶ ou Ctrl+Enter)
5. Aguarde a mensagem **"Success"**

> ✅ Isso cria todas as tabelas, funções, triggers, views e já insere os 14 médicos automaticamente.

### 1.3 Pegar a Service Role Key

1. No menu lateral, clique em **"Project Settings"** (ícone ⚙️)
2. Clique em **"API"**
3. Copie a **"service_role"** key (a segunda chave, mais longa)
4. Guarde — você vai precisar no Netlify

---

## 🤖 ETAPA 2 — Obter Chave da API Anthropic (Claude AI)

1. Acesse [https://console.anthropic.com](https://console.anthropic.com)
2. Crie uma conta ou faça login
3. Vá em **"Settings"** → **"API Keys"**
4. Clique em **"Create Key"**
5. Dê um nome (ex: "ClinicaLeads")
6. **Copie a chave** — ela começa com `sk-ant-...`
7. Guarde em local seguro — ela só aparece uma vez

> 💡 Você precisará de créditos. Comece com $5 — é suficiente para milhares de análises.

---

## 🐙 ETAPA 3 — Subir o Código no GitHub

> O Netlify precisa de um repositório Git para fazer o deploy.

### 3.1 Criar repositório

1. Acesse [https://github.com](https://github.com) e faça login
2. Clique em **"New repository"** (botão verde "+")
3. Nome: `clinicaleads-crm`
4. Selecione **"Private"** (recomendado — contém configurações da clínica)
5. Clique em **"Create repository"**

### 3.2 Enviar os arquivos

**Opção A — Pelo site do GitHub (mais fácil):**
1. Na página do repositório, clique em **"uploading an existing file"**
2. Arraste TODOS os arquivos e pastas para o campo
3. Clique em **"Commit changes"**

**Opção B — Pelo terminal (se tiver Git instalado):**
```bash
# Dentro da pasta clinicaleads/
git init
git add .
git commit -m "Initial commit — ClinicaLeads CRM"
git branch -M main
git remote add origin https://github.com/SEU_USUARIO/clinicaleads-crm.git
git push -u origin main
```

---

## 🚀 ETAPA 4 — Deploy no Netlify

### 4.1 Criar conta e conectar GitHub

1. Acesse [https://netlify.com](https://netlify.com) e crie uma conta (pode usar o GitHub)
2. No dashboard, clique em **"Add new site"** → **"Import an existing project"**
3. Clique em **"GitHub"**
4. Autorize o Netlify a acessar o GitHub
5. Selecione o repositório **"clinicaleads-crm"**

### 4.2 Configurar o build

Na tela de configuração:
- **Branch to deploy:** `main`
- **Build command:** `echo 'Static build ready'` (já está no netlify.toml)
- **Publish directory:** `.` (ponto — já está no netlify.toml)
- Clique em **"Deploy site"**

> ⏳ O primeiro deploy leva ~1 minuto. O site vai abrir mas sem IA ainda — precisamos das variáveis de ambiente.

### 4.3 Configurar variáveis de ambiente ⚠️ CRÍTICO

1. No painel do Netlify, vá em **"Site configuration"** → **"Environment variables"**
2. Clique em **"Add a variable"** e adicione as seguintes **uma por uma**:

| Chave | Valor |
|-------|-------|
| `SUPABASE_URL` | `https://norfwniyefnmmypxwoam.supabase.co` |
| `SUPABASE_ANON_KEY` | `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5vcmZ3bml5ZWZubW15cHh3b2FtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM3NzE4NDYsImV4cCI6MjA4OTM0Nzg0Nn0.V26zaHMLR9353rchdS7N_vGKzdKMpwTk_hQfnXqZzMw` |
| `SUPABASE_SERVICE_ROLE_KEY` | *(a service_role key copiada na Etapa 1.3)* |
| `ANTHROPIC_API_KEY` | *(a chave sk-ant-... copiada na Etapa 2)* |

3. Depois de adicionar todas, vá em **"Deploys"** e clique em **"Trigger deploy"** → **"Deploy site"**

---

## ✅ ETAPA 5 — Verificar se está funcionando

Após o novo deploy terminar:

1. Acesse a URL do seu site (ex: `https://clinicaleads-xxxx.netlify.app`)
2. O dashboard deve carregar com os dados dos médicos e leads de exemplo
3. Vá em **"Quebrar Objeções"** no menu lateral
4. Digite uma resposta de cliente e clique em "Gerar Estratégia"
5. Se aparecer o resultado com as estratégias = **tudo funcionando** ✅

---

## 🌐 ETAPA 6 — Domínio personalizado (opcional)

Se quiser usar um domínio próprio como `crm.suaclinica.com.br`:

1. No Netlify → **"Domain management"** → **"Add custom domain"**
2. Digite seu domínio
3. Netlify vai te dar registros DNS para configurar no seu provedor de domínio
4. Após configurar, o HTTPS é gerado automaticamente (grátis)

---

## 🔄 Como atualizar o sistema no futuro

Sempre que fizer alterações nos arquivos:

```bash
git add .
git commit -m "Descrição da alteração"
git push
```

O Netlify detecta o push e faz o novo deploy automaticamente em ~1 minuto.

---

## ❓ Problemas Comuns

### "Erro ao gerar estratégia" na página de Objeções
- Verifique se a variável `ANTHROPIC_API_KEY` está correta no Netlify
- Verifique se sua conta Anthropic tem créditos disponíveis
- Refaça o deploy após adicionar as variáveis

### A página carrega mas IA não funciona
- As Netlify Functions precisam de deploy após adicionar variáveis de ambiente
- Vá em Deploys → "Trigger deploy"

### Erro ao rodar o SQL no Supabase
- Se der erro de "already exists", o schema já foi parcialmente criado
- Adicione `DROP TABLE IF EXISTS ... CASCADE;` antes das tabelas ou use o botão "Reset database" com cuidado

### Para rodar localmente (desenvolvimento)
```bash
npm install
cp .env.example .env
# Edite o .env com suas chaves reais
npm run dev
# Acesse http://localhost:8888
```

---

## 📞 Suporte

Qualquer dúvida sobre a instalação, entre em contato com quem desenvolveu o sistema.

---

*ClinicaLeads CRM v1.0 — Desenvolvido com Claude AI*
