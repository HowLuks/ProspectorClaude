import { chromium, Browser, Page } from "playwright";

let browserInstance: Browser | null = null;

async function getBrowser(): Promise<Browser> {
  if (browserInstance) return browserInstance;
  browserInstance = await chromium.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });
  return browserInstance;
}

export async function closeBrowser(): Promise<void> {
  if (browserInstance) {
    await browserInstance.close();
    browserInstance = null;
  }
}

export async function scrapeWithRetry<T>(
  fn: (page: Page) => Promise<T>,
  retries: number = 3
): Promise<T | null> {
  let attempt = 0;
  while (attempt < retries) {
    let page: Page | null = null;
    try {
      const browser = await getBrowser();
      // Configura contexto com viewport e user-agent simulando humano
      const context = await browser.newContext({
        userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        viewport: { width: 1280, height: 800 },
      });
      page = await context.newPage();
      
      const result = await fn(page);
      await context.close();
      return result;
    } catch (err) {
      attempt++;
      console.warn(`⚠️ [Playwright] Falha na tentativa ${attempt}/${retries}:`, err);
      if (page) {
        await page.close().catch(() => {});
      }
      if (attempt >= retries) {
        return null;
      }
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }
  return null;
}

export function extrairLinksWhatsApp(html: string): string[] {
  const links: string[] = [];
  
  // Expressões regulares para encontrar links do WhatsApp
  const regexes = [
    /href=["'](https?:\/\/wa\.me\/[^\s"'<>?#&]+)/gi,
    /href=["'](https?:\/\/(?:api|web|www)\.whatsapp\.com\/send\?[^\s"']*(?:phone|number)=([^\s"'<>?#&]+))/gi,
    /href=["'](whatsapp:\/\/send\?[^\s"']*(?:phone|number)=([^\s"'<>?#&]+))/gi,
  ];

  for (const regex of regexes) {
    let match;
    regex.lastIndex = 0;
    while ((match = regex.exec(html)) !== null) {
      if (match[1]) {
        links.push(match[1]);
      }
    }
  }

  // Procura links em texto plano (ex: wa.me/5585999999999)
  const textWaRegex = /wa\.me\/\d+/gi;
  let match;
  textWaRegex.lastIndex = 0;
  while ((match = textWaRegex.exec(html)) !== null) {
    links.push(`https://${match[0]}`);
  }

  return Array.from(new Set(links));
}

export function normalizarWhatsApp(url: string): string {
  let numero = "";
  
  if (url.includes("wa.me/")) {
    const parts = url.split("wa.me/");
    if (parts.length > 1) {
      const numPart = parts[1].split(/[?#&]/)[0];
      numero = numPart.replace(/\D/g, "");
    }
  } else if (url.includes("phone=")) {
    const parts = url.split("phone=");
    if (parts.length > 1) {
      const numPart = parts[1].split(/[?#&]/)[0];
      numero = numPart.replace(/\D/g, "");
    }
  } else if (url.includes("text=")) {
    const parts = url.split(/[?#&]/);
    for (const p of parts) {
      if (p.startsWith("phone=")) {
        numero = p.replace("phone=", "").replace(/\D/g, "");
      }
    }
  } else {
    numero = url.replace(/\D/g, "");
  }

  // Se o número não tem o DDI 55 mas tem DDD (10 ou 11 dígitos), adiciona DDI Brasil
  if (numero.length === 10 || numero.length === 11) {
    numero = `55${numero}`;
  }

  return `https://wa.me/${numero}`;
}
