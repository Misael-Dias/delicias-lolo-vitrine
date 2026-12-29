interface ItemPedidoNotificacao {
  produto: string;
  variacao: string;
  sabor_recheio: string | null;
  quantidade: number;
}

interface PedidoNotificacao {
  tipo_notificacao?: "novo_pedido";
  codigo_pedido: string;
  cliente_nome: string;
  cliente_telefone: string;
  modalidade_recebimento: "Entrega" | "Retirada";
  cliente_endereco: string | null;
  data_entrega_desejada: string;
  horario_entrega_desejado?: string | null;
  itens: ItemPedidoNotificacao[];
  valor_total: number;
  valor_taxa_entrega: number;
  percentual_sinal: 50 | 100;
  valor_sinal: number;
  valor_saldo: number;
  observacoes: string | null;
}

interface PagamentoInformadoNotificacao {
  tipo_notificacao: "pagamento_informado";
  codigo_pedido: string;
  cliente_nome: string;
  descricao_pagamento: string;
  valor_informado: number;
}

type NotificacaoPedido = PedidoNotificacao | PagamentoInformadoNotificacao;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isItemPedidoNotificacao(
  value: unknown,
): value is ItemPedidoNotificacao {
  if (!isRecord(value)) return false;
  return (
    typeof value.produto === "string" &&
    typeof value.variacao === "string" &&
    (typeof value.sabor_recheio === "string" ||
      value.sabor_recheio === null) &&
    typeof value.quantidade === "number" &&
    Number.isFinite(value.quantidade)
  );
}

function isPedidoNotificacao(value: unknown): value is PedidoNotificacao {
  if (!isRecord(value)) return false;
  return (
    (value.tipo_notificacao === undefined ||
      value.tipo_notificacao === "novo_pedido") &&
    typeof value.codigo_pedido === "string" &&
    typeof value.cliente_nome === "string" &&
    typeof value.cliente_telefone === "string" &&
    (value.modalidade_recebimento === "Entrega" ||
      value.modalidade_recebimento === "Retirada") &&
    (typeof value.cliente_endereco === "string" ||
      value.cliente_endereco === null) &&
    typeof value.data_entrega_desejada === "string" &&
    (value.horario_entrega_desejado === undefined ||
      typeof value.horario_entrega_desejado === "string" ||
      value.horario_entrega_desejado === null) &&
    Array.isArray(value.itens) &&
    value.itens.every(isItemPedidoNotificacao) &&
    typeof value.valor_total === "number" &&
    Number.isFinite(value.valor_total) &&
    typeof value.valor_taxa_entrega === "number" &&
    Number.isFinite(value.valor_taxa_entrega) &&
    (value.percentual_sinal === 50 || value.percentual_sinal === 100) &&
    typeof value.valor_sinal === "number" &&
    Number.isFinite(value.valor_sinal) &&
    typeof value.valor_saldo === "number" &&
    Number.isFinite(value.valor_saldo) &&
    (typeof value.observacoes === "string" || value.observacoes === null)
  );
}

function isPagamentoInformadoNotificacao(
  value: unknown,
): value is PagamentoInformadoNotificacao {
  return (
    isRecord(value) &&
    value.tipo_notificacao === "pagamento_informado" &&
    typeof value.codigo_pedido === "string" &&
    typeof value.cliente_nome === "string" &&
    typeof value.descricao_pagamento === "string" &&
    typeof value.valor_informado === "number" &&
    Number.isFinite(value.valor_informado)
  );
}

function isNotificacaoPedido(value: unknown): value is NotificacaoPedido {
  return (
    isPedidoNotificacao(value) || isPagamentoInformadoNotificacao(value)
  );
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

function formatarPreco(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

function formatarDataDesejada(value: string) {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return partes ? `${partes[3]}/${partes[2]}/${partes[1]}` : value;
}

function montarMensagemPedido(pedido: PedidoNotificacao) {
  const itens = pedido.itens
    .map((item) => {
      const personalizacao = item.sabor_recheio
        ? ` — ${escaparHtml(item.sabor_recheio)}`
        : "";
      return `• ${item.quantidade}× ${escaparHtml(item.produto)} (${escaparHtml(item.variacao)})${personalizacao}`;
    })
    .join("\n");

  return [
    `<b>📦 Novo pedido ${escaparHtml(pedido.codigo_pedido)}</b>`,
    `👤 <b>Cliente:</b> ${escaparHtml(pedido.cliente_nome)}`,
    `📞 <b>Telefone:</b> ${escaparHtml(pedido.cliente_telefone)}`,
    `🚚 <b>Recebimento:</b> ${escaparHtml(pedido.modalidade_recebimento)}`,
    `📍 <b>Endereço:</b> ${escaparHtml(pedido.cliente_endereco ?? "Retirada no local")}`,
    `📅 <b>Data desejada:</b> ${escaparHtml(formatarDataDesejada(pedido.data_entrega_desejada))}`,
    ...(pedido.horario_entrega_desejado
      ? [`🕒 <b>Horário desejado:</b> ${escaparHtml(pedido.horario_entrega_desejado)}`]
      : []),
    `🧾 <b>Itens:</b>\n${itens}`,
    `💰 <b>Total:</b> ${formatarPreco(pedido.valor_total)}`,
    `🛵 <b>Taxa de entrega:</b> ${formatarPreco(pedido.valor_taxa_entrega)}`,
    `💳 <b>Sinal (${pedido.percentual_sinal}%):</b> ${formatarPreco(pedido.valor_sinal)}`,
    `💵 <b>Saldo:</b> ${formatarPreco(pedido.valor_saldo)}`,
    `📝 <b>Observações:</b> ${escaparHtml(pedido.observacoes ?? "Nenhuma")}`,
  ].join("\n");
}

function montarMensagemPagamento(pagamento: PagamentoInformadoNotificacao) {
  return [
    "💰 <b>Pagamento informado — Validar!</b>",
    `📦 Pedido: ${escaparHtml(pagamento.codigo_pedido)}`,
    `👤 Cliente: ${escaparHtml(pagamento.cliente_nome)}`,
    `💵 Tipo: ${escaparHtml(pagamento.descricao_pagamento)} (${formatarPreco(pagamento.valor_informado)})`,
    "Acesse o Painel Admin para confirmar.",
  ].join("\n");
}

export async function POST(request: Request) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) {
    return Response.json(
      { ok: false, motivo: "Telegram não configurado" },
      { status: 200 },
    );
  }

  try {
    const payload: unknown = await request.json();
    if (!isNotificacaoPedido(payload)) {
      throw new Error("Dados do pedido inválidos para notificação.");
    }
    const mensagem =
      payload.tipo_notificacao === "pagamento_informado"
        ? montarMensagemPagamento(payload)
        : montarMensagemPedido(payload);

    const response = await fetch(
      `https://api.telegram.org/bot${token}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: mensagem,
          parse_mode: "HTML",
        }),
      },
    );
    if (!response.ok) {
      throw new Error(`Telegram retornou HTTP ${response.status}.`);
    }

    const result: unknown = await response.json();
    if (!isRecord(result) || result.ok !== true) {
      throw new Error("Telegram não confirmou o envio da notificação.");
    }

    return Response.json({ ok: true });
  } catch (error) {
    console.error("Não foi possível enviar a notificação do pedido via Telegram.", error);
    return Response.json({ ok: false }, { status: 200 });
  }
}
