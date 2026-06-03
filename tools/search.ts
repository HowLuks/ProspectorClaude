import { CONFIG } from "../config";
import { normalizarWhatsApp } from "./playwright";

export interface SerpResult {
  titulo: string;
  url: string;
  snippet: string;
}

/**
 * Realiza uma busca orgânica no Google usando SerpAPI.
 */
export async function serpSearch(
  query: string,
  limit: number = 5
): Promise<SerpResult[]> {
  if (!CONFIG.apis.serpApi) {
    console.warn("⚠️ [SerpAPI] API Key não configurada. Retornando busca vazia.");
    return [];
  }

  try {
    const url = `https://serpapi.com/search.json?q=${encodeURIComponent(query)}&api_key=${CONFIG.apis.serpApi}&engine=google`;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Erro na chamada da API: ${response.statusText} (${response.status})`);
    }
    const data: any = await response.json();
    const organicResults = data.organic_results || [];

    return organicResults.slice(0, limit).map((r: any) => ({
      titulo: r.title || "",
      url: r.link || "",
      snippet: r.snippet || "",
    }));
  } catch (err) {
    console.error(`❌ [SerpAPI] Erro ao buscar por '${query}':`, err);
    return [];
  }
}

/**
 * Busca o link do perfil do LinkedIn de uma pessoa associada a uma empresa.
 */
export async function buscarLinkedInPessoa(
  nomePessoa: string,
  nomeEmpresa: string
): Promise<string | null> {
  const query = `site:linkedin.com/in "${nomePessoa}" "${nomeEmpresa}"`;
  const results = await serpSearch(query, 3);
  const matched = results.find((r) => r.url.includes("linkedin.com/in/"));
  return matched ? matched.url : null;
}

/**
 * Busca a página de Instagram de uma empresa.
 */
export async function buscarInstagramEmpresa(nomeEmpresa: string): Promise<string | null> {
  const query = `site:instagram.com "${nomeEmpresa}"`;
  const results = await serpSearch(query, 3);
  const matched = results.find((r) => r.url.includes("instagram.com/"));
  return matched ? matched.url : null;
}

/**
 * Busca o WhatsApp de uma empresa usando dorks de busca do Google.
 */
export async function buscarWhatsAppEmpresa(
  nomeEmpresa: string,
  cidade: string
): Promise<string | null> {
  const query = `"${nomeEmpresa}" "${cidade}" (wa.me OR whatsapp.com/send)`;
  const results = await serpSearch(query, 5);

  for (const r of results) {
    // Verifica se a URL do link já é um link wa.me ou de API
    if (r.url.includes("wa.me/")) {
      return normalizarWhatsApp(r.url);
    }
    if (r.url.includes("whatsapp.com/send")) {
      return normalizarWhatsApp(r.url);
    }

    // Busca o link wa.me ou whatsapp.com/send no snippet do resultado
    const waMatch = r.snippet.match(/wa\.me\/[a-zA-Z0-9+]+/i);
    if (waMatch) {
      return normalizarWhatsApp(`https://${waMatch[0]}`);
    }

    const sendMatch = r.snippet.match(/whatsapp\.com\/send\?[^\s"'\)\(\]]+/i);
    if (sendMatch) {
      return normalizarWhatsApp(`https://${sendMatch[0]}`);
    }
  }

  return null;
}
