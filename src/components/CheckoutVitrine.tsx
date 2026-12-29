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
  formatarEnderecoPedido,
  normalizarTelefone,
  registrarPedidoVitrine,
  type PedidoRegistrado,
} from "@/lib/pedidos";
import { supabase } from "@/lib/supabase";
import type {
  MetodoPagamentoSaldo,
  ModalidadeRecebimento,
  Negocio,
  PercentualSinal,
} from "@/types/vitrine";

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

function validarDataEntrega(negocio: Negocio, data: string) {
  const amanha = dataAmanhaSaoPaulo();
  if (!data || data < amanha) {
    return "Escolha uma data com pelo menos 1 dia de antecedência.";
  }

  const diaSemana = new Date(`${data}T00:00:00Z`).getUTCDay();
  if (
    diaSemana === 0 ||
    (negocio.dias_semana_bloqueados ?? []).includes(diaSemana)
  ) {
    return "Esta data não está disponível para agendamento.";
  }

  const bloqueio = (negocio.datas_bloqueadas ?? []).find(
    (intervalo) =>
      data >= intervalo.inicio.slice(0, 10) &&
      data <= intervalo.fim.slice(0, 10),
  );
  if (bloqueio) {
    return bloqueio.motivo
      ? `Agenda indisponível: ${bloqueio.motivo}.`
      : "Esta data não está disponível para agendamento.";
  }

  return "";
}

function validarAgendamento(negocio: Negocio, data: string, horario: string) {
  const erroData = validarDataEntrega(negocio, data);
  if (erroData) return erroData;

  const amanha = dataAmanhaSaoPaulo();
  if (data === amanha && horario < "14:00") {
    return "Para o dia seguinte, escolha um horário a partir das 14h.";
  }

  return "";
}

