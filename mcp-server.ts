import readline from "readline";
import { ScraperAgent } from "./agents/scraper";
import { InvestigadorAgent } from "./agents/investigador";
import { MetaAdsAgent } from "./agents/meta-ads";
import { ScorerAgent } from "./agents/scorer";
import { DispatcherAgent } from "./agents/dispatcher";
import { EmpresaInput } from "./types";

// Redireciona console.log e console.warn para stderr para evitar corromper o canal stdout do MCP
const originalConsoleLog = console.log;
const originalConsoleWarn = console.warn;
console.log = (...args) => console.error(...args);
console.warn = (...args) => console.error(...args);

const scraper = new ScraperAgent();
const investigador = new InvestigadorAgent();
const metaAds = new MetaAdsAgent();
const scorer = new ScorerAgent();
const dispatcher = new DispatcherAgent();

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
  terminal: false,
});

rl.on("line", async (line) => {
  try {
    const request = JSON.parse(line);
    if (request.jsonrpc !== "2.0") return;

    // Se for uma notificação (sem ID), não deve receber resposta
    if (request.id === undefined || request.id === null) {
      return;
    }

    if (request.method === "initialize") {
      sendResponse(request.id, {
        protocolVersion: "2024-11-05",
        capabilities: {},
        serverInfo: {
          name: "prospector-mcp",
          version: "1.0.0",
        },
      });
    } else if (request.method === "tools/list") {
      sendResponse(request.id, {
        tools: [
          {
            name: "prospectar_empresa",
            description: "Executa o scraping, busca de decisores, anúncios no Meta Ads e calcula o score de um lead. Retorna o LeadScorado.",
            inputSchema: {
              type: "object",
              properties: {
                nome: { type: "string", description: "Nome da empresa" },
                cidade: { type: "string", description: "Cidade de localização da empresa" },
                nicho: { type: "string", description: "Nicho ou segmento da empresa" },
                site: { type: "string", description: "URL do site da empresa (opcional)" },
                cnpj: { type: "string", description: "CNPJ da empresa (opcional)" },
              },
              required: ["nome", "cidade", "nicho"],
            },
          },
          {
            name: "enviar_whatsapp",
            description: "Envia uma mensagem de WhatsApp para um lead usando um link wa.me ou número de celular.",
            inputSchema: {
              type: "object",
              properties: {
                whatsappLink: { type: "string", description: "Link wa.me normalizado ou número (ex: https://wa.me/5585999999999)" },
                mensagem: { type: "string", description: "Mensagem personalizada a ser enviada" },
              },
              required: ["whatsappLink", "mensagem"],
            },
          },
        ],
      });
    } else if (request.method === "tools/call") {
      const { name, arguments: args } = request.params;
      
      if (name === "prospectar_empresa") {
        const input: EmpresaInput = {
          nome: args.nome,
          cidade: args.cidade,
          nicho: args.nicho,
          site: args.site,
          cnpj: args.cnpj,
        };

        try {
          console.error(`🔍 [MCP] Prospectando empresa: ${input.nome}...`);
          const empresaScrapada = await scraper.scrape(input);
          
          if (!empresaScrapada) {
            sendResponse(request.id, {
              content: [{ type: "text", text: "Erro: Não foi possível coletar dados básicos da empresa." }],
              isError: true,
            });
            return;
          }

          console.error(`🕵️ [MCP] Investigando contatos e decisores...`);
          const decisor = await investigador.investigar(empresaScrapada);

          console.error(`📢 [MCP] Verificando Meta Ads Library...`);
          const adsResult = await metaAds.verificar(empresaScrapada.nome);

          console.error(`🎯 [MCP] Calculando pontuação do Lead...`);
          const leadScorado = scorer.pontuar(empresaScrapada, decisor, adsResult);

          sendResponse(request.id, {
            content: [{ type: "text", text: JSON.stringify(leadScorado, null, 2) }],
          });
        } catch (err: any) {
          sendResponse(request.id, {
            content: [{ type: "text", text: `Erro no pipeline: ${err.message}` }],
            isError: true,
          });
        }
      } else if (name === "enviar_whatsapp") {
        const { whatsappLink, mensagem } = args;
        try {
          console.error(`📱 [MCP] Enviando WhatsApp para ${whatsappLink}...`);
          const result = await dispatcher.enviarWhatsApp("mcp_send_" + Date.now(), whatsappLink, mensagem);
          sendResponse(request.id, {
            content: [{ type: "text", text: JSON.stringify(result, null, 2) }]
          });
        } catch (err: any) {
          sendResponse(request.id, {
            content: [{ type: "text", text: `Erro ao enviar mensagem: ${err.message}` }],
            isError: true,
          });
        }
      } else {
        sendResponse(request.id, {
          error: { code: -32601, message: "Método não encontrado" },
        });
      }
    }
  } catch (err: any) {
    console.error("Erro MCP:", err);
  }
});

function sendResponse(id: any, result: any) {
  originalConsoleLog(JSON.stringify({
    jsonrpc: "2.0",
    id,
    result,
  }));
}
