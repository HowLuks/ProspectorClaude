import { EmpresaInput, EmpresaScrapada } from "../types";
import { scrapeWithRetry, extrairLinksWhatsApp, normalizarWhatsApp } from "../tools/playwright";
import { serpSearch } from "../tools/search";
import { Page } from "playwright";

export class ScraperAgent {
  async scrape(input: EmpresaInput): Promise<EmpresaScrapada | null> {
    const empresa: EmpresaScrapada = {
      nome: input.nome,
      cidade: input.cidade,
      nicho: input.nicho,
      cnpj: input.cnpj,
      site: input.site,
    };

    // Executa scrapes em paralelo
    const [googleMapsData, linkedinData, siteData] = await Promise.allSettled([
      this.scrapeGoogleMaps(input),
      this.scrapeLinkedIn(input),
      input.site ? this.scrapeSite(input.site) : Promise.resolve(null),
    ]);

    if (googleMapsData.status === "fulfilled" && googleMapsData.value) {
      Object.assign(empresa, googleMapsData.value);
    }

    if (linkedinData.status === "fulfilled" && linkedinData.value) {
      Object.assign(empresa, linkedinData.value);
    }

    if (siteData.status === "fulfilled" && siteData.value) {
      // Site pode revelar link wa.me — guardamos no objeto mas não como "telefone"
      const siteInfo = siteData.value as any;
      if (siteInfo.site) empresa.site = empresa.site || siteInfo.site;
    }

    return empresa;
  }

  // ──────────────────────────────────────────
  // Google Maps
  // ──────────────────────────────────────────
  private async scrapeGoogleMaps(input: EmpresaInput): Promise<Partial<EmpresaScrapada> | null> {
    return scrapeWithRetry(async (page: Page) => {
      const query = encodeURIComponent(`${input.nome} ${input.nicho} ${input.cidade}`);
      await page.goto(`https://www.google.com/maps/search/${query}`, { waitUntil: "networkidle" });

      // Clica no primeiro resultado
      const primeiroResultado = page.locator('[role="feed"] > div').first();
      if (!(await primeiroResultado.isVisible())) return null;
      await primeiroResultado.click();
      await page.waitForTimeout(2000);

      const dados: Partial<EmpresaScrapada> = {};

      // Nome
      const nomeEl = await page.$('h1.DUwDvf, h1[class*="fontHeadlineLarge"]');
      if (nomeEl) dados.nome = (await nomeEl.innerText()).trim();

      // Site
      const siteEl = await page.$('a[data-item-id="authority"]');
      if (siteEl) {
        dados.site = (await siteEl.getAttribute("href")) || undefined;
        // Remove UTM params do Maps
        if (dados.site) dados.site = dados.site.split("?")[0].replace(/\/$/, "");
      }

      // Categoria/segmento
      const categoriaEl = await page.$('button[jsaction*="category"]');
      if (categoriaEl) dados.segmento = (await categoriaEl.innerText()).trim();

      // URL do Maps
      dados.googleMapsUrl = page.url();

      return dados;
    });
  }

  // ──────────────────────────────────────────
  // LinkedIn Company
  // ──────────────────────────────────────────
  private async scrapeLinkedIn(input: EmpresaInput): Promise<Partial<EmpresaScrapada> | null> {
    // Busca via SerpAPI para não precisar de login no LinkedIn
    const query = `site:linkedin.com/company "${input.nome}" "${input.cidade}"`;
    const results = await serpSearch(query, 3);
    const linkedinResult = results.find((r) => r.url.includes("linkedin.com/company/"));

    if (!linkedinResult) return null;

    const dados: Partial<EmpresaScrapada> = {
      linkedin: linkedinResult.url,
    };

    // Extrai tamanho do snippet (ex: "11-50 funcionários")
    const tamanhoMatch = linkedinResult.snippet.match(/\d+[-–]\d+\s*funcionários?/i);
    if (tamanhoMatch) dados.tamanho = tamanhoMatch[0];

    // Extrai descrição do snippet
    if (linkedinResult.snippet) dados.descricao = linkedinResult.snippet.slice(0, 200);

    return dados;
  }

  // ──────────────────────────────────────────
  // Site da empresa
  // ──────────────────────────────────────────
  private async scrapeSite(url: string): Promise<{ site: string; waLinks: string[] } | null> {
    // Garante protocolo
    const siteUrl = url.startsWith("http") ? url : `https://${url}`;

    return scrapeWithRetry(async (page: Page) => {
      await page.goto(siteUrl, { waitUntil: "domcontentloaded", timeout: 15000 });

      const html = await page.content();
      const waLinks = extrairLinksWhatsApp(html).map(normalizarWhatsApp);

      return { site: siteUrl, waLinks };
    });
  }
}