export default function CheckoutVitrine({ negocio }: { negocio: Negocio }) {
  const { itens, totalItens, valorTotal, limparSacola } = useSacola();
  const taxaEntrega = negocio.taxa_entrega_padrao ?? 0;
  const amanha = dataAmanhaSaoPaulo();
  const dataInicial = validarDataEntrega(negocio, amanha) ? "" : amanha;
  const [modalidade, setModalidade] =
    useState<ModalidadeRecebimento>("Entrega");
  const [percentualSinal, setPercentualSinal] =
    useState<PercentualSinal>(50);
  const [metodoPagamentoSaldo, setMetodoPagamentoSaldo] =
    useState<MetodoPagamentoSaldo>("Pix");
  const [dados, setDados] = useState<DadosFormulario>(() => ({
    nome: "",
    telefone: "",
    rua: "",
    numero: "",
    bairro: "",
    cidade: "Vila Velha",
    complemento: "",
    dataEntrega: dataInicial,
    horarioEntrega: "14:30",
    observacoes: "",
  }));
  const [precisaTroco, setPrecisaTroco] = useState(false);
  const [trocoPara, setTrocoPara] = useState("");
  const [avisoAgenda, setAvisoAgenda] = useState(() =>
    validarAgendamento(negocio, dataInicial, "14:30"),
  );
  const [mensagemCliente, setMensagemCliente] = useState("");
  const [buscandoCliente, setBuscandoCliente] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const [pedido, setPedido] = useState<PedidoRegistrado | null>(null);
  const totalPedidoAtual =
    valorTotal + (modalidade === "Entrega" ? taxaEntrega : 0);
  const valorSinalAtual =
    percentualSinal === 50
      ? Number((totalPedidoAtual * 0.5).toFixed(2))
      : totalPedidoAtual;
  const valorSaldoAtual = Number(
    (totalPedidoAtual - valorSinalAtual).toFixed(2),
  );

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

  async function finalizarPedido(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (itens.length === 0) {
      setErro("Sua sacola está vazia. Volte ao cardápio para escolher seus doces.");
      return;
    }

    const erroAgendamento = validarAgendamento(
      negocio,
      dados.dataEntrega,
      dados.horarioEntrega,
    );
    if (erroAgendamento) {
      setAvisoAgenda(erroAgendamento);
      setErro(erroAgendamento);
      return;
    }

    if (
      modalidade === "Entrega" &&
      (!dados.rua.trim() ||
        !dados.numero.trim() ||
        !dados.bairro.trim() ||
        !dados.cidade.trim())
    ) {
      setErro("Preencha o endereço completo para receber o pedido.");
      return;
    }

    const trocoAtivo =
      modalidade === "Retirada" &&
      percentualSinal === 50 &&
      metodoPagamentoSaldo === "Dinheiro na retirada" &&
      precisaTroco;
    const valorTroco = trocoAtivo ? parseValor(trocoPara) : null;
    if (
      trocoAtivo &&
      (valorTroco === null || valorTroco < valorSaldoAtual)
    ) {
      setErro("Informe um valor para troco igual ou maior que o saldo.");
      return;
    }

    setEnviando(true);
    setErro("");
    try {
      const limites = negocio.limites_diarios_categoria ?? {};
      if (
        Object.values(limites).some(
          (limite) => !Number.isFinite(limite) || limite < 0,
        )
      ) {
        throw new Error("Os limites diários por categoria estão inválidos.");
      }
      if (Object.keys(limites).length > 0) {
        const { data: pedidosNaData, error: erroPedidos } = await supabase
          .from("pedidos")
          .select("itens_pedido(quantidade, produto_id)")
          .eq("negocio_id", negocio.id)
          .eq("data_entrega_desejada", dados.dataEntrega)
          .neq("status", "Cancelado");
        if (erroPedidos) {
          throw new Error(
            `Não foi possível verificar a capacidade da agenda: ${erroPedidos.message}`,
          );
        }

        const itensAgendados = (pedidosNaData ?? []).flatMap(
          (pedido: {
            itens_pedido: { quantidade: number; produto_id: string }[] | null;
          }) => pedido.itens_pedido ?? [],
        );
        const idsProdutos = Array.from(
          new Set(itensAgendados.map((item) => item.produto_id)),
        );
        const quantidadePorCategoria = new Map<string, number>();
        if (idsProdutos.length > 0) {
          const { data: produtosAgenda, error: erroProdutosAgenda } =
            await supabase
              .from("produtos")
              .select("id, categoria")
              .in("id", idsProdutos);
          if (erroProdutosAgenda) {
            throw new Error(
              `Não foi possível verificar as categorias já agendadas: ${erroProdutosAgenda.message}`,
            );
          }

          const categoriaPorProduto = new Map<string, string>();
          for (const produto of produtosAgenda ?? []) {
            categoriaPorProduto.set(produto.id, produto.categoria);
          }
          for (const item of itensAgendados) {
            const categoria = categoriaPorProduto.get(item.produto_id);
            if (categoria) {
              quantidadePorCategoria.set(
                categoria,
                (quantidadePorCategoria.get(categoria) ?? 0) +
                  item.quantidade,
              );
            }
          }
        }

        const pedidoPorCategoria = new Map<string, number>();
        for (const item of itens) {
          pedidoPorCategoria.set(
            item.produto.categoria,
            (pedidoPorCategoria.get(item.produto.categoria) ?? 0) +
              item.quantidade,
          );
        }
        const agendaCheia = Object.entries(limites).some(
          ([categoria, limite]) => {
            const pedidoCategoria = pedidoPorCategoria.get(categoria) ?? 0;
            if (!pedidoCategoria) return false;
            const reservado = quantidadePorCategoria.get(categoria) ?? 0;
            return reservado >= limite || reservado + pedidoCategoria > limite;
          },
        );
        if (agendaCheia) {
          const mensagem =
            "Agenda cheia para esta data — escolha outro dia";
          setAvisoAgenda(mensagem);
          setErro(mensagem);
          return;
        }
      }

      const pedidoCriado = await registrarPedidoVitrine({
        negocio,
        cliente: {
          ...dados,
          telefone: normalizarTelefone(dados.telefone),
        },
        itens,
        formaPagamento: "Pagar no app",
        metodoPagamento: "Pix",
        dataEntregaDesejada: dados.dataEntrega,
        horarioEntregaSugerido: dados.horarioEntrega,
        observacoes: dados.observacoes,
        modalidadeRecebimento: modalidade,
        percentualSinal,
        metodoPagamentoSaldo:
          percentualSinal === 50 && modalidade === "Retirada"
            ? metodoPagamentoSaldo
            : null,
        precisaTroco: trocoAtivo,
        trocoPara: valorTroco,
      });

      try {
        void fetch("/api/notificar-pedido", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            codigo_pedido: pedidoCriado.codigoPedido,
            cliente_nome: dados.nome,
            cliente_telefone: normalizarTelefone(dados.telefone),
            modalidade_recebimento: modalidade,
            cliente_endereco:
              modalidade === "Entrega" ? formatarEnderecoPedido(dados) : null,
            data_entrega_desejada: dados.dataEntrega,
            horario_entrega_desejado: dados.horarioEntrega,
            itens: itens.map((item) => ({
              produto: item.produto.nome,
              variacao: item.variacao.nome,
              sabor_recheio: item.detalhesPersonalizacao?.length
                ? item.detalhesPersonalizacao
                    .map((detalhe) =>
                      "quantidade" in detalhe
                        ? `${detalhe.opcao}: ${detalhe.quantidade} un.`
                        : `${detalhe.grupo}: ${detalhe.opcao}`,
                    )
                    .join(", ")
                : item.opcaoEscolhida,
              quantidade: item.quantidade,
            })),
            valor_total: pedidoCriado.valorTotal,
            valor_taxa_entrega: pedidoCriado.valorTaxaEntrega,
            percentual_sinal: pedidoCriado.percentualSinal,
            valor_sinal: pedidoCriado.valorSinal,
            valor_saldo: pedidoCriado.valorSaldo,
            observacoes: dados.observacoes.trim() || null,
          }),
        }).catch(() => {});
      } catch {
        // A notificação não deve impedir a confirmação do pedido.
      }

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
      <main className="min-h-screen px-4 pb-28 pt-7">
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

        {pedido.pixCopiaCola && (
          <div className="mb-5">
            <PixQrCodeBox
              pedidoId={pedido.id}
              payloadPix={pedido.pixCopiaCola}
              valor={pedido.valorSinal}
              codigoPedido={pedido.codigoPedido}
              clienteNome={dados.nome}
              descricaoPagamento={
                pedido.percentualSinal === 100
                  ? "Pagamento integral"
                  : `Sinal (${pedido.percentualSinal}%)`
              }
            />
          </div>
        )}

        {pedido.percentualSinal === 50 && (
          <div className="mb-5 rounded-2xl bg-white p-4 text-sm leading-relaxed text-[#765D50]">
            <p>
              Saldo restante:{" "}
              <strong className="text-[#5C2D16]">
                {formatarPreco(pedido.valorSaldo)}
              </strong>
            </p>
            {pedido.modalidadeRecebimento === "Entrega" ? (
              <p className="mt-1">
                Não há pagamento na entrega. O saldo será pago via Pix quando o
                pedido estiver pronto/aguardando entrega.
              </p>
            ) : (
              <p className="mt-1">
                O saldo será pago em mãos na retirada (
                {pedido.metodoPagamentoSaldo}).
              </p>
            )}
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
      <main className="flex min-h-screen flex-col items-center justify-center px-6 pb-28 text-center">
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
    <main className="min-h-screen px-4 pb-28 pt-5">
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
          <h2 className="text-lg font-bold">Como deseja receber?</h2>
          <div className="mt-4 space-y-3">
            {(["Entrega", "Retirada"] as const).map((opcao) => (
              <label
                key={opcao}
                className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#E9DED0] p-3.5"
              >
                <input
                  type="radio"
                  name="modalidadeRecebimento"
                  checked={modalidade === opcao}
                  onChange={() => {
                    setModalidade(opcao);
                    setErro("");
                  }}
                  className="mt-1 accent-[#5C2D16]"
                />
                <span>
                  <span className="block text-sm font-semibold">
                    {opcao === "Entrega" ? "Entrega" : "Retirada no local"}
                  </span>
                  <span className="mt-0.5 block text-xs text-[#8A766A]">
                    {opcao === "Entrega"
                      ? `Taxa de entrega: ${formatarPreco(taxaEntrega)}`
                      : "Sem taxa de entrega."}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </section>

        {modalidade === "Entrega" ? (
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
        ) : (
          <p className="rounded-2xl bg-white p-4 text-sm text-[#765D50]">
            O endereço não é necessário para retirada no local.
          </p>
        )}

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
                onChange={(event) => {
                  const data = event.target.value;
                  const erroData = validarDataEntrega(negocio, data);
                  atualizar("dataEntrega", erroData ? "" : data);
                  setAvisoAgenda(
                    erroData ||
                      validarAgendamento(
                        negocio,
                        data,
                        dados.horarioEntrega,
                      ),
                  );
                  setErro("");
                }}
                className={campoClass}
              />
            </label>
            <label className="block text-sm font-semibold">
              Horário sugerido*
              <input
                required
                type="time"
                min={
                  dados.dataEntrega === dataAmanhaSaoPaulo()
                    ? "14:00"
                    : undefined
                }
                value={dados.horarioEntrega}
                onChange={(event) => {
                  const horario = event.target.value;
                  atualizar("horarioEntrega", horario);
                  setAvisoAgenda(
                    validarAgendamento(negocio, dados.dataEntrega, horario),
                  );
                  setErro("");
                }}
                className={campoClass}
              />
            </label>
          </div>
          {avisoAgenda && (
            <p role="alert" className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
              {avisoAgenda}
            </p>
          )}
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
          <h2 className="text-lg font-bold">Pagamento via Pix</h2>
          <div className="mt-4 space-y-3">
            {([50, 100] as const).map((percentual) => (
              <label
                key={percentual}
                className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#E9DED0] p-3.5"
              >
                <input
                  type="radio"
                  name="percentualSinal"
                  checked={percentualSinal === percentual}
                  onChange={() => setPercentualSinal(percentual)}
                  className="mt-1 accent-[#5C2D16]"
                />
                <span>
                  <span className="block text-sm font-semibold">
                    {percentual === 50
                      ? "Pagar 50% de sinal agora (Pix)"
                      : "Pagar 100% agora (Pix)"}
                  </span>
                  <span className="mt-0.5 block text-xs text-[#8A766A]">
                    {formatarPreco(
                      percentual === 50
                        ? valorSinalAtual
                        : totalPedidoAtual,
                    )}
                  </span>
                </span>
              </label>
            ))}
          </div>

          {percentualSinal === 50 && (
            <div className="mt-4 rounded-2xl bg-[#FBF5E9] p-3.5 text-sm leading-relaxed text-[#765D50]">
              <p>
                Saldo restante:{" "}
                <strong className="text-[#5C2D16]">
                  {formatarPreco(valorSaldoAtual)}
                </strong>
              </p>
              {modalidade === "Entrega" ? (
                <p className="mt-1">
                  Não há pagamento na entrega. O saldo será pago via Pix quando
                  o pedido estiver pronto/aguardando entrega.
                </p>
              ) : (
                <>
                  <label className="mt-3 block font-semibold text-[#2C1810]">
                    Como pagar o saldo na retirada?
                    <select
                      value={metodoPagamentoSaldo}
                      onChange={(event) => {
                        setMetodoPagamentoSaldo(
                          event.target.value as MetodoPagamentoSaldo,
                        );
                        setPrecisaTroco(false);
                        setTrocoPara("");
                      }}
                      className={campoClass}
                    >
                      <option value="Pix">Pix</option>
                      <option value="Dinheiro na retirada">
                        Dinheiro com troco
                      </option>
                      <option value="Cartão">Cartão na maquininha</option>
                    </select>
                  </label>
                  {metodoPagamentoSaldo === "Dinheiro na retirada" && (
                    <div className="mt-3">
                      <label className="flex items-center gap-2">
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
                        <label className="mt-3 block font-semibold text-[#2C1810]">
                          Troco para quanto?
                          <input
                            required
                            type="number"
                            min={valorSaldoAtual}
                            step="0.01"
                            inputMode="decimal"
                            value={trocoPara}
                            onChange={(event) =>
                              setTrocoPara(event.target.value)
                            }
                            className={campoClass}
                            placeholder="Ex.: 100,00"
                          />
                        </label>
                      )}
                    </div>
                  )}
                </>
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
                  {item.detalhesPersonalizacao?.length ? (
                    <span className="mt-0.5 block text-xs text-[#8A766A]">
                      {item.detalhesPersonalizacao
                        .map((detalhe) =>
                          "quantidade" in detalhe
                            ? `${detalhe.opcao}: ${detalhe.quantidade} un.`
                            : `${detalhe.grupo}: ${detalhe.opcao}`,
                        )
                        .join(" · ")}
                    </span>
                  ) : item.opcaoEscolhida ? (
                    <span className="mt-0.5 block text-xs text-[#8A766A]">
                      {item.opcaoEscolhida}
                    </span>
                  ) : null}
                </span>
                <span className="shrink-0 font-semibold">
                  {formatarPreco(item.quantidade * item.precoUnitario)}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-4 space-y-1 border-t border-[#F0E7DB] pt-3 text-sm">
            <div className="flex justify-between text-[#765D50]">
              <span>Subtotal</span>
              <span>{formatarPreco(valorTotal)}</span>
            </div>
            {modalidade === "Entrega" && (
              <div className="flex justify-between text-[#765D50]">
                <span>Taxa de entrega</span>
                <span>{formatarPreco(taxaEntrega)}</span>
              </div>
            )}
            <div className="flex justify-between pt-1 font-bold">
              <span>Total</span>
              <span className="text-[#5C2D16]">
                {formatarPreco(totalPedidoAtual)}
              </span>
            </div>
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

        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-950">
          Política de Cancelamento: Cancelamentos precisam ser solicitados com
          pelo menos 1 dia de antecedência. Caso contrário, o valor do sinal
          (50%) será retido como multa.
        </p>

        <button
          type="submit"
          disabled={enviando || Boolean(avisoAgenda)}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#5C2D16] px-4 py-4 font-bold text-white shadow-sm transition hover:bg-[#744027] disabled:cursor-wait disabled:opacity-70"
        >
          {enviando && <LoaderCircle size={18} className="animate-spin" />}
          {enviando ? "Enviando pedido..." : "Finalizar pedido"}
        </button>
      </form>
    </main>
  );
}
