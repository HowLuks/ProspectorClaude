import { CONFIG } from "../config";

export interface Socio {
  nome: string;
  qualificacao_socio?: {
    descricao: string;
  };
  qualificacao?: string;
}

export interface CnpjResponse {
  socios: Socio[];
}

/**
 * Consulta a API do CNPJ.ws para coletar dados societários da empresa.
 */
export async function consultarCnpj(cnpj: string): Promise<CnpjResponse | null> {
  const cnpjLimpo = cnpj.replace(/\D/g, "");
  if (!cnpjLimpo) return null;

  try {
    const url = `https://publica.cnpj.ws/cnpj/${cnpjLimpo}`;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Erro na chamada da API CNPJ.ws: ${response.statusText} (${response.status})`);
    }
    const data = (await response.json()) as any;
    return {
      socios: data.socios || [],
    };
  } catch (err) {
    console.error(`❌ [CNPJ.ws] Erro ao consultar CNPJ ${cnpjLimpo}:`, err);
    return null;
  }
}

/**
 * Filtra e retorna os sócios que possuem cargos de decisão na empresa.
 */
export function filtrarDecisores(socios: Socio[]): Array<{ nome: string; qualificacao: string }> {
  const qualificacoesDecisoras = [
    "sócio-administrador",
    "administrador",
    "diretor",
    "presidente",
    "sócio administrador",
    "gerente",
  ];

  const filtrados = socios.filter((socio) => {
    const desc = (
      socio.qualificacao_socio?.descricao ||
      socio.qualificacao ||
      ""
    ).toLowerCase();
    return qualificacoesDecisoras.some((q) => desc.includes(q));
  });

  // Se nenhum decisor explícito for identificado, considera todos os sócios como alternativas
  const finalSocios = filtrados.length > 0 ? filtrados : socios;

  return finalSocios.map((socio) => ({
    nome: socio.nome || "",
    qualificacao: socio.qualificacao_socio?.descricao || socio.qualificacao || "Sócio",
  }));
}

