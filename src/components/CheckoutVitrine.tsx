"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  LoaderCircle,
  MapPin,
  ShoppingBag,
} from "lucide-react";
import PixQrCodeBox from "@/components/PixQrCodeBox";
import { useSacola } from "@/context/SacolaContext";
import {
  normalizarTelefone,
  registrarPedidoVitrine,
  type FormaPagamentoVitrine,
  type MetodoPagamentoVitrine,
  type PedidoRegistrado,
} from "@/lib/pedidos";
import { supabase } from "@/lib/supabase";
import type { Negocio } from "@/types/vitrine";

interface DadosFormulario {
  nome: string;
  telefone: string;
  rua: string;
  numero: string;
  bairro: string;
  cidade: string;
  complemento: string;
  dataEntrega: string;
  horarioEntrega: string;
  observacoes: string;
}

const campoClass =
  "mt-1.5 w-full rounded-xl border border-[#E9DED0] bg-white px-3.5 py-3 text-sm text-[#2C1810] outline-none transition placeholder:text-[#AA9A8F] focus:border-[#B87A3D] focus:ring-2 focus:ring-[#B87A3D]/15";

const formatarPreco = (valor: number) =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(valor);

function dataAmanhaSaoPaulo() {
  const hoje = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const valor = (tipo: string) =>
    Number(hoje.find((parte) => parte.type === tipo)?.value ?? 0);
  const amanha = new Date(Date.UTC(valor("year"), valor("month") - 1, valor("day") + 1));

  return `${amanha.getUTCFullYear()}-${String(
    amanha.getUTCMonth() + 1,
  ).padStart(2, "0")}-${String(amanha.getUTCDate()).padStart(2, "0")}`;
}

function parseValor(valor: string) {
  const numero = Number(valor.replace(",", "."));
  return Number.isFinite(numero) ? numero : 0;
}

