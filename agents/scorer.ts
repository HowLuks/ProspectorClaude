import { EmpresaScrapada, Decisor, MetaAdsResult, LeadScorado, ScoreCriteria } from "../types";
import { CONFIG } from "../config";

export class ScorerAgent {
  pontuar(
    empresa: EmpresaScrapada,
    decisor: Decisor,
    metaAds: MetaAdsResult
  ): LeadScorado {
    const criterios: ScoreCriteria = {
      decisorIdentificado: !!(decisor.nome && decisor.cargo),
      whatsappEncontrado: !!decisor.whatsappLink,
      emailEncontrado: !!decisor.email,
      anunciosAtivos: metaAds.temAnuncios,
      instagramEncontrado: !!decisor.instagram,
    };

    const score = this.calcularScore(criterios);
    const prioridade = this.definirPrioridade(score);

    return {
      empresa,
      decisor,
      metaAds,
      score,
      criterios,
      prioridade,
    };
  }

  private calcularScore(criterios: ScoreCriteria): number {
    const { pesos } = CONFIG.scoring;
    let total = 0;

    if (criterios.decisorIdentificado) total += pesos.decisorIdentificado;
    if (criterios.whatsappEncontrado) total += pesos.whatsappEncontrado;
    if (criterios.emailEncontrado) total += pesos.emailEncontrado;
    if (criterios.anunciosAtivos) total += pesos.anunciosAtivos;
    if (criterios.instagramEncontrado) total += pesos.instagramEncontrado;

    return Math.min(total, 100);
  }

  private definirPrioridade(score: number): "alta" | "media" | "revisao" {
    if (score >= CONFIG.scoring.thresholdDisparo) return "alta";
    if (score >= CONFIG.scoring.thresholdMedia) return "media";
    return "revisao";
  }

  // Gera relatório legível do score
  static formatarScore(lead: LeadScorado): string {
    const { criterios, score, prioridade } = lead;
    const { pesos } = CONFIG.scoring;
    const linhas = [
      `Score: ${score}/100 (${prioridade.toUpperCase()})`,
      ``,
      `Critérios:`,
      `  ${criterios.decisorIdentificado ? "✅" : "❌"} Decisor identificado   (+${pesos.decisorIdentificado})`,
      `  ${criterios.whatsappEncontrado ? "✅" : "❌"} WhatsApp encontrado    (+${pesos.whatsappEncontrado})`,
      `  ${criterios.emailEncontrado ? "✅" : "❌"} Email encontrado       (+${pesos.emailEncontrado})`,
      `  ${criterios.anunciosAtivos ? "✅" : "❌"} Anúncios ativos no Meta (+${pesos.anunciosAtivos})`,
      `  ${criterios.instagramEncontrado ? "✅" : "❌"} Instagram encontrado   (+${pesos.instagramEncontrado})`,
    ];
    return linhas.join("\n");
  }
}
