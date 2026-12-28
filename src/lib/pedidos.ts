import { gerarPayloadPix } from "@/lib/pix";
import { supabase } from "@/lib/supabase";
import type {
  ItemSacola,
  MetodoPagamentoSaldo,
  ModalidadeRecebimento,
  Negocio,
  PercentualSinal,
  StatusPagamentoSaldo,
} from "@/types/vitrine";

export type FormaPagamentoVitrine = "Pagar no app" | "Pagar na entrega";
export type MetodoPagamentoVitrine =
  | "Pix"
  | "Pix na entrega"
  | "Dinheiro na entrega"
  | "Cartão";

export interface DadosPedidoVitrine {
  negocio: Negocio;
  cliente: {
    nome: string;
    telefone: string;
    rua: string;
    numero: string;
    bairro: string;
    cidade: string;
    complemento: string;
  };
  itens: ItemSacola[];
  formaPagamento: FormaPagamentoVitrine;
  metodoPagamento: MetodoPagamentoVitrine;
  dataEntregaDesejada: string;
  horarioEntregaSugerido: string;
  observacoes: string;
  modalidadeRecebimento: ModalidadeRecebimento;
  percentualSinal: PercentualSinal;
  metodoPagamentoSaldo: MetodoPagamentoSaldo | null;
  precisaTroco: boolean;
  trocoPara: number | null;
}

export interface PedidoRegistrado {
  id: string;
  codigoPedido: string;
  valorTotal: number;
  valorSinal: number;
  valorSaldo: number;
  valorTaxaEntrega: number;
  percentualSinal: PercentualSinal;
  modalidadeRecebimento: ModalidadeRecebimento;
  metodoPagamentoSaldo: MetodoPagamentoSaldo | null;
  formaPagamento: FormaPagamentoVitrine;
  metodoPagamento: MetodoPagamentoVitrine;
  pixCopiaCola: string;
}

interface AtualizarPagamentoPendenteInput {
  pedidoId: string;
  negocioId: string;
  valorTotal: number;
  formaPagamento: FormaPagamentoVitrine;
  metodoPagamento: MetodoPagamentoVitrine;
  pixCopiaCola: string | null;
  precisaTroco: boolean;
  trocoPara: number | null;
}

const FUSO_BRASIL = "America/Sao_Paulo";
const SOMENTE_DIGITOS = /\D/g;

function pagamentoValido(
  formaPagamento: FormaPagamentoVitrine,
  metodoPagamento: MetodoPagamentoVitrine,
) {
  return (
    (formaPagamento === "Pagar no app" && metodoPagamento === "Pix") ||
    (formaPagamento === "Pagar na entrega" &&
      (metodoPagamento === "Pix na entrega" ||
        metodoPagamento === "Dinheiro na entrega" ||
        metodoPagamento === "Cartão"))
  );
}

function dataNoFuso(data: Date) {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: FUSO_BRASIL,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(data);
  const valor = (tipo: string) =>
    partes.find((parte) => parte.type === tipo)?.value ?? "";

  return {
    ano: Number(valor("year")),
    mes: Number(valor("month")),
    dia: Number(valor("day")),
  };
}