export default function CheckoutVitrine({ negocio }: { negocio: Negocio }) {
  const { itens, totalItens, valorTotal, limparSacola } = useSacola();
  const [dados, setDados] = useState<DadosFormulario>(() => ({
    nome: "",
    telefone: "",
    rua: "",
    numero: "",
    bairro: "",
    cidade: "Vila Velha",
    complemento: "",
    dataEntrega: dataAmanhaSaoPaulo(),
    horarioEntrega: "14:30",
    observacoes: "",
  }));
  const [formaPagamento, setFormaPagamento] =
    useState<FormaPagamentoVitrine>("Pagar no app");
  const [metodoPagamento, setMetodoPagamento] =
    useState<MetodoPagamentoVitrine>("Pix");
  const [precisaTroco, setPrecisaTroco] = useState(false);
  const [trocoPara, setTrocoPara] = useState("");
  const [mensagemCliente, setMensagemCliente] = useState("");
  const [buscandoCliente, setBuscandoCliente] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const [pedido, setPedido] = useState<PedidoRegistrado | null>(null);

  function atualizar<K extends keyof DadosFormulario>(
    campo: K,
    valor: DadosFormulario[K],
  ) {
    setDados((atuais) => ({ ...atuais, [campo]: valor }));
  }

  async function buscarClienteSalvo() {
    const telefone = normalizarTelefone(dados.telefone);
    if (!/^\d{10,11}$/.test(telefone)) return;

    setBuscandoCliente(true);
    setMensagemCliente("");
    try {
      const { data, error: erroBusca } = await supabase
        .from("clientes")
        .select("nome, rua, numero, bairro, cidade, complemento")
        .eq("negocio_id", negocio.id)
        .eq("telefone", telefone)
        .maybeSingle();

      if (erroBusca) {
        throw new Error(erroBusca.message);
      }
      if (!data) {
        setMensagemCliente("Ainda não encontramos um cadastro para este telefone.");
        return;
      }

      setDados((atuais) => ({
        ...atuais,
        nome: data.nome ?? atuais.nome,
        rua: data.rua ?? atuais.rua,
        numero: data.numero ?? atuais.numero,
        bairro: data.bairro ?? atuais.bairro,
        cidade: data.cidade ?? atuais.cidade,
        complemento: data.complemento ?? atuais.complemento,
      }));
      setMensagemCliente("Encontramos seu cadastro e preenchemos os dados salvos.");
    } catch (error) {
      console.error("Não foi possível consultar o cadastro do cliente.", error);
      setMensagemCliente(
        "Não foi possível buscar seu cadastro agora. Você pode preencher os dados manualmente.",
      );
    } finally {
      setBuscandoCliente(false);
    }
  }

  function selecionarFormaPagamento(forma: FormaPagamentoVitrine) {
    setFormaPagamento(forma);
    setMetodoPagamento(forma === "Pagar no app" ? "Pix" : "Pix na entrega");
    setErro("");
  }

  async function finalizarPedido(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (itens.length === 0) {
      setErro("Sua sacola está vazia. Volte ao cardápio para escolher seus doces.");
      return;
    }

    const valorTroco = precisaTroco ? parseValor(trocoPara) : null;
    if (
      metodoPagamento === "Dinheiro na entrega" &&
      precisaTroco &&
      (valorTroco === null || valorTroco < valorTotal)
    ) {
      setErro("Informe um valor para troco igual ou maior que o total do pedido.");
      return;
    }

    setEnviando(true);
    setErro("");
    try {
      const pedidoCriado = await registrarPedidoVitrine({
        negocio,
        cliente: {
          ...dados,
          telefone: normalizarTelefone(dados.telefone),
        },
        itens,
        formaPagamento,
        metodoPagamento,
        dataEntregaDesejada: dados.dataEntrega,
        horarioEntregaSugerido: dados.horarioEntrega,
        observacoes: dados.observacoes,
        precisaTroco,
        trocoPara: valorTroco,
      });

      setPedido(pedidoCriado);
      limparSacola();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) {
      console.error("Não foi possível finalizar o pedido.", error);
      setErro(
        error instanceof Error
          ? error.message
          : "Não foi possível finalizar seu pedido. Tente novamente.",
      );
    } finally {
      setEnviando(false);
    }
  }

  if (pedido) {
    return (
      <main className="min-h-screen px-4 pb-8 pt-7">
        <div className="mb-5 text-center">
          <CheckCircle2
            size={50}
            className="mx-auto text-emerald-700"
            aria-hidden="true"
          />
          <p className="mt-3 text-xs font-bold uppercase tracking-[0.16em] text-[#B87A3D]">
            Pedido recebido
          </p>
          <h1 className="mt-1 text-2xl font-bold">Obrigada pelo pedido!</h1>
          <p className="mt-2 text-sm text-[#765D50]">
            A loja recebeu seus dados e vai acompanhar a encomenda.
          </p>
        </div>

        <div className="mb-5 rounded-3xl bg-[#5C2D16] px-5 py-5 text-center text-white shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/75">
            Código do Pedido
          </p>
          <p className="mt-1 text-3xl font-extrabold tracking-widest">
            {pedido.codigoPedido}
          </p>
          <p className="mt-2 text-sm text-white/80">
            Total: {formatarPreco(pedido.valorTotal)}
          </p>
        </div>

        {pedido.metodoPagamento === "Pix" && pedido.pixCopiaCola && (
          <div className="mb-5">
            <PixQrCodeBox
              pedidoId={pedido.id}
              payloadPix={pedido.pixCopiaCola}
              valor={pedido.valorTotal}
            />
          </div>
        )}

        {pedido.metodoPagamento !== "Pix" && (
          <div className="mb-5 rounded-2xl bg-white p-4 text-sm text-[#765D50]">
            Pagamento combinado:{" "}
            <strong className="text-[#5C2D16]">
              {pedido.metodoPagamento}
            </strong>
          </div>
        )}

        <div className="space-y-3">
          <Link
            href="/meus-pedidos"
            className="block rounded-xl bg-[#5C2D16] px-4 py-3.5 text-center font-semibold text-white transition hover:bg-[#744027]"
          >
            Acompanhar meu pedido
          </Link>
          <Link
            href="/"
            className="block rounded-xl border border-[#5C2D16] px-4 py-3 text-center font-semibold text-[#5C2D16] transition hover:bg-white"
          >
            Voltar ao cardápio
          </Link>
        </div>
      </main>
    );
  }

  if (totalItens === 0) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
        <ShoppingBag size={42} className="text-[#B87A3D]" aria-hidden="true" />
        <h1 className="mt-4 text-xl font-bold">Sua sacola está vazia</h1>
        <p className="mt-2 text-sm text-[#765D50]">
          Escolha seus doces favoritos antes de continuar para a entrega.
        </p>
        <Link
          href="/"
          className="mt-5 rounded-xl bg-[#5C2D16] px-5 py-3 font-semibold text-white"
        >
          Voltar ao cardápio
        </Link>
      </main>
    );
  }

  return (
    <main className="min-h-screen px-4 pb-8 pt-5">
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-sm font-semibold text-[#765D50] hover:text-[#5C2D16]"
      >
        <ArrowLeft size={17} aria-hidden="true" />
        Voltar ao cardápio
      </Link>

      <header className="mb-5 mt-5">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#B87A3D]">
          Quase lá
        </p>
        <h1 className="mt-1 text-2xl font-bold">Finalizar pedido</h1>
      </header>

      <form onSubmit={finalizarPedido} className="space-y-5">
        <section className="rounded-3xl bg-white p-4 shadow-sm">
          <h2 className="text-lg font-bold">Seus dados</h2>
          <label className="mt-4 block text-sm font-semibold">
            Nome completo*
            <input
              required
              autoComplete="name"
              value={dados.nome}
              onChange={(event) => atualizar("nome", event.target.value)}
              className={campoClass}
              placeholder="Como podemos chamar você?"
            />
          </label>
          <label className="mt-3 block text-sm font-semibold">
            Telefone com DDD*
            <input
              required
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={dados.telefone}
              onChange={(event) => atualizar("telefone", event.target.value)}
              onBlur={buscarClienteSalvo}
              className={campoClass}
              placeholder="(27) 99999-9999"
            />
          </label>
          {mensagemCliente && (
            <p aria-live="polite" className="mt-2 text-xs text-[#765D50]">
              {buscandoCliente ? "Buscando cadastro..." : mensagemCliente}
            </p>
          )}
          {buscandoCliente && (
            <p className="mt-2 inline-flex items-center gap-2 text-xs text-[#765D50]">
              <LoaderCircle size={14} className="animate-spin" />
              Buscando cadastro...
            </p>
          )}
        </section>

        <section className="rounded-3xl bg-white p-4 shadow-sm">
          <h2 className="inline-flex items-center gap-2 text-lg font-bold">
            <MapPin size={18} className="text-[#B87A3D]" aria-hidden="true" />
            Endereço de entrega
          </h2>
          <label className="mt-4 block text-sm font-semibold">
            Rua / Logradouro*
            <input
              required
              autoComplete="address-line1"
              value={dados.rua}
              onChange={(event) => atualizar("rua", event.target.value)}
              className={campoClass}
            />
          </label>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <label className="block text-sm font-semibold">
              Número*
              <input
                required
                autoComplete="address-line2"
                value={dados.numero}
                onChange={(event) => atualizar("numero", event.target.value)}
                className={campoClass}
              />
            </label>
            <label className="block text-sm font-semibold">
              Bairro*
              <input
                required
                autoComplete="address-level3"
                value={dados.bairro}
                onChange={(event) => atualizar("bairro", event.target.value)}
                className={campoClass}
              />
            </label>
          </div>
          <label className="mt-3 block text-sm font-semibold">
            Cidade*
            <input
              required
              autoComplete="address-level2"
              value={dados.cidade}
              onChange={(event) => atualizar("cidade", event.target.value)}
              className={campoClass}
            />
          </label>
          <label className="mt-3 block text-sm font-semibold">
            Complemento
            <input
              autoComplete="address-line2"
              value={dados.complemento}
              onChange={(event) =>
                atualizar("complemento", event.target.value)
              }
              className={campoClass}
              placeholder="Apartamento, bloco, referência..."
            />
          </label>
        </section>

        <section className="rounded-3xl bg-white p-4 shadow-sm">
          <h2 className="text-lg font-bold">Agendamento</h2>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <label className="block text-sm font-semibold">
              Data desejada*
              <input
                required
                type="date"
                min={dataAmanhaSaoPaulo()}
                value={dados.dataEntrega}
                onChange={(event) =>
                  atualizar("dataEntrega", event.target.value)
                }
                className={campoClass}
              />
            </label>
            <label className="block text-sm font-semibold">
              Horário sugerido*
              <input
                required
                value={dados.horarioEntrega}
                onChange={(event) =>
                  atualizar("horarioEntrega", event.target.value)
                }
                className={campoClass}
                placeholder="14:30 ou entre 14h e 16h"
              />
            </label>
          </div>
          <label className="mt-3 block text-sm font-semibold">
            Observações
            <textarea
              rows={3}
              value={dados.observacoes}
              onChange={(event) =>
                atualizar("observacoes", event.target.value)
              }
              className={`${campoClass} resize-y`}
              placeholder="Algum detalhe importante para a encomenda?"
            />
          </label>
        </section>

        <section className="rounded-3xl bg-white p-4 shadow-sm">
          <h2 className="text-lg font-bold">Forma de pagamento</h2>
          <div className="mt-4 space-y-3">
            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#E9DED0] p-3.5">
              <input
                type="radio"
                name="formaPagamento"
                checked={formaPagamento === "Pagar no app"}
                onChange={() => selecionarFormaPagamento("Pagar no app")}
                className="mt-1 accent-[#5C2D16]"
              />
              <span>
                <span className="block text-sm font-semibold">
                  Pagar agora via Pix
                </span>
                <span className="mt-0.5 block text-xs text-[#8A766A]">
                  Você recebe o QR Code ao finalizar.
                </span>
              </span>
            </label>
            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#E9DED0] p-3.5">
              <input
                type="radio"
                name="formaPagamento"
                checked={formaPagamento === "Pagar na entrega"}
                onChange={() => selecionarFormaPagamento("Pagar na entrega")}
                className="mt-1 accent-[#5C2D16]"
              />
              <span>
                <span className="block text-sm font-semibold">
                  Pagar na entrega
                </span>
                <span className="mt-0.5 block text-xs text-[#8A766A]">
                  Escolha Pix, cartão ou dinheiro.
                </span>
              </span>
            </label>
          </div>

          {formaPagamento === "Pagar na entrega" && (
            <div className="mt-4">
              <label className="block text-sm font-semibold">
                Como deseja pagar?
                <select
                  value={metodoPagamento}
                  onChange={(event) =>
                    setMetodoPagamento(
                      event.target.value as MetodoPagamentoVitrine,
                    )
                  }
                  className={campoClass}
                >
                  <option value="Pix na entrega">Pix na entrega</option>
                  <option value="Cartão">Cartão</option>
                  <option value="Dinheiro na entrega">
                    Dinheiro na entrega
                  </option>
                </select>
              </label>
              {metodoPagamento === "Dinheiro na entrega" && (
                <div className="mt-3 rounded-2xl bg-[#FBF5E9] p-3.5">
                  <label className="flex items-center gap-2 text-sm font-medium">
                    <input
                      type="checkbox"
                      checked={precisaTroco}
                      onChange={(event) => setPrecisaTroco(event.target.checked)}
                      className="size-4 accent-[#5C2D16]"
                    />
                    Preciso de troco
                  </label>
                  {precisaTroco && (
                    <div className="mt-3">
                      <label className="block text-sm font-semibold">
                        Troco para quanto?
                        <input
                          required
                          type="number"
                          min={valorTotal}
                          step="0.01"
                          inputMode="decimal"
                          value={trocoPara}
                          onChange={(event) => setTrocoPara(event.target.value)}
                          className={campoClass}
                          placeholder="Ex.: 100,00"
                        />
                      </label>
                      {parseValor(trocoPara) >= valorTotal && (
                        <p className="mt-2 text-xs font-medium text-[#5C2D16]">
                          Seu troco será de{" "}
                          {formatarPreco(parseValor(trocoPara) - valorTotal)}.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </section>

        <section className="rounded-3xl bg-white p-4 shadow-sm">
          <h2 className="inline-flex items-center gap-2 text-lg font-bold">
            <ShoppingBag size={18} className="text-[#B87A3D]" aria-hidden="true" />
            Resumo do pedido
          </h2>
          <ul className="mt-3 space-y-2">
            {itens.map((item) => (
              <li
                key={item.idLocal}
                className="flex justify-between gap-3 text-sm"
              >
                <span className="text-[#765D50]">
                  <span className="block">
                    {item.quantidade} × {item.produto.nome} ({item.variacao.nome})
                  </span>
                  {item.opcaoEscolhida && (
                    <span className="mt-0.5 block text-xs text-[#8A766A]">
                      {item.opcaoEscolhida}
                    </span>
                  )}
                  {item.detalhesPersonalizacao &&
                    item.detalhesPersonalizacao.length > 0 &&
                    !item.detalhesPersonalizacao.some(
                      (detalhe) => "grupo" in detalhe,
                    ) && (
                      <span className="mt-0.5 block text-xs text-[#8A766A]">
                        {item.detalhesPersonalizacao
                          .map((detalhe) =>
                            "quantidade" in detalhe
                              ? `${detalhe.opcao}: ${detalhe.quantidade} un.`
                              : `${detalhe.grupo}: ${detalhe.opcao}`,
                          )
                          .join(" · ")}
                      </span>
                    )}
                </span>
                <span className="shrink-0 font-semibold">
                  {formatarPreco(item.quantidade * item.precoUnitario)}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex justify-between border-t border-[#F0E7DB] pt-3 font-bold">
            <span>Total</span>
            <span className="text-[#5C2D16]">{formatarPreco(valorTotal)}</span>
          </div>
          <p className="mt-1 text-right text-xs text-[#8A766A]">
            {totalItens} {totalItens === 1 ? "item" : "itens"}
          </p>
        </section>

        {erro && (
          <p
            role="alert"
            className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            {erro}
          </p>
        )}

        <button
          type="submit"
          disabled={enviando}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#5C2D16] px-4 py-4 font-bold text-white shadow-sm transition hover:bg-[#744027] disabled:cursor-wait disabled:opacity-70"
        >
          {enviando && <LoaderCircle size={18} className="animate-spin" />}
          {enviando ? "Enviando pedido..." : "Finalizar pedido"}
        </button>
      </form>
    </main>
  );
}
