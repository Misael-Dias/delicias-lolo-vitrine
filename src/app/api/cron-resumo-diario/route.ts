import {
  buscarPedidosPorData,
  enviarMensagemTelegram,
  formatarMensagemListaPedidos,
  obterDataIsoSaoPaulo,
} from "@/lib/telegramPedidos";

export async function GET(request: Request) {
  const periodo = new URL(request.url).searchParams.get("periodo");
  if (periodo !== "hoje" && periodo !== "amanha") {
    return Response.json(
      { ok: false, motivo: "Informe periodo=hoje ou periodo=amanha." },
      { status: 400 },
    );
  }

  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!chatId) {
    console.error("TELEGRAM_CHAT_ID não está configurado para o resumo diário.");
    return Response.json({ ok: false }, { status: 500 });
  }

  try {
    const dataIso = obterDataIsoSaoPaulo(periodo === "amanha" ? 1 : 0);
    const pedidos = await buscarPedidosPorData(dataIso);
    const titulo =
      periodo === "hoje"
        ? "☀️ Resumo da manhã — Pedidos de hoje"
        : "🌙 Resumo da noite — Pedidos de amanhã";
    const texto = formatarMensagemListaPedidos(titulo, dataIso, pedidos);

    await enviarMensagemTelegram(chatId, texto);

    return Response.json({
      ok: true,
      periodo,
      data: dataIso,
      total_pedidos: pedidos.length,
    });
  } catch (error) {
    console.error("Não foi possível enviar o resumo diário do Telegram.", error);
    return Response.json({ ok: false }, { status: 500 });
  }
}
