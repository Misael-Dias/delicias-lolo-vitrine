"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Clock3, LoaderCircle, PackageCheck } from "lucide-react";
import PixQrCodeBox from "@/components/PixQrCodeBox";
import {
  alterarPagamentoPendente,
  type FormaPagamentoVitrine,
  type MetodoPagamentoVitrine,
} from "@/lib/pedidos";
import { gerarPayloadPix } from "@/lib/pix";
import type {
  ModalidadeRecebimento,
  Negocio,
  PercentualSinal,
  StatusPagamentoSaldo,
} from "@/types/vitrine";

interface ItemPedidoAcompanhamento {
  produto_nome_snapshot: string;
  variacao_nome_snapshot: string;
  quantidade: number;
  preco_unitario: number;
  opcao_escolhida: string | null;
  detalhes_personalizacao:
    | Array<
        | { grupo: string; opcao: string }
        | { opcao: string; quantidade: number }
      >
    | null;
}

interface PagamentoPedidoAcompanhamento {
  parcela_numero?: number;
  descricao?: string;
  forma_pagamento: string;
  metodo_pagamento: string;
  status: string;
  valor: number;
}

export interface PedidoAcompanhamento {
  id: string;
  codigo_pedido: string;
  cliente_nome: string;
  criado_em: string;
  data_entrega_desejada: string;
  horario_entrega_sugerido: string;
  cliente_endereco: string | null;
  endereco_rua: string | null;
  endereco_numero: string | null;
  endereco_bairro: string | null;
  endereco_cidade: string | null;
  endereco_complemento: string | null;
  cliente_telefone: string;
  status: string;
  status_pagamento: string | null;
  forma_pagamento: FormaPagamentoVitrine;
  metodo_pagamento: MetodoPagamentoVitrine;
  valor_total: number;
  modalidade_recebimento?: ModalidadeRecebimento | null;
  valor_taxa_entrega?: number | null;
  percentual_sinal?: PercentualSinal | null;
  valor_sinal?: number | null;
  valor_saldo?: number | null;
  status_pagamento_saldo?: StatusPagamentoSaldo | null;
  pix_copia_cola: string | null;
  precisa_troco: boolean;
  troco_para: number | null;
  valor_troco: number | null;
  itens_pedido: ItemPedidoAcompanhamento[] | null;
  pedido_pagamentos: PagamentoPedidoAcompanhamento[] | null;
}

interface PedidoAcompanhamentoCardProps {
  pedido: PedidoAcompanhamento;
  negocio: Negocio;
  onAtualizar: () => Promise<void>;
}

const ETAPAS_PEDIDO = [
  "Novo",
  "Confirmado",
  "Em produção",
  "Pronto para entrega",
  "Entregue",
];

const formatarPreco = (valor: number) =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(valor);

function formatarDataHora(valor: string) {
  const data = new Date(valor);
  return Number.isNaN(data.getTime())
    ? valor
    : new Intl.DateTimeFormat("pt-BR", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "America/Sao_Paulo",
      }).format(data);
}

function formatarDataEntrega(valor: string) {
  const data = new Date(`${valor}T12:00:00Z`);
  return Number.isNaN(data.getTime())
    ? valor
    : new Intl.DateTimeFormat("pt-BR", {
        dateStyle: "long",
        timeZone: "UTC",
      }).format(data);
}

function obterEndereco(pedido: PedidoAcompanhamento) {
  if (pedido.cliente_endereco?.trim()) return pedido.cliente_endereco;

  const ruaENumero = [
    pedido.endereco_rua?.trim(),
    pedido.endereco_numero?.trim(),
  ]
    .filter(Boolean)
    .join(", ");
  const bairroECidade = [
    pedido.endereco_bairro?.trim(),
    pedido.endereco_cidade?.trim(),
  ]
    .filter(Boolean)
    .join(", ");
  const complemento = pedido.endereco_complemento?.trim();
  const endereco = [ruaENumero, bairroECidade].filter(Boolean).join(" - ");

  return [endereco, complemento && `(${complemento})`]
    .filter(Boolean)
    .join(" ");
}

