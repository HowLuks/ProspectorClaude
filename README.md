# ProspectorClaude

Uma equipe de agentes para prospecção B2B que roda em cima da API do Claude. A entrada é uma lista de empresas (nome, cidade, nicho). O sistema investiga cada uma, encontra o decisor, dá uma nota ao lead e, quando a nota é alta, escreve com o Claude uma mensagem personalizada e envia pelo WhatsApp.

O projeto também funciona como **servidor MCP**. Assim, o próprio Claude Code usa as ferramentas de prospecção e envio numa conversa, sem precisar de uma chave da API configurada no projeto (veja o [TUTORIAL.md](TUTORIAL.md)).

## Arquitetura

```
lista de empresas
      │
      ▼
 Orquestrador ──────────────────────────────────────────────┐
      │ para cada empresa                                    │
      ▼                                                      │
 Scraper ──▶ Investigador ──▶ Meta Ads ──▶ Scorer ──▶ Dispatcher
 (site,      (sócios via      (anúncios    (nota 0-100   (alta: Claude escreve
  Playwright) CNPJ, LinkedIn,  ativos na    e prioridade) e envia no WhatsApp;
              Instagram,       Ads Library)               baixa: fila de revisão)
              WhatsApp)                                      │
                                                             ▼
                                   Orquestrador: avaliação estratégica do lote com Claude
```

| Agente | Arquivo | O que faz |
|---|---|---|
| Orquestrador | `agents/orchestrator.ts` | Passa cada empresa pela cadeia, junta os resultados e pede ao Claude uma avaliação do lote |
| Scraper | `agents/scraper.ts` | Coleta dados do Google Maps, do LinkedIn e do site da empresa em paralelo, com Playwright e retry |
| Investigador | `agents/investigador.ts` | Encontra o decisor: sócios pela API de CNPJ, LinkedIn, Instagram e WhatsApp por busca |
| Meta Ads | `agents/meta-ads.ts` | Verifica se a empresa anuncia na Biblioteca de Anúncios da Meta |
| Scorer | `agents/scorer.ts` | Dá a nota por critérios com pesos configuráveis e define a prioridade |
| Dispatcher | `agents/dispatcher.ts` | Decide o canal; gera a mensagem com o Claude só para leads que serão enviados |

### Decisões de projeto

- **O LLM entra só onde precisa.** Scraping, nota e roteamento são código determinístico, mais barato e fácil de testar. O Claude é chamado para escrever a mensagem e para avaliar o lote.
- **Nenhum token é gasto à toa.** Lead com nota baixa ou sem WhatsApp vai direto para a fila de revisão, antes de qualquer chamada ao modelo.
- **Dois jeitos de rodar.** Como pipeline (`npm start`, com `ANTHROPIC_API_KEY`) ou como servidor MCP (`mcp-server.ts`), que expõe as ferramentas `prospectar_empresa` e `enviar_whatsapp` para o Claude Code.

## Como rodar

Pré-requisitos: Node.js 18+ e uma chave da [SerpAPI](https://serpapi.com) (o plano gratuito dá 100 buscas por mês).

```bash
npm install
cp .env.example .env   # preencha SERP_API_KEY e, para o modo pipeline, ANTHROPIC_API_KEY
npm start              # roda a lista de exemplo do index.ts
```

Modo MCP com o Claude Code:

```bash
claude mcp add prospector-mcp npx ts-node "$(pwd)/mcp-server.ts"
```

## Stack

TypeScript, Node.js, Anthropic SDK, Model Context Protocol, Playwright, whatsapp-web.js, SerpAPI, API de CNPJ.

## Uso responsável

Os envios pelo WhatsApp têm intervalo configurável (`WA_DELAY_ENVIO`) para evitar disparo em massa. Use só com contatos comerciais públicos, respeitando a LGPD e os termos de uso das plataformas consultadas.
