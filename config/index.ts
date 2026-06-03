import dotenv from "dotenv";
import path from "path";

// Carrega variáveis do arquivo .env
dotenv.config();

export const CONFIG = {
  anthropic: {
    apiKey: process.env.ANTHROPIC_API_KEY || "",
    model: process.env.ANTHROPIC_MODEL || "claude-3-5-sonnet-20241022",
  },
  whatsapp: {
    senderNumber: process.env.WA_SENDER_NUMBER || "",
    delayEntreEnvios: parseInt(process.env.WA_DELAY_ENVIO || "8000", 10),
  },
  email: {
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port: parseInt(process.env.SMTP_PORT || "587", 10),
    user: process.env.SMTP_USER || "",
    pass: process.env.SMTP_PASS || "",
    remetente: process.env.SMTP_REMETENTE || "Crew de Prospecção B2B <prospeccao@suaempresa.com.br>",
  },
  output: {
    salvarJson: process.env.SALVAR_JSON_RESULTADO === "true" || true,
    dir: path.resolve(process.env.OUTPUT_DIR || "./output"),
  },
  apis: {
    metaAdsLibrary: "https://www.facebook.com/ads/library",
    serpApi: process.env.SERP_API_KEY || "",
  },
  scoring: {
    pesos: {
      decisorIdentificado: 40,
      whatsappEncontrado: 35,
      emailEncontrado: 0,
      anunciosAtivos: 15,
      instagramEncontrado: 10,
    },
    thresholdDisparo: 60, // Alta prioridade >= 60
    thresholdMedia: 40,   // Média prioridade >= 40
  },
};

// Validação básica de chaves de API críticas
if (!CONFIG.anthropic.apiKey) {
  console.warn("⚠️  Aviso: ANTHROPIC_API_KEY não foi configurada no arquivo .env.");
}
