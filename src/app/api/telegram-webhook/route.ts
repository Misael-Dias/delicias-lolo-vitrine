import {
  buscarPedidosPorData,
  enviarMensagemTelegram,
  formatarMensagemListaPedidos,
  obterDataIsoSaoPaulo,
} from "@/lib/telegramPedidos";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function obterDataDoTexto(texto: string) {
  const partes = /\b(\d{2})\/(\d{2})\/(\d{4})\b/.exec(texto);
  if (!partes) return null;
  return `${partes[3]}-${partes[2]}-${partes[1]}`;
}

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    const message =
      isRecord(body) && isRecord(body.message) ? body.message : null;
    const chat = message && isRecord(message.chat) ? message.chat : null;
    const chatId = chat?.id;
    const chatPermitido = process.env.TELEGRAM_CHAT_ID;

    if (
      (typeof chatId !== "string" && typeof chatId !== "number") ||
      !chatPermitido ||
      String(chatId) !== String(chatPermitido)
    ) {
      return Response.json({ ok: true });
    }

    if (typeof message?.text !== "string") {
      return Response.json({ ok: true });
    }

    const texto = message.text.trim();
    const textoMinusculo = texto.toLocaleLowerCase("pt-BR");
    const dataInformada = obterDataDoTexto(texto);
    let dataIso: string;
    let titulo: string;

    if (dataInformada) {
      dataIso = dataInformada;
      titulo = "📋 Pedidos para";
    } else if (
      textoMinusculo.includes("amanhã") ||
      textoMinusculo.includes("amanha")
    ) {
      dataIso = obterDataIsoSaoPaulo(1);
      titulo = "🌙 Resumo da noite — Pedidos de amanhã";
    } else if (textoMinusculo.includes("hoje")) {
      dataIso = obterDataIsoSaoPaulo();
      titulo = "☀️ Resumo da manhã — Pedidos de hoje";
    } else {
      await enviarMensagemTelegram(
        chatId,
        "Envie /hoje, /amanha ou uma data (ex.: 12/01/2027) para consultar os pedidos.",
      );
      return Response.json({ ok: true });
    }

    const pedidos = await buscarPedidosPorData(dataIso);
    const textoHtml = formatarMensagemListaPedidos(titulo, dataIso, pedidos);
    await enviarMensagemTelegram(chatId, textoHtml);

    return Response.json({ ok: true });
  } catch (error) {
    console.error("Não foi possível processar a mensagem do webhook Telegram.", error);
    return Response.json({ ok: false }, { status: 500 });
  }
}
