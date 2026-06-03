import { EmpresaScrapada, Decisor } from "../types";
import { consultarCnpj, filtrarDecisores } from "../tools/cnpj";
import {
  serpSearch,
  buscarLinkedInPessoa,
  buscarInstagramEmpresa,
  buscarWhatsAppEmpresa,
} from "../tools/search";
import { scrapeWithRetry, extrairLinksWhatsApp, normalizarWhatsApp } from "../tools/playwright";
import { Page } from "playwright";

export class InvestigadorAgent {
  async investigar(empresa: EmpresaScrapada): Promise<Decisor> {
    const decisor: Decisor = {};

    // 1. CNPJ.ws — fonte mais confiável para sócios
    if (empresa.cnpj) {
      const cnpjData = await consultarCnpj(empresa.cnpj);
      if (cnpjData && cnpjData.socios.length > 0) {
        const decisores = filtrarDecisores(cnpjData.socios);
        const principal = decisores[0];
        decisor.nome = this.formatarNome(principal.nome);
        decisor.cargo = principal.qualificacao;
      }
    }

    // 2. Se não achou via CNPJ, busca no LinkedIn
    if (!decisor.nome) {
      const linkedinDecisora = await this.buscarDecisorLinkedIn(empresa);
      if (linkedinDecisora) {
        decisor.nome = linkedinDecisora.nome;
        decisor.cargo = linkedinDecisora.cargo;
        decisor.linkedin = linkedinDecisora.linkedin;
      }
    } else if (empresa.linkedin) {
      // Já tem nome, confirma LinkedIn
      const url = await buscarLinkedInPessoa(decisor.nome, empresa.nome);
      if (url) decisor.linkedin = url;
    }
    // 3. Email (Desabilitado - Prospecção 100% WhatsApp)


    // 4. Instagram da empresa (não do decisor)
    decisor.instagram = (await buscarInstagramEmpresa(empresa.nome)) || undefined;

    // 5. WhatsApp — SOMENTE via link wa.me, nunca via campo telefone
    decisor.whatsappLink = await this.buscarWhatsApp(empresa);

    return decisor;
  }

  // ──────────────────────────────────────────
  // Busca decisor no LinkedIn sem login
  // ──────────────────────────────────────────
  private async buscarDecisorLinkedIn(
    empresa: EmpresaScrapada
  ): Promise<{ nome: string; cargo?: string; linkedin?: string } | null> {
    const cargos = ["CEO", "diretor", "sócio", "founder", "proprietário", "gerente geral"];

    for (const cargo of cargos) {
      const query = `site:linkedin.com/in "${cargo}" "${empresa.nome}"`;
      const results = await serpSearch(query, 2);

      for (const r of results) {
        if (!r.url.includes("linkedin.com/in/")) continue;

        // Extrai nome do título (ex: "João Silva - CEO na Empresa X | LinkedIn")
        const nomeMatch = r.titulo.match(/^([^-|–]+)/);
        if (!nomeMatch) continue;

        const nome = nomeMatch[1].trim();
        // Filtra nomes genéricos ou inválidos
        if (nome.length < 4 || nome.toLowerCase().includes("linkedin")) continue;

        return {
          nome: this.formatarNome(nome),
          cargo: cargo,
          linkedin: r.url,
        };
      }
    }
    return null;
  }

  // ──────────────────────────────────────────
  // WhatsApp — APENAS via link wa.me
  // Nunca extrai campo "telefone"
  // ──────────────────────────────────────────
  private async buscarWhatsApp(empresa: EmpresaScrapada): Promise<string | undefined> {
    // Estratégia 1: Site da empresa (mais confiável — link colocado pelo próprio dono)
    if (empresa.site) {
      const waDoSite = await this.extrairWaDoSite(empresa.site);
      if (waDoSite) return waDoSite;
    }

    // Estratégia 2: Google — busca por link wa.me indexado
    const waGoogle = await buscarWhatsAppEmpresa(empresa.nome, empresa.cidade);
    if (waGoogle) return waGoogle;

    // Estratégia 3: Instagram bio — raspa a bio buscando wa.me
    if (empresa.nome) {
      const waInstagram = await this.buscarWaNoInstagram(empresa.nome);
      if (waInstagram) return waInstagram;
    }

    return undefined;
  }

  private async extrairWaDoSite(url: string): Promise<string | null> {
    const siteUrl = url.startsWith("http") ? url : `https://${url}`;

    return scrapeWithRetry(async (page: Page) => {
      await page.goto(siteUrl, { waitUntil: "domcontentloaded", timeout: 12000 });
      const html = await page.content();
      const links = extrairLinksWhatsApp(html);
      return links.length > 0 ? normalizarWhatsApp(links[0]) : null;
    });
  }

  private async buscarWaNoInstagram(nomeEmpresa: string): Promise<string | null> {
    // Busca perfil do Instagram via Google
    const query = `site:instagram.com "${nomeEmpresa}" wa.me`;
    const results = await serpSearch(query, 3);

    for (const r of results) {
      const waMatch = r.snippet.match(/wa\.me\/\d+/i);
      if (waMatch) {
        const numero = waMatch[0].replace("wa.me/", "");
        const numFinal = numero.startsWith("55") ? numero : `55${numero}`;
        return `https://wa.me/${numFinal}`;
      }
    }
    return null;
  }

  private extrairDominio(url: string): string | null {
    try {
      const u = new URL(url.startsWith("http") ? url : `https://${url}`);
      return u.hostname.replace(/^www\./, "");
    } catch {
      return null;
    }
  }

  private formatarNome(nome: string): string {
    // Normaliza nomes em CAPS (comum no CNPJ.ws)
    return nome
      .toLowerCase()
      .split(" ")
      .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
      .join(" ");
  }
}
