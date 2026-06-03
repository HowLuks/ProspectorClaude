import Anthropic from "@anthropic-ai/sdk";
import fs from "fs";
import path from "path";
import { CONFIG } from "../config";
import { EmpresaInput, LeadScorado, CrewResult } from "../types";
import { ScraperAgent } from "./scraper";
import { InvestigadorAgent } from "./investigador";
import { MetaAdsAgent } from "./meta-ads";
import { ScorerAgent } from "./scorer";
import { DispatcherAgent } from "./dispatcher";

const client = new Anthropic({ apiKey: CONFIG.anthropic.apiKey });

export class OrchestratorAgent {
  private scraper = new ScraperAgent();
  private investigador = new InvestigadorAgent();
  private metaAds = new MetaAdsAgent();
  private scorer = new ScorerAgent();
  private dispatcher = new DispatcherAgent();

  private systemPrompt = fs.readFileSync(
    path.join(__dirname, "../prompts/orchestrator.md"),
    "utf-8"
  );

  async run(inputs: EmpresaInput[]): Promise<CrewResult> {
    console.log(`\n🚀 [Orquestrador] Iniciando crew com ${inputs.length} empresa(s)`);

    const resultado: CrewResult = {
      totalProcessados: 0,
      disparados: 0,
      filaRevisao: 0,
      falhas: 0,
      leads: [],
      dispatches: [],
      timestamp: new Date().toISOString(),
    };

    for (const input of inputs) {
      console.log(`\n📋 [Orquestrador] Processando: ${input.nome} — ${input.cidade}`);
      try {
        const lead = await this.processarEmpresa(input);
        if (!lead) {
          resultado.falhas++;
          continue;
        }

        resultado.leads.push(lead);
        resultado.totalProcessados++;

        // Dispatcher decide canal
        const dispatch = await this.dispatcher.despachar(lead);
        resultado.dispatches.push(dispatch);

        if (dispatch.canal === "fila_revisao") {
          resultado.filaRevisao++;
        } else if (dispatch.status === "enviado") {
          resultado.disparados++;
        }

        // Delay entre empresas para evitar rate limiting
        if (inputs.indexOf(input) < inputs.length - 1) {
          await this.sleep(3000);
        }
      } catch (err) {
        console.error(`[Orquestrador] Erro em ${input.nome}:`, err);
        resultado.falhas++;
      }
    }

    await this.salvarResultado(resultado);
    this.imprimirResumo(resultado);
    return resultado;
  }

  private async processarEmpresa(input: EmpresaInput) {
    // 1. Scraping
    console.log("  🔍 [1/4] Scraping...");
    const empresa = await this.scraper.scrape(input);
    if (!empresa) return null;

    // 2. Investigação do decisor
    console.log("  🕵️  [2/4] Investigando decisor...");
    const decisor = await this.investigador.investigar(empresa);

    // 3. Meta Ads
    console.log("  📢 [3/4] Verificando Meta Ads...");
    const metaAds = await this.metaAds.verificar(empresa.nome);

    // 4. Scoring
    console.log("  🎯 [4/4] Calculando score...");
    const lead = this.scorer.pontuar(empresa, decisor, metaAds);

    console.log(
      `  ✅ Score: ${lead.score}/100 | Prioridade: ${lead.prioridade.toUpperCase()}`
    );

    return lead;
  }

  // Claude como meta-orquestrador: decide se reprocessar leads com dados incompletos
  async avaliarEReprocessar(leads: LeadScorado[]): Promise<string> {
    const resumo = leads.map((l) => ({
      empresa: l.empresa.nome,
      score: l.score,
      prioridade: l.prioridade,
      decisor: !!l.decisor.nome,
      whatsapp: !!l.decisor.whatsappLink,
      email: !!l.decisor.email,
    }));

    const response = await client.messages.create({
      model: CONFIG.anthropic.model,
      max_tokens: 1000,
      system: this.systemPrompt,
      messages: [
        {
          role: "user",
          content: `Analise estes resultados de prospecção e sugira otimizações:\n${JSON.stringify(resumo, null, 2)}`,
        },
      ],
    });

    return (response.content[0] as any).text;
  }

  private async salvarResultado(resultado: CrewResult) {
    if (!CONFIG.output.salvarJson) return;
    const dir = CONFIG.output.dir;
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const filename = `resultado_${Date.now()}.json`;
    fs.writeFileSync(path.join(dir, filename), JSON.stringify(resultado, null, 2));
    console.log(`\n💾 Resultado salvo em ${path.join(dir, filename)}`);
  }

  private imprimirResumo(r: CrewResult) {
    console.log("\n═══════════════════════════════════");
    console.log("  RESUMO DO CREW");
    console.log("═══════════════════════════════════");
    console.log(`  Total processados : ${r.totalProcessados}`);
    console.log(`  Disparados        : ${r.disparados}`);
    console.log(`  Fila de revisão   : ${r.filaRevisao}`);
    console.log(`  Falhas            : ${r.falhas}`);
    console.log("═══════════════════════════════════\n");
  }

  private sleep(ms: number) {
    return new Promise((r) => setTimeout(r, ms));
  }
}
