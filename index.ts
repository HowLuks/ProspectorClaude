import { OrchestratorAgent } from "./agents/orchestrator";
import { EmpresaInput } from "./types";
import { closeBrowser } from "./tools/playwright";

/**
 * Exemplo de uso do crew de prospecção.
 *
 * Em produção, esta lista viria de:
 *   - CSV via papaparse
 *   - Planilha Google Sheets via API
 *   - Banco de dados
 *   - Webhook de CRM
 */
const leads: EmpresaInput[] = [
  {
    nome: "Clínica Saúde Total",
    cidade: "Fortaleza",
    nicho: "clínica médica",
    site: "https://clinicasaudetotal.com.br",
  },
  {
    nome: "Construtora Horizonte",
    cidade: "Crateús",
    nicho: "construtora",
    cnpj: "12345678000195",
  },
  {
    nome: "Academia FitLife",
    cidade: "Sobral",
    nicho: "academia",
  },
];

async function main() {
  const orquestrador = new OrchestratorAgent();

  try {
    const resultado = await orquestrador.run(leads);

    // Opcional: avaliação estratégica com Claude
    if (resultado.leads.length > 0) {
      console.log("\n🧠 Avaliação estratégica do crew...");
      const avaliacao = await orquestrador.avaliarEReprocessar(resultado.leads);
      console.log("\n" + avaliacao);
    }
  } finally {
    await closeBrowser();
    process.exit(0);
  }
}

main().catch((err) => {
  console.error("Erro fatal:", err);
  closeBrowser().finally(() => process.exit(1));
});
