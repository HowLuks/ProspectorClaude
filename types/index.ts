export interface EmpresaInput {
  nome: string;
  cidade: string;
  nicho: string;
  site?: string;
  cnpj?: string;
}

export interface EmpresaScrapada {
  nome: string;
  cidade: string;
  nicho: string;
  cnpj?: string;
  site?: string;
  linkedin?: string;
  segmento?: string;
  tamanho?: string;
  descricao?: string;
  googleMapsUrl?: string;
}

export interface Decisor {
  nome?: string;
  cargo?: string;
  linkedin?: string;
  email?: string;
  instagram?: string;
  whatsappLink?: string;
}

export interface MetaAdsResult {
  temAnuncios: boolean;
  quantidadeAnuncios?: number;
  ultimoAnuncio?: string;
  tiposAnuncio?: string[];
  paginaEncontrada: boolean;
}

export interface ScoreCriteria {
  decisorIdentificado: boolean;
  whatsappEncontrado: boolean;
  emailEncontrado: boolean;
  anunciosAtivos: boolean;
  instagramEncontrado: boolean;
}

export interface LeadScorado {
  empresa: EmpresaScrapada;
  decisor: Decisor;
  metaAds: MetaAdsResult;
  score: number;
  criterios: ScoreCriteria;
  prioridade: "alta" | "media" | "revisao";
}

export interface DispatchResult {
  leadId: string;
  canal: "whatsapp" | "email" | "fila_revisao";
  status: "enviado" | "falha" | "pendente";
  erro?: string;
  timestamp: string;
}

export interface CrewResult {
  totalProcessados: number;
  disparados: number;
  filaRevisao: number;
  falhas: number;
  leads: LeadScorado[];
  dispatches: DispatchResult[];
  timestamp: string;
}