function obterSeloPagamento(status: string | null) {
  switch (status) {
    case "Pago":
      return { texto: "🟢 Pago", classe: "bg-emerald-50 text-emerald-800" };
    case "Aguardando validação":
      return {
        texto: "🟠 Aguardando validação",
        classe: "bg-orange-50 text-orange-800",
      };
    case "Aguardando pagamento":
      return {
        texto: "🟡 Aguardando pagamento",
        classe: "bg-amber-50 text-amber-800",
      };
    case "Pendente":
      return { texto: "⚪ Pendente", classe: "bg-stone-100 text-stone-700" };
    case "Cancelado":
      return { texto: "🔴 Cancelado", classe: "bg-red-50 text-red-800" };
    default:
      return {
        texto: status || "Status de pagamento indisponível",
        classe: "bg-stone-100 text-stone-700",
      };
  }
}

function obterFormaPagamento(valor: string): FormaPagamentoVitrine {
  return valor === "Pagar na entrega" ? "Pagar na entrega" : "Pagar no app";
}

function obterMetodoPagamento(valor: string): MetodoPagamentoVitrine {
  if (
    valor === "Pix" ||
    valor === "Pix na entrega" ||
    valor === "Dinheiro na entrega" ||
    valor === "Cartão"
  ) {
    return valor;
  }
  return "Pix";
}

