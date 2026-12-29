import { supabase } from "@/lib/supabase";

interface ItemPedidoTelegram {
  quantidade: number;
  produto_nome_snapshot: string;
  variacao_nome_snapshot: string;
  opcao_escolhida: string | null;
}

interface PedidoTelegram {
  codigo_pedido: string;
  horario_entrega_desejado: string | null;
  cliente_nome: string;
  modalidade_recebimento: string;
  itens_pedido: ItemPedidoTelegram[] | null;
  valor_total: number;
  status_pagamento: string | null;
}

export async function buscarPedidosPorData(
  dataIso: string,
): Promise<PedidoTelegram[]> {
  const { data, error } = await supabase
    .from("pedidos")
    .select(
      "codigo_pedido, horario_entrega_desejado:horario_entrega_sugerido, cliente_nome, modalidade_recebimento, itens_pedido(quantidade, produto_nome_snapshot, variacao_nome_snapshot, opcao_escolhida), valor_total, status_pagamento",
    )
    .eq("data_entrega_desejada", dataIso)
    .neq("status", "Cancelado")
    .order("horario_entrega_sugerido", { ascending: true });

  if (error) {
    throw new Error(`Não foi possível consultar os pedidos: ${error.message}`);
  }

  return data ?? [];
}

function escaparHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    switch (character) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      default:
        return "&#39;";
    }
  });
}

function formatarDataBrasileira(dataIso: string) {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dataIso);
  return partes ? `${partes[3]}/${partes[2]}/${partes[1]}` : dataIso;
}

function formatarPreco(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

export function formatarMensagemListaPedidos(
  titulo: string,
  dataIso: string,
  pedidos: PedidoTelegram[],
) {
  const cabecalho = `${escaparHtml(titulo)} (${escaparHtml(formatarDataBrasileira(dataIso))})`;
  if (pedidos.length === 0) {
    return `${cabecalho}\n\nNenhum pedido agendado para esta data.`;
  }

  const lista = pedidos.map((pedido) => {
    const itens = (pedido.itens_pedido ?? [])
      .map((item) => {
        const opcao = item.opcao_escolhida
          ? ` — ${escaparHtml(item.opcao_escolhida)}`
          : "";
        return `• ${item.quantidade}× ${escaparHtml(item.produto_nome_snapshot)} (${escaparHtml(item.variacao_nome_snapshot)})${opcao}`;
      })
      .join("\n");

    return [
      `<b>📦 Pedido ${escaparHtml(pedido.codigo_pedido)}</b>`,
      `🕒 Horário desejado: ${escaparHtml(pedido.horario_entrega_desejado ?? "A combinar")}`,
      `👤 Cliente: ${escaparHtml(pedido.cliente_nome)}`,
      `🚚 Recebimento: ${escaparHtml(pedido.modalidade_recebimento)}`,
      `🧁 Itens:\n${itens || "Nenhum item informado"}`,
      `💰 Total: ${formatarPreco(pedido.valor_total)}`,
      `💳 Pagamento: ${escaparHtml(pedido.status_pagamento ?? "Não informado")}`,
    ].join("\n");
  });

  return `${cabecalho}\n\n${lista.join("\n\n")}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function enviarMensagemTelegram(
  chatId: string | number,
  textoHtml: string,
) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    throw new Error("TELEGRAM_BOT_TOKEN não está configurado.");
  }

  const response = await fetch(
    `https://api.telegram.org/bot${token}/sendMessage`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: textoHtml,
        parse_mode: "HTML",
      }),
    },
  );
  if (!response.ok) {
    throw new Error(`Telegram retornou HTTP ${response.status}.`);
  }

  const result: unknown = await response.json();
  if (!isRecord(result) || result.ok !== true) {
    throw new Error("Telegram não confirmou o envio da mensagem.");
  }
}

export function obterDataIsoSaoPaulo(diasAFrente: 0 | 1 = 0) {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const parte = (tipo: string) =>
    Number(partes.find((item) => item.type === tipo)?.value ?? 0);
  const data = new Date(
    Date.UTC(parte("year"), parte("month") - 1, parte("day") + diasAFrente),
  );

  return `${data.getUTCFullYear()}-${String(data.getUTCMonth() + 1).padStart(2, "0")}-${String(
    data.getUTCDate(),
  ).padStart(2, "0")}`;
}
