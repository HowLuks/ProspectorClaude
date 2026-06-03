import Anthropic from "@anthropic-ai/sdk";
import nodemailer from "nodemailer";
import fs from "fs";
import path from "path";
import { LeadScorado, DispatchResult } from "../types";
import { CONFIG } from "../config";

// whatsapp-web.js é importado dinamicamente pois requer Chromium separado
let waClient: any = null;

const anthropic = new Anthropic({ apiKey: CONFIG.anthropic.apiKey });

export class DispatcherAgent {
  private systemPrompt = fs.readFileSync(
    path.join(__dirname, "../prompts/dispatcher.md"),
    "utf-8"
  );

  async despachar(lead: LeadScorado): Promise<DispatchResult> {
    const id = `${lead.empresa.nome}_${Date.now()}`;

    if (lead.prioridade === "revisao") {
      console.log(`  ⏸️  [Dispatcher] Score baixo (${lead.score}) → fila de revisão`);
      return {
        leadId: id,
        canal: "fila_revisao",
        status: "pendente",
        timestamp: new Date().toISOString(),
      };
    }

    // Se não tiver WhatsApp, vai direto para revisão sem gastar tokens com o Claude
    if (!lead.decisor.whatsappLink) {
      console.log(`  ⚠️  [Dispatcher] WhatsApp indisponível → fila de revisão`);
      return {
        leadId: id,
        canal: "fila_revisao",
        status: "pendente",
        timestamp: new Date().toISOString(),
      };
    }

    // Gera mensagem personalizada com Claude (apenas se for enviar)
    const mensagem = await this.gerarMensagem(lead);

    return this.enviarWhatsApp(id, lead.decisor.whatsappLink, mensagem);
  }

  // ──────────────────────────────────────────
  // Geração de mensagem com Claude
  // ──────────────────────────────────────────
  private async gerarMensagem(lead: LeadScorado): Promise<string> {
    const contexto = {
      empresa: lead.empresa.nome,
      cidade: lead.empresa.cidade,
      nicho: lead.empresa.nicho,
      decisor: lead.decisor.nome || "responsável",
      cargo: lead.decisor.cargo,
      temAnuncios: lead.metaAds.temAnuncios,
      instagram: lead.decisor.instagram,
      canal: lead.decisor.whatsappLink ? "whatsapp" : "email",
    };

    const response = await anthropic.messages.create({
      model: CONFIG.anthropic.model,
      max_tokens: 500,
      system: this.systemPrompt,
      messages: [
        {
          role: "user",
          content: `Gere uma mensagem de prospecção para este lead:\n${JSON.stringify(contexto, null, 2)}`,
        },
      ],
    });

    return (response.content[0] as any).text.trim();
  }

  // ──────────────────────────────────────────
  // WhatsApp via whatsapp-web.js
  // ──────────────────────────────────────────
  public async enviarWhatsApp(
    id: string,
    waLink: string,
    mensagem: string
  ): Promise<DispatchResult> {
    try {
      const client = await this.getWhatsAppClient();
      const numero = waLink.replace("https://wa.me/", "").replace(/\D/g, "");
      const chatId = `${numero}@c.us`;

      await client.sendMessage(chatId, mensagem);

      // Delay obrigatório entre envios
      await new Promise((r) => setTimeout(r, CONFIG.whatsapp.delayEntreEnvios));

      console.log(`  📱 [Dispatcher] WhatsApp enviado → ${numero}`);
      return {
        leadId: id,
        canal: "whatsapp",
        status: "enviado",
        timestamp: new Date().toISOString(),
      };
    } catch (err: any) {
      console.error(`  ❌ [Dispatcher] Erro WhatsApp:`, err.message);
      return {
        leadId: id,
        canal: "whatsapp",
        status: "falha",
        erro: err.message,
        timestamp: new Date().toISOString(),
      };
    }
  }

  private async getWhatsAppClient() {
    if (waClient) return waClient;

    const { Client, LocalAuth } = await import("whatsapp-web.js");
    waClient = new Client({
      authStrategy: new LocalAuth(),
      puppeteer: { headless: true, args: ["--no-sandbox"] },
    });

    await new Promise<void>((resolve, reject) => {
      waClient.on("qr", async (qr: string) => {
        try {
          const qrcode = await import("qrcode-terminal");
          console.log("\n📲 [WhatsApp] Novo QR Code gerado. Escaneie para conectar:");
          qrcode.generate(qr, { small: true });
        } catch (err) {
          console.log("\n📲 [WhatsApp] QR Code string:", qr);
          console.warn("⚠️  Aviso: Instale 'qrcode-terminal' para ver o QR Code formatado no console.");
        }
      });

      waClient.on("ready", () => {
        console.log("  📱 WhatsApp conectado");
        resolve();
      });

      waClient.on("auth_failure", () => reject(new Error("WhatsApp auth falhou")));
      waClient.initialize().catch(reject);
    });

    return waClient;
  }

  // ──────────────────────────────────────────
  // Email via Nodemailer
  // ──────────────────────────────────────────
  private async enviarEmail(
    id: string,
    lead: LeadScorado,
    mensagem: string
  ): Promise<DispatchResult> {
    try {
      const transporter = nodemailer.createTransport({
        host: CONFIG.email.host,
        port: CONFIG.email.port,
        secure: false,
        auth: { user: CONFIG.email.user, pass: CONFIG.email.pass },
      });

      const assunto = `${lead.empresa.nome} — uma oportunidade para você`;

      await transporter.sendMail({
        from: CONFIG.email.remetente,
        to: lead.decisor.email,
        subject: assunto,
        text: mensagem,
        html: `<p style="font-family:sans-serif;line-height:1.6">${mensagem.replace(/\n/g, "<br>")}</p>`,
      });

      console.log(`  📧 [Dispatcher] Email enviado → ${lead.decisor.email}`);
      return {
        leadId: id,
        canal: "email",
        status: "enviado",
        timestamp: new Date().toISOString(),
      };
    } catch (err: any) {
      console.error(`  ❌ [Dispatcher] Erro Email:`, err.message);
      return {
        leadId: id,
        canal: "email",
        status: "falha",
        erro: err.message,
        timestamp: new Date().toISOString(),
      };
    }
  }
}