function dataLocalString({ ano, mes, dia }: ReturnType<typeof dataNoFuso>) {
  return `${ano}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

function inicioDoDiaNoFuso(data: string) {
  const [ano, mes, dia] = data.split("-").map(Number);
  const horarioUtc = Date.UTC(ano, mes - 1, dia);
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: FUSO_BRASIL,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(horarioUtc));
  const valor = (tipo: string) =>
    Number(partes.find((parte) => parte.type === tipo)?.value ?? 0);
  const horarioComoUtc = Date.UTC(
    valor("year"),
    valor("month") - 1,
    valor("day"),
    valor("hour"),
    valor("minute"),
    valor("second"),
  );
  const diferencaFuso = horarioComoUtc - horarioUtc;

  return new Date(horarioUtc - diferencaFuso);
}

function intervaloDoDia(data: string) {
  const [ano, mes, dia] = data.split("-").map(Number);
  const amanha = new Date(Date.UTC(ano, mes - 1, dia + 1));
  const dataAmanha = `${amanha.getUTCFullYear()}-${String(
    amanha.getUTCMonth() + 1,
  ).padStart(2, "0")}-${String(amanha.getUTCDate()).padStart(2, "0")}`;

  return {
    inicio: inicioDoDiaNoFuso(data).toISOString(),
    fim: inicioDoDiaNoFuso(dataAmanha).toISOString(),
  };
}

function inicialDoNome(nome: string) {
  const semAcentos = nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  return semAcentos.match(/[a-z]/i)?.[0].toUpperCase() ?? "C";
}

export function normalizarTelefone(telefone: string) {
  const digitos = telefone.replace(SOMENTE_DIGITOS, "");
  return /^55\d{10,11}$/.test(digitos) ? digitos.slice(2) : digitos;
}

export function formatarEnderecoPedido(cliente: DadosPedidoVitrine["cliente"]) {
  const ruaENumero = [cliente.rua.trim(), cliente.numero.trim()]
    .filter(Boolean)
    .join(", ");
  const bairro = cliente.bairro.trim();
  const cidade = cliente.cidade.trim();
  const complemento = cliente.complemento.trim();
  const endereco = [
    ruaENumero,
    bairro && `${bairro}${cidade ? `, ${cidade}` : ""}`,
  ]
    .filter(Boolean)
    .join(" - ");

  return [endereco || cidade, complemento && `(${complemento})`]
    .filter(Boolean)
    .join(" ");
}

export async function gerarCodigoPedido(
  negocioId: string,
  clienteNome: string,
  clienteTelefone: string,
) {
  const hoje = dataNoFuso(new Date());
  const data = dataLocalString(hoje);
  const dataCodigo = `${String(hoje.dia).padStart(2, "0")}${String(
    hoje.mes,
  ).padStart(2, "0")}${String(hoje.ano).slice(-2)}`;
  const { inicio, fim } = intervaloDoDia(data);
  const { data: pedidosDoDia, error } = await supabase
    .from("pedidos")
    .select("codigo_pedido")
    .eq("negocio_id", negocioId)
    .gte("criado_em", inicio)
    .lt("criado_em", fim);

  if (error) {
    throw new Error(`Não foi possível gerar o código do pedido: ${error.message}`);
  }

  const expressao = new RegExp(`^[A-Z](\\d+)${dataCodigo}\\d{2}$`);
  const maiorSequencial = (pedidosDoDia ?? []).reduce(
    (maior, pedido) => {
      const correspondencia = expressao.exec(pedido.codigo_pedido ?? "");
      return correspondencia
        ? Math.max(maior, Number(correspondencia[1]))
        : maior;
    },
    0,
  );
  const telefone = normalizarTelefone(clienteTelefone);
  const telefoneFinal = telefone.slice(-2).padStart(2, "0");
  let sequencial = maiorSequencial + 1;

  while (true) {
    const codigoPedido = `${inicialDoNome(clienteNome)}${String(
      sequencial,
    ).padStart(3, "0")}${dataCodigo}${telefoneFinal}`;
    const { data: existente, error: erroCodigo } = await supabase
      .from("pedidos")
      .select("id")
      .eq("codigo_pedido", codigoPedido)
      .maybeSingle();

    if (erroCodigo) {
      throw new Error(`Não foi possível validar o código do pedido: ${erroCodigo.message}`);
    }
    if (!existente) return codigoPedido;
    sequencial += 1;
  }
}

export async function registrarPedidoVitrine(
  dados: DadosPedidoVitrine,
): Promise<PedidoRegistrado> {
  if (dados.itens.length === 0) {
    throw new Error("Adicione ao menos um produto antes de finalizar o pedido.");
  }

  const telefone = normalizarTelefone(dados.cliente.telefone);
  if (!/^\d{10,11}$/.test(telefone)) {
    throw new Error("Informe um telefone com DDD e 10 ou 11 dígitos.");
  }
  if (
    dados.itens.some(
      (item) =>
        !Number.isInteger(item.quantidade) ||
        item.quantidade < 1 ||
        !Number.isFinite(item.precoUnitario) ||
        item.precoUnitario < 0,
    )
  ) {
    throw new Error("A sacola contém uma quantidade ou preço inválido.");
  }
  if (!pagamentoValido(dados.formaPagamento, dados.metodoPagamento)) {
    throw new Error("A forma e o método de pagamento selecionados são incompatíveis.");
  }
  if (
    dados.modalidadeRecebimento === "Retirada" &&
    dados.percentualSinal === 50 &&
    !dados.metodoPagamentoSaldo
  ) {
    throw new Error("Selecione como deseja pagar o saldo na retirada.");
  }

  const valorTaxaEntrega =
    dados.modalidadeRecebimento === "Entrega"
      ? dados.negocio.taxa_entrega_padrao ?? 0
      : 0;
  if (!Number.isFinite(valorTaxaEntrega) || valorTaxaEntrega < 0) {
    throw new Error("A taxa de entrega configurada é inválida.");
  }
  const valorTotal = Number(
    (
      dados.itens.reduce(
        (soma, item) => soma + item.precoUnitario * item.quantidade,
        0,
      ) + valorTaxaEntrega
    ).toFixed(2),
  );
  const valorSinal =
    dados.percentualSinal === 50
      ? Number((valorTotal * 0.5).toFixed(2))
      : valorTotal;
  const valorSaldo = Number((valorTotal - valorSinal).toFixed(2));
  const statusPagamentoSaldo: StatusPagamentoSaldo =
    dados.percentualSinal === 100 ? "Não aplicável" : "Pendente";
  const precisaTroco =
    dados.metodoPagamentoSaldo === "Dinheiro na retirada" &&
    dados.precisaTroco;
  const trocoPara = precisaTroco ? dados.trocoPara : null;
  if (precisaTroco && (!trocoPara || trocoPara < valorSaldo)) {
    throw new Error("O valor para troco precisa ser igual ou maior que o saldo.");
  }

  const endereco =
    dados.modalidadeRecebimento === "Entrega"
      ? formatarEnderecoPedido(dados.cliente)
      : "";
  const dadosCliente = {
    negocio_id: dados.negocio.id,
    telefone,
    nome: dados.cliente.nome.trim(),
    rua: dados.cliente.rua.trim(),
    numero: dados.cliente.numero.trim(),
    bairro: dados.cliente.bairro.trim(),
    cidade: dados.cliente.cidade.trim(),
    complemento: dados.cliente.complemento.trim() || null,
    endereco_padrao: endereco,
  };
  let clienteSalvoId: string | null = null;

  if (dados.modalidadeRecebimento === "Retirada") {
    const { data: clienteExistente, error: erroBuscaCliente } = await supabase
      .from("clientes")
      .select("id")
      .eq("negocio_id", dados.negocio.id)
      .eq("telefone", telefone)
      .maybeSingle();
    if (erroBuscaCliente) {
      throw new Error(
        `Não foi possível consultar o cadastro do cliente: ${erroBuscaCliente.message}`,
      );
    }

    if (clienteExistente?.id) {
      const { data: clienteAtualizado, error: erroAtualizacaoCliente } =
        await supabase
          .from("clientes")
          .update({ nome: dados.cliente.nome.trim() })
          .eq("id", clienteExistente.id)
          .select("id")
          .single();
      if (erroAtualizacaoCliente) {
        throw new Error(
          `Não foi possível atualizar o cadastro do cliente: ${erroAtualizacaoCliente.message}`,
        );
      }
      clienteSalvoId = clienteAtualizado?.id ?? null;
    }
  }

  if (!clienteSalvoId) {
    const { data: clienteSalvo, error: erroCliente } = await supabase
      .from("clientes")
      .upsert(dadosCliente, { onConflict: "negocio_id,telefone" })
      .select("id")
      .single();
    if (erroCliente) {
      throw new Error(
        `Não foi possível salvar os dados do cliente: ${erroCliente.message}`,
      );
    }
    clienteSalvoId = clienteSalvo?.id ?? null;
  }

  if (!clienteSalvoId) {
    throw new Error("O Supabase não retornou o cadastro do cliente.");
  }

  const statusPagamento =
    dados.formaPagamento === "Pagar no app"
      ? "Aguardando pagamento"
      : "Pendente";
  const trocoCalculado =
    precisaTroco && trocoPara !== null
      ? Number((trocoPara - valorSaldo).toFixed(2))
      : null;

  let pedidoCriado: { id: string; codigo_pedido: string } | null = null;
  let pixCopiaCola = "";
  for (let tentativa = 0; tentativa < 5; tentativa += 1) {
    const codigoPedido = await gerarCodigoPedido(
      dados.negocio.id,
      dados.cliente.nome,
      telefone,
    );
    pixCopiaCola = gerarPayloadPix({
      chave: dados.negocio.pix_chave ?? "",
      tipoChave: dados.negocio.pix_tipo_chave ?? "",
      nomeRecebedor: dados.negocio.pix_nome_recebedor ?? dados.negocio.nome,
      cidade: dados.negocio.pix_cidade ?? "Vila Velha",
      valor: valorSinal,
      txid: codigoPedido,
    });
    const { data, error } = await supabase
      .from("pedidos")
      .insert({
        negocio_id: dados.negocio.id,
        codigo_pedido: codigoPedido,
        cliente_id: clienteSalvoId,
        cliente_nome: dados.cliente.nome.trim(),
        cliente_telefone: telefone,
        status: "Novo",
        forma_pagamento: dados.formaPagamento,
        metodo_pagamento: dados.metodoPagamento,
        status_pagamento: statusPagamento,
        valor_total: valorTotal,
        modalidade_recebimento: dados.modalidadeRecebimento,
        valor_taxa_entrega: valorTaxaEntrega,
        percentual_sinal: dados.percentualSinal,
        valor_sinal: valorSinal,
        valor_saldo: valorSaldo,
        status_pagamento_saldo: statusPagamentoSaldo,
        endereco_rua:
          dados.modalidadeRecebimento === "Entrega"
            ? dados.cliente.rua.trim()
            : null,
        endereco_numero:
          dados.modalidadeRecebimento === "Entrega"
            ? dados.cliente.numero.trim()
            : null,
        endereco_bairro:
          dados.modalidadeRecebimento === "Entrega"
            ? dados.cliente.bairro.trim()
            : null,
        endereco_cidade:
          dados.modalidadeRecebimento === "Entrega"
            ? dados.cliente.cidade.trim()
            : null,
        endereco_complemento:
          dados.modalidadeRecebimento === "Entrega"
            ? dados.cliente.complemento.trim() || null
            : null,
        cliente_endereco: endereco || null,
        data_entrega_desejada: dados.dataEntregaDesejada,
        horario_entrega_sugerido: dados.horarioEntregaSugerido.trim(),
        observacoes: dados.observacoes.trim() || null,
        pix_copia_cola: pixCopiaCola || null,
        precisa_troco: precisaTroco,
        troco_para: trocoPara,
        valor_troco: trocoCalculado,
      })
      .select("id, codigo_pedido")
      .single();

    if (!error) {
      pedidoCriado = data;
      break;
    }
    if (
      error.code !== "23505" ||
      !error.message.toLowerCase().includes("codigo_pedido")
    ) {
      throw new Error(`Não foi possível registrar o pedido: ${error.message}`);
    }
  }

  if (!pedidoCriado) {
    throw new Error("Não foi possível reservar um código único para o pedido. Tente novamente.");
  }

  const itensPedido = dados.itens.map((item) => ({
    pedido_id: pedidoCriado.id,
    produto_id: item.produto.id,
    variacao_id: item.variacao.id,
    quantidade: item.quantidade,
    produto_nome_snapshot: item.produto.nome,
    variacao_nome_snapshot: item.variacao.nome,
    opcao_escolhida: item.detalhesPersonalizacao?.some(
      (detalhe) => "grupo" in detalhe,
    )
      ? item.opcaoEscolhida
      : item.detalhesPersonalizacao?.length
        ? item.detalhesPersonalizacao
            .map((detalhe) =>
              "quantidade" in detalhe
                ? `${detalhe.opcao}: ${detalhe.quantidade}`
                : `${detalhe.grupo}: ${detalhe.opcao}`,
            )
            .join(", ")
        : item.opcaoEscolhida,
    detalhes_personalizacao: item.detalhesPersonalizacao ?? [],
    preco_unitario: item.precoUnitario,
  }));
  const { error: erroItens } = await supabase
    .from("itens_pedido")
    .insert(itensPedido);

  if (erroItens) {
    throw new Error(`O pedido foi criado, mas os itens não foram salvos: ${erroItens.message}`);
  }

  const { error: erroPagamento } = await supabase
    .from("pedido_pagamentos")
    .insert([
      {
        negocio_id: dados.negocio.id,
        pedido_id: pedidoCriado.id,
        parcela_numero: 1,
        descricao:
          dados.percentualSinal === 50 ? "Sinal (50%)" : "Pagamento integral",
        forma_pagamento: dados.formaPagamento,
        metodo_pagamento: dados.metodoPagamento,
        valor: valorSinal,
        status: statusPagamento,
      },
      ...(valorSaldo > 0
        ? [
            {
              negocio_id: dados.negocio.id,
              pedido_id: pedidoCriado.id,
              parcela_numero: 2,
              descricao:
                dados.modalidadeRecebimento === "Entrega"
                  ? "Saldo via Pix quando o pedido estiver pronto"
                  : `Saldo na retirada — ${dados.metodoPagamentoSaldo ?? "Pix"}`,
              forma_pagamento:
                dados.modalidadeRecebimento === "Entrega"
                  ? "Pagar no app"
                  : "Pagar na entrega",
              metodo_pagamento:
                dados.modalidadeRecebimento === "Entrega"
                  ? "Pix"
                  : dados.metodoPagamentoSaldo === "Dinheiro na retirada"
                    ? "Dinheiro na entrega"
                    : dados.metodoPagamentoSaldo,
              valor: valorSaldo,
              status: "Pendente",
            },
          ]
        : []),
    ]);

  if (erroPagamento) {
    throw new Error(
      `O pedido e os itens foram salvos, mas o pagamento inicial não foi registrado: ${erroPagamento.message}`,
    );
  }

  return {
    id: pedidoCriado.id,
    codigoPedido: pedidoCriado.codigo_pedido,
    valorTotal,
    valorSinal,
    valorSaldo,
    valorTaxaEntrega,
    percentualSinal: dados.percentualSinal,
    modalidadeRecebimento: dados.modalidadeRecebimento,
    metodoPagamentoSaldo: dados.metodoPagamentoSaldo,
    formaPagamento: dados.formaPagamento,
    metodoPagamento: dados.metodoPagamento,
    pixCopiaCola,
  };
}

export async function alterarPagamentoPendente({
  pedidoId,
  negocioId,
  valorTotal,
  formaPagamento,
  metodoPagamento,
  pixCopiaCola,
  precisaTroco,
  trocoPara,
}: AtualizarPagamentoPendenteInput) {
  if (!pagamentoValido(formaPagamento, metodoPagamento)) {
    throw new Error("A forma e o método de pagamento selecionados são incompatíveis.");
  }
  if (metodoPagamento === "Pix" && !pixCopiaCola?.trim()) {
    throw new Error("Gere o código Pix antes de atualizar a forma de pagamento.");
  }

  const precisaTrocoCalculado =
    metodoPagamento === "Dinheiro na entrega" && precisaTroco;
  if (
    precisaTrocoCalculado &&
    (trocoPara === null ||
      !Number.isFinite(trocoPara) ||
      trocoPara < valorTotal)
  ) {
    throw new Error("O valor para troco precisa ser igual ou maior que o pedido.");
  }

  const trocoCalculado =
    precisaTrocoCalculado && trocoPara !== null
      ? Number((trocoPara - valorTotal).toFixed(2))
      : null;
  const statusPagamento =
    formaPagamento === "Pagar no app"
      ? "Aguardando pagamento"
      : "Pendente";
  const { data: pedido, error: erroPedido } = await supabase
    .from("pedidos")
    .update({
      forma_pagamento: formaPagamento,
      metodo_pagamento: metodoPagamento,
      status_pagamento: statusPagamento,
      pix_copia_cola: metodoPagamento === "Pix" ? pixCopiaCola : null,
      precisa_troco: precisaTrocoCalculado,
      troco_para: precisaTrocoCalculado ? trocoPara : null,
      valor_troco: trocoCalculado,
    })
    .eq("id", pedidoId)
    .eq("negocio_id", negocioId)
    .in("status", ["Novo", "Confirmado"])
    .neq("status_pagamento", "Pago")
    .neq("status_pagamento", "Cancelado")
    .select("id")
    .maybeSingle();

  if (erroPedido) {
    throw new Error(`Não foi possível atualizar o pagamento do pedido: ${erroPedido.message}`);
  }
  if (!pedido?.id) {
    throw new Error("Este pedido não está mais disponível para alteração de pagamento.");
  }

  const { data: pagamentos, error: erroPagamento } = await supabase
    .from("pedido_pagamentos")
    .update({
      forma_pagamento: formaPagamento,
      metodo_pagamento: metodoPagamento,
      status: statusPagamento,
    })
    .eq("pedido_id", pedidoId)
    .eq("negocio_id", negocioId)
    .select("id");

  if (erroPagamento) {
    throw new Error(
      `O pedido foi atualizado, mas o registro do pagamento não foi atualizado: ${erroPagamento.message}`,
    );
  }
  if (!pagamentos?.length) {
    throw new Error("O pedido foi atualizado, mas nenhum pagamento relacionado foi encontrado.");
  }
}

export async function confirmarPixPeloCliente(pedidoId: string) {
  if (!pedidoId.trim()) {
    throw new Error("O identificador do pedido é obrigatório.");
  }

  const { data: pedido, error: erroPedido } = await supabase
    .from("pedidos")
    .update({
      cliente_confirmou_pagamento: true,
      data_confirmacao_pagamento: new Date().toISOString(),
      status_pagamento: "Aguardando validação",
    })
    .eq("id", pedidoId)
    .select("id")
    .single();

  if (erroPedido) {
    throw new Error(`Não foi possível confirmar o Pix do pedido: ${erroPedido.message}`);
  }
  if (!pedido?.id) {
    throw new Error("Pedido não encontrado para confirmação do Pix.");
  }

  const { data: pagamentos, error: erroPagamento } = await supabase
    .from("pedido_pagamentos")
    .update({ status: "Aguardando validação" })
    .eq("pedido_id", pedidoId)
    .eq("parcela_numero", 1)
    .select("id");

  if (erroPagamento) {
    throw new Error(
      `O pedido foi atualizado, mas o pagamento não foi marcado para validação: ${erroPagamento.message}`,
    );
  }
  if (!pagamentos?.length) {
    throw new Error("O pedido não possui pagamento inicial para confirmar.");
  }
}