export default function PedidoAcompanhamentoCard({
  pedido,
  negocio,
  onAtualizar,
}: PedidoAcompanhamentoCardProps) {
  const [formaPagamento, setFormaPagamento] = useState(() =>
    obterFormaPagamento(pedido.forma_pagamento),
  );
  const [metodoPagamento, setMetodoPagamento] = useState(() =>
    obterMetodoPagamento(pedido.metodo_pagamento),
  );
  const [precisaTroco, setPrecisaTroco] = useState(pedido.precisa_troco);
  const [trocoPara, setTrocoPara] = useState(
    pedido.troco_para === null ? "" : String(pedido.troco_para),
  );
  const [salvandoPagamento, setSalvandoPagamento] = useState(false);
  const [erroPagamento, setErroPagamento] = useState("");
  const [sucessoPagamento, setSucessoPagamento] = useState("");

  useEffect(() => {
    setFormaPagamento(obterFormaPagamento(pedido.forma_pagamento));
    setMetodoPagamento(obterMetodoPagamento(pedido.metodo_pagamento));
    setPrecisaTroco(pedido.precisa_troco);
    setTrocoPara(pedido.troco_para === null ? "" : String(pedido.troco_para));
  }, [
    pedido.forma_pagamento,
    pedido.metodo_pagamento,
    pedido.precisa_troco,
    pedido.troco_para,
  ]);

  const statusPagamento =
    pedido.status_pagamento ?? pedido.pedido_pagamentos?.[0]?.status ?? null;
  const pagamentoInicial = pedido.pedido_pagamentos?.find(
    (pagamento) => pagamento.parcela_numero === 1,
  );
  const pagamentoSaldo = pedido.pedido_pagamentos?.find(
    (pagamento) => pagamento.parcela_numero === 2,
  );
  const seloPagamento = obterSeloPagamento(statusPagamento);
  const etapaAtual = ETAPAS_PEDIDO.indexOf(pedido.status);
  const pedidoCancelado = pedido.status === "Cancelado";
  const podePagarPedido =
    (pedido.status === "Novo" || pedido.status === "Confirmado") &&
    statusPagamento !== "Pago" &&
    statusPagamento !== "Cancelado";
  const podeAlterarPagamento = podePagarPedido && !pedido.percentual_sinal;
  const pixPendente =
    podePagarPedido &&
    pedido.metodo_pagamento === "Pix" &&
    statusPagamento === "Aguardando pagamento";

  const payloadPix = useMemo(() => {
    if (!pixPendente) return { valor: "", erro: "" };
    if (pedido.pix_copia_cola) {
      return { valor: pedido.pix_copia_cola, erro: "" };
    }

    try {
      return {
        valor: gerarPayloadPix({
          chave: negocio.pix_chave ?? "",
          tipoChave: negocio.pix_tipo_chave ?? "",
          nomeRecebedor: negocio.pix_nome_recebedor ?? negocio.nome,
          cidade: negocio.pix_cidade ?? "Vila Velha",
          valor: pedido.valor_sinal ?? pedido.valor_total,
          txid: pedido.codigo_pedido,
        }),
        erro: "",
      };
    } catch (error) {
      return {
        valor: "",
        erro:
          error instanceof Error
            ? error.message
            : "Não foi possível gerar o código Pix deste pedido.",
      };
    }
  }, [negocio, pedido, pixPendente]);

  async function salvarFormaPagamento() {
    setSalvandoPagamento(true);
    setErroPagamento("");
    setSucessoPagamento("");
    try {
      const pagamentoPix = formaPagamento === "Pagar no app";
      const trocoAtivo =
        !pagamentoPix &&
        metodoPagamento === "Dinheiro na entrega" &&
        precisaTroco;
      const valorTroco = trocoAtivo
        ? Number(trocoPara.replace(",", "."))
        : null;
      const novoPayloadPix = pagamentoPix
        ? gerarPayloadPix({
            chave: negocio.pix_chave ?? "",
            tipoChave: negocio.pix_tipo_chave ?? "",
            nomeRecebedor: negocio.pix_nome_recebedor ?? negocio.nome,
            cidade: negocio.pix_cidade ?? "Vila Velha",
            valor: pedido.valor_sinal ?? pedido.valor_total,
            txid: pedido.codigo_pedido,
          })
        : null;

      await alterarPagamentoPendente({
        pedidoId: pedido.id,
        negocioId: negocio.id,
        valorTotal: pedido.valor_total,
        formaPagamento,
        metodoPagamento: pagamentoPix ? "Pix" : metodoPagamento,
        pixCopiaCola: novoPayloadPix,
        precisaTroco: trocoAtivo,
        trocoPara: valorTroco,
      });
      setSucessoPagamento("Forma de pagamento atualizada.");
      await onAtualizar();
    } catch (error) {
      console.error("Não foi possível atualizar a forma de pagamento.", error);
      setErroPagamento(
        error instanceof Error
          ? error.message
          : "Não foi possível atualizar a forma de pagamento.",
      );
    } finally {
      setSalvandoPagamento(false);
    }
  }

  const endereco = obterEndereco(pedido);
  const trocoCalculado =
    pedido.valor_troco ??
    (pedido.precisa_troco &&
    pedido.troco_para !== null &&
    pedido.troco_para >= pedido.valor_total
      ? Number((pedido.troco_para - pedido.valor_total).toFixed(2))
      : null);

  return (
    <article className="overflow-hidden rounded-3xl border border-[#E9DED0] bg-white shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3 bg-[#FBF5E9] px-4 py-4 sm:px-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#8A766A]">
            Código do pedido
          </p>
          <h2 className="mt-1 text-2xl font-extrabold tracking-wider text-[#5C2D16]">
            {pedido.codigo_pedido}
          </h2>
        </div>
        <div className="flex flex-col items-start gap-2 sm:items-end">
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${seloPagamento.classe}`}
          >
            {seloPagamento.texto}
          </span>
          <span className="inline-flex items-center gap-1.5 text-xs text-[#765D50]">
            <Clock3 size={14} aria-hidden="true" />
            Criado em {formatarDataHora(pedido.criado_em)}
          </span>
        </div>
      </div>

      <div className="space-y-5 p-4 sm:p-5">
        <section aria-label="Andamento do pedido">
          {pedidoCancelado ? (
            <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-bold text-red-800">
              🔴 Pedido cancelado
            </p>
          ) : (
            <>
              <h3 className="text-sm font-bold text-[#2C1810]">
                Andamento do pedido
              </h3>
              <ol className="mt-3 grid grid-cols-5 gap-1">
                {ETAPAS_PEDIDO.map((etapa, indice) => {
                  const concluida = etapaAtual >= indice;
                  return (
                    <li
                      key={etapa}
                      className="flex flex-col items-center text-center"
                      aria-current={etapaAtual === indice ? "step" : undefined}
                    >
                      <span className="flex w-full items-center">
                        {indice > 0 && (
                          <span
                            className={`h-1 flex-1 ${
                              etapaAtual >= indice
                                ? "bg-[#B87A3D]"
                                : "bg-[#E9DED0]"
                            }`}
                          />
                        )}
                        <span
                          className={`grid size-7 shrink-0 place-items-center rounded-full ${
                            concluida
                              ? "bg-[#5C2D16] text-white"
                              : "bg-[#F0E7DB] text-[#8A766A]"
                          }`}
                        >
                          {indice === ETAPAS_PEDIDO.length - 1 ? (
                            <PackageCheck size={15} aria-hidden="true" />
                          ) : (
                            <CheckCircle2 size={15} aria-hidden="true" />
                          )}
                        </span>
                        {indice < ETAPAS_PEDIDO.length - 1 && (
                          <span
                            className={`h-1 flex-1 ${
                              etapaAtual > indice
                                ? "bg-[#B87A3D]"
                                : "bg-[#E9DED0]"
                            }`}
                          />
                        )}
                      </span>
                      <span
                        className={`mt-1.5 text-[10px] leading-tight sm:text-xs ${
                          etapaAtual === indice
                            ? "font-bold text-[#5C2D16]"
                            : "text-[#8A766A]"
                        }`}
                      >
                        {etapa}
                      </span>
                    </li>
                  );
                })}
              </ol>
              {!ETAPAS_PEDIDO.includes(pedido.status) && (
                <p className="mt-2 text-xs text-[#765D50]">
                  Status atual: {pedido.status}
                </p>
              )}
            </>
          )}
        </section>

        <section className="grid gap-3 rounded-2xl border border-[#F0E7DB] p-3 text-sm sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold text-[#8A766A]">
              {pedido.modalidade_recebimento === "Retirada"
                ? "Retirada desejada"
                : "Entrega desejada"}
            </p>
            <p className="mt-1 font-semibold text-[#2C1810]">
              {formatarDataEntrega(pedido.data_entrega_desejada)}
            </p>
            <p className="text-[#765D50]">
              Horário sugerido: {pedido.horario_entrega_sugerido || "A combinar"}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold text-[#8A766A]">
              {pedido.modalidade_recebimento === "Retirada"
                ? "Modalidade"
                : "Endereço de entrega"}
            </p>
            <p className="mt-1 text-[#2C1810]">
              {pedido.modalidade_recebimento === "Retirada"
                ? "Retirada no local"
                : endereco || "Endereço não informado"}
            </p>
            {pedido.modalidade_recebimento === "Entrega" &&
              (pedido.valor_taxa_entrega ?? 0) > 0 && (
                <p className="mt-1 text-xs text-[#765D50]">
                  Taxa de entrega:{" "}
                  {formatarPreco(pedido.valor_taxa_entrega ?? 0)}
                </p>
              )}
          </div>
        </section>

        <section>
          <h3 className="text-sm font-bold text-[#2C1810]">Pagamento</h3>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            <span className={`rounded-full px-3 py-1 text-xs font-bold ${seloPagamento.classe}`}>
              {seloPagamento.texto}
            </span>
            <span className="text-[#765D50]">
              {pedido.forma_pagamento} · {pedido.metodo_pagamento}
            </span>
          </div>
          {pedido.precisa_troco && trocoCalculado !== null && (
            <p className="mt-2 text-sm text-[#765D50]">
              Troco para {formatarPreco(pedido.troco_para ?? 0)}:{" "}
              <strong className="text-[#2C1810]">
                {formatarPreco(trocoCalculado)}
              </strong>
            </p>
          )}
          {pedido.percentual_sinal && (
            <div className="mt-3 rounded-xl bg-[#FBF5E9] p-3 text-sm text-[#765D50]">
              <p>
                Sinal ({pedido.percentual_sinal}%):{" "}
                <strong className="text-[#2C1810]">
                  {formatarPreco(pedido.valor_sinal ?? pedido.valor_total)}
                </strong>
              </p>
              {(pedido.valor_saldo ?? 0) > 0 && (
                <p className="mt-1">
                  Saldo:{" "}
                  <strong className="text-[#2C1810]">
                    {formatarPreco(pedido.valor_saldo ?? 0)}
                  </strong>
                  {pedido.status_pagamento_saldo
                    ? ` · ${pedido.status_pagamento_saldo}`
                    : ""}
                  {pagamentoSaldo
                    ? ` · ${pagamentoSaldo.descricao ?? pagamentoSaldo.metodo_pagamento}`
                    : ""}
                </p>
              )}
            </div>
          )}
        </section>

        <section>
          <h3 className="text-sm font-bold text-[#2C1810]">Itens do pedido</h3>
          <ul className="mt-2 divide-y divide-[#F0E7DB]">
            {(pedido.itens_pedido ?? []).map((item, indice) => (
              <li
                key={`${pedido.id}-${indice}`}
                className="flex items-start justify-between gap-3 py-3 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-[#2C1810]">
                    {item.quantidade} × {item.produto_nome_snapshot} ·{" "}
                    {item.variacao_nome_snapshot}
                  </p>
                  {item.detalhes_personalizacao?.length ? (
                    <ul className="mt-1 space-y-0.5 text-xs text-[#765D50]">
                      {item.detalhes_personalizacao.map((detalhe, detalheIndice) => (
                        <li key={`${detalhe.opcao}-${detalheIndice}`}>
                          {"grupo" in detalhe
                            ? `${detalhe.grupo}: ${detalhe.opcao}`
                            : `${detalhe.opcao}: ${detalhe.quantidade}`}
                        </li>
                      ))}
                    </ul>
                  ) : item.opcao_escolhida ? (
                    <p className="mt-1 text-xs text-[#765D50]">
                      Opção: {item.opcao_escolhida}
                    </p>
                  ) : null}
                </div>
                <span className="shrink-0 font-semibold text-[#5C2D16]">
                  {formatarPreco(item.preco_unitario * item.quantidade)}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex justify-between border-t border-[#E9DED0] pt-3 font-bold">
            <span>Total</span>
            <span className="text-[#5C2D16]">{formatarPreco(pedido.valor_total)}</span>
          </div>
        </section>

        {pixPendente && (
          <section>
            {payloadPix.valor ? (
              <PixQrCodeBox
                pedidoId={pedido.id}
                payloadPix={payloadPix.valor}
                valor={pedido.valor_sinal ?? pedido.valor_total}
                codigoPedido={pedido.codigo_pedido}
                clienteNome={pedido.cliente_nome}
                descricaoPagamento={
                  pagamentoInicial?.descricao ??
                  (pedido.percentual_sinal === 100
                    ? "Pagamento integral"
                    : pedido.percentual_sinal
                      ? `Sinal (${pedido.percentual_sinal}%)`
                      : "Pagamento Pix")
                }
                onConfirmado={onAtualizar}
              />
            ) : (
              <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">
                {payloadPix.erro}
              </p>
            )}
          </section>
        )}

        {podeAlterarPagamento && (
          <section className="rounded-2xl border border-[#E9DED0] bg-[#FFFCF7] p-4">
            <h3 className="text-sm font-bold text-[#2C1810]">
              Alterar forma de pagamento
            </h3>
            <div className="mt-3 space-y-2">
              <label className="flex cursor-pointer items-start gap-2 text-sm">
                <input
                  type="radio"
                  name={`forma-${pedido.id}`}
                  checked={formaPagamento === "Pagar no app"}
                  onChange={() => {
                    setFormaPagamento("Pagar no app");
                    setMetodoPagamento("Pix");
                    setErroPagamento("");
                  }}
                  className="mt-1 accent-[#5C2D16]"
                />
                <span>Pagar agora via Pix</span>
              </label>
              <label className="flex cursor-pointer items-start gap-2 text-sm">
                <input
                  type="radio"
                  name={`forma-${pedido.id}`}
                  checked={formaPagamento === "Pagar na entrega"}
                  onChange={() => {
                    setFormaPagamento("Pagar na entrega");
                    setMetodoPagamento("Pix na entrega");
                    setErroPagamento("");
                  }}
                  className="mt-1 accent-[#5C2D16]"
                />
                <span>Pagar na entrega</span>
              </label>
            </div>

            {formaPagamento === "Pagar na entrega" && (
              <div className="mt-3">
                <label className="block text-sm font-semibold text-[#2C1810]">
                  Método de pagamento
                  <select
                    value={metodoPagamento}
                    onChange={(event) =>
                      setMetodoPagamento(
                        obterMetodoPagamento(event.target.value),
                      )
                    }
                    className="mt-1.5 w-full rounded-xl border border-[#E9DED0] bg-white px-3.5 py-3 text-sm outline-none focus:border-[#B87A3D] focus:ring-2 focus:ring-[#B87A3D]/15"
                  >
                    <option value="Pix na entrega">Pix na entrega</option>
                    <option value="Cartão">Cartão</option>
                    <option value="Dinheiro na entrega">Dinheiro na entrega</option>
                  </select>
                </label>
                {metodoPagamento === "Dinheiro na entrega" && (
                  <div className="mt-3 rounded-xl bg-[#FBF5E9] p-3">
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={precisaTroco}
                        onChange={(event) =>
                          setPrecisaTroco(event.target.checked)
                        }
                        className="size-4 accent-[#5C2D16]"
                      />
                      Preciso de troco
                    </label>
                    {precisaTroco && (
                      <label className="mt-3 block text-sm font-semibold text-[#2C1810]">
                        Troco para quanto?
                        <input
                          required
                          type="number"
                          min={pedido.valor_total}
                          step="0.01"
                          inputMode="decimal"
                          value={trocoPara}
                          onChange={(event) => setTrocoPara(event.target.value)}
                          className="mt-1.5 w-full rounded-xl border border-[#E9DED0] bg-white px-3.5 py-3 text-sm outline-none focus:border-[#B87A3D] focus:ring-2 focus:ring-[#B87A3D]/15"
                        />
                      </label>
                    )}
                  </div>
                )}
              </div>
            )}

            {erroPagamento && (
              <p role="alert" className="mt-3 text-sm text-red-700">
                {erroPagamento}
              </p>
            )}
            {sucessoPagamento && (
              <p role="status" className="mt-3 text-sm text-emerald-800">
                {sucessoPagamento}
              </p>
            )}
            <button
              type="button"
              onClick={salvarFormaPagamento}
              disabled={salvandoPagamento}
              className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#5C2D16] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#744027] disabled:cursor-wait disabled:opacity-70"
            >
              {salvandoPagamento && (
                <LoaderCircle size={16} className="animate-spin" />
              )}
              Atualizar forma de pagamento
            </button>
          </section>
        )}
      </div>
    </article>
  );
}
