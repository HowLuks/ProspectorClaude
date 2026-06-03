# 🚀 Tutorial: Como Usar o Prospector B2B com o Claude Code

Este tutorial descreve como configurar e utilizar esta ferramenta de prospecção B2B de forma nativa e integrada ao **Claude Code** (a CLI de IA da Anthropic). 

Ao usar este método via **MCP (Model Context Protocol)**, você utiliza o próprio modelo do Claude Code rodando na sua máquina como o cérebro que analisa os leads e redige as mensagens de abordagem. Isso significa que **você não precisa de uma chave de API paga do Claude (`ANTHROPIC_API_KEY`)** configurada neste projeto.

---

## 📋 Pré-requisitos

1. **Node.js** instalado (versão >= 18).
2. **Claude Code** instalado na sua máquina (caso não tenha, instale com `npm install -g @anthropic-ai/claude-code`).
3. Uma chave de API da **SerpAPI** (gratuita, 100 buscas/mês) para fazer pesquisas no Google/LinkedIn.

---

## 🛠️ Passo 1: Configuração do Ambiente

1. Na pasta do projeto, abra o arquivo `.env` e configure a sua chave de busca:
   ```env
   # .env
   SERP_API_KEY=sua_chave_da_serp_api_aqui
   
   # Configurações de WhatsApp
   WA_DELAY_ENVIO=8000
   ```
   *(Você pode ignorar as variáveis de SMTP, e-mail e ANTHROPIC_API_KEY, pois faremos os envios exclusivamente por WhatsApp usando a IA do próprio Claude Code).*

2. Garanta que todas as dependências locais estão instaladas rodando o comando no terminal:
   ```bash
   npm install
   ```

---

## 🔌 Passo 2: Registrar o Servidor MCP no Claude Code (macOS, Linux e Windows)

Esta ferramenta é totalmente compatível com **macOS**, **Linux** e **Windows**.

Para que o Claude Code tenha acesso às ferramentas do nosso robô (scraping, busca de sócios, Meta Ads e envio de WhatsApp), precisamos registrar este projeto como um servidor de ferramentas MCP.

Abra o terminal, **navegue até a pasta deste projeto** e execute o comando correspondente ao seu sistema operacional:

### 🍎 No macOS ou 🐧 No Linux:
```bash
claude mcp add prospector-mcp npx ts-node "$(pwd)/mcp-server.ts"
```
*(O comando `$(pwd)` insere automaticamente o caminho da sua pasta atual no terminal do Mac/Linux, mantendo a privacidade do seu usuário).*

### 🪟 No Windows (PowerShell):
```powershell
claude mcp add prospector-mcp npx ts-node "$PWD/mcp-server.ts"
```

### 🪟 No Windows (Prompt de Comando CMD clássico):
```cmd
claude mcp add prospector-mcp npx ts-node "%cd%\mcp-server.ts"
```

> [!NOTE]
> Este comando registra o servidor. O Claude Code agora reconhecerá as ferramentas `prospectar_empresa` e `enviar_whatsapp` globalmente sempre que você iniciar uma sessão.

---

## 🤖 Passo 3: Utilizando no Claude Code

Agora, abra a interface do Claude Code rodando o comando:
```bash
claude
```

Uma vez dentro do chat do Claude Code, você pode pedir para ele executar as ações usando linguagem natural. Veja alguns exemplos práticos:

### Exemplo 1: Prospectar um único Lead
> **Você:** "Prospecte a empresa Clínica Saúde Total em Fortaleza, nicho de clínica médica."

*O Claude Code usará automaticamente a ferramenta `prospectar_empresa`, retornando o perfil da empresa, score do lead, administrador identificado e o link do WhatsApp (wa.me).*

### Exemplo 2: Prospectar e Abordar Automatizado (Fluxo Completo)
> **Você:** "Prospecte a Construtora Horizonte em Crateús (nicho: construtora). Se ela tiver um score maior que 60 e o contato de WhatsApp estiver disponível, crie uma mensagem de abordagem comercial curta, direta e personalizada para o sócio e envie usando a ferramenta de WhatsApp."

*O Claude irá rodar a prospecção, ler os resultados, formatar a copy perfeita usando a própria inteligência dele e invocar o disparo.*

### Exemplo 3: Prospectar em Lote (Batch)
> **Você:** "Tenho esses 3 leads:
> 1. Academia FitLife em Sobral (academia)
> 2. Clínica Sorriso em Tianguá (odontologia)
> 
> Prospecte cada um deles e me mostre um relatório de quais têm anúncios ativos no Meta Ads e WhatsApp disponível."

---

## 📲 Autenticação do WhatsApp (Apenas na Primeira Execução)

Na primeira vez que você (ou o Claude Code) rodar a ferramenta `enviar_whatsapp`, o terminal do Claude Code exibirá um **QR Code**.

1. Pegue o celular que você quer usar para fazer os disparos.
2. Abra o WhatsApp ➔ Configurações ➔ Aparelhos Conectados ➔ Conectar um Aparelho.
3. Escaneie o QR Code exibido no console.
4. A sessão será salva localmente de forma segura. Nas próximas vezes, o envio será instantâneo e invisível.

---

## ⚙️ Gerenciar Ferramentas MCP

Se precisar remover ou listar os servidores conectados no seu Claude Code, use os seguintes comandos no terminal:
* **Listar ferramentas conectadas**: `claude mcp list`
* **Remover o servidor**: `claude mcp remove prospector-mcp`
