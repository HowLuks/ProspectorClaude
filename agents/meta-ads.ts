import { MetaAdsResult } from "../types";
import { scrapeWithRetry } from "../tools/playwright";
import { CONFIG } from "../config";
import { Page } from "playwright";

export class MetaAdsAgent {
  async verificar(nomeEmpresa: string): Promise<MetaAdsResult> {
    const resultado = await scrapeWithRetry(
      (page) => this.rasparAdsLibrary(page, nomeEmpresa),
      2
    );

    return resultado ?? { temAnuncios: false, paginaEncontrada: false };
  }

  private async rasparAdsLibrary(page: Page, nomeEmpresa: string): Promise<MetaAdsResult> {
    const nomeEncoded = encodeURIComponent(nomeEmpresa);
    const url =
      `${CONFIG.apis.metaAdsLibrary}?active_status=active&ad_type=all` +
      `&country=BR&q=${nomeEncoded}&search_type=keyword_unordered`;

    await page.goto(url, { waitUntil: "networkidle", timeout: 25000 });

    // Aguarda resultado carregar
    await page.waitForTimeout(3000);

    // Detecta página "nenhum resultado"
    const semResultado = await page.$('[data-testid="no-results"], [class*="noResults"]');
    if (semResultado) {
      return { temAnuncios: false, paginaEncontrada: true };
    }

    // Conta cards de anúncios
    const cards = await page.$$('[data-testid="ad-card"], [class*="AdCard"], [class*="x1lliihq"]');

    if (cards.length === 0) {
      // Tenta seletor alternativo (Meta muda classes frequentemente)
      const altCards = await page.$$('div[role="article"]');
      if (altCards.length === 0) {
        return { temAnuncios: false, paginaEncontrada: true };
      }
    }

    const quantidade = cards.length;

    // Tenta pegar data do anúncio mais recente
    let ultimoAnuncio: string | undefined;
    const dataEls = await page.$$('[data-testid="ad-card-date"], [class*="x193iq5w"]');
    if (dataEls.length > 0) {
      const dataText = await dataEls[0].innerText().catch(() => "");
      if (dataText) {
        ultimoAnuncio = this.parsarData(dataText);
      }
    }

    // Detecta tipos de anúncio presentes
    const tiposAnuncio: string[] = [];
    const temImagem = await page.$('[aria-label*="imagem"], [aria-label*="image"]');
    const temVideo = await page.$('[aria-label*="vídeo"], [aria-label*="video"]');
    const temCarrossel = await page.$('[aria-label*="carrossel"], [aria-label*="carousel"]');

    if (temImagem) tiposAnuncio.push("imagem");
    if (temVideo) tiposAnuncio.push("vídeo");
    if (temCarrossel) tiposAnuncio.push("carrossel");

    return {
      temAnuncios: quantidade > 0,
      quantidadeAnuncios: quantidade,
      ultimoAnuncio,
      tiposAnuncio: tiposAnuncio.length > 0 ? tiposAnuncio : undefined,
      paginaEncontrada: true,
    };
  }

  private parsarData(texto: string): string {
    // Converte "Iniciou em 15 de maio de 2025" → ISO date
    const meses: Record<string, string> = {
      janeiro: "01", fevereiro: "02", março: "03", abril: "04",
      maio: "05", junho: "06", julho: "07", agosto: "08",
      setembro: "09", outubro: "10", novembro: "11", dezembro: "12",
    };

    const match = texto.match(/(\d{1,2})\s+de\s+(\w+)\s+de\s+(\d{4})/i);
    if (match) {
      const [, dia, mes, ano] = match;
      const mesNum = meses[mes.toLowerCase()];
      if (mesNum) return `${ano}-${mesNum}-${dia.padStart(2, "0")}`;
    }
    return texto;
  }
}
