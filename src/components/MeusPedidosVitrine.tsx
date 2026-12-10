"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { LoaderCircle, RefreshCw, Search } from "lucide-react";
import PedidoAcompanhamentoCard, {
  type PedidoAcompanhamento,
} from "@/components/PedidoAcompanhamentoCard";
import { normalizarTelefone } from "@/lib/pedidos";
import { supabase } from "@/lib/supabase";
import type { Negocio } from "@/types/vitrine";

interface MeusPedidosVitrineProps {
  negocio: Negocio;
  telefoneInicial: string;
  codigoInicial: string;
}

type FiltroPedidos =
  | { tipo: "telefone"; valor: string }
  | { tipo: "codigo"; valor: string };

function lerTelefoneSalvo(chave: string) {
  try {
    return window.localStorage.getItem(chave) ?? "";
  } catch (error) {
    console.warn("Não foi possível ler o telefone salvo neste navegador.", error);
    return "";
  }
}

function salvarTelefone(chave: string, telefone: string) {
  try {
    window.localStorage.setItem(chave, telefone);
  } catch (error) {
    console.warn("Não foi possível salvar o telefone neste navegador.", error);
  }
}

export default function MeusPedidosVitrine({
  negocio,
  telefoneInicial,
  codigoInicial,
}: MeusPedidosVitrineProps) {
  const [telefone, setTelefone] = useState(telefoneInicial);
  const [codigo, setCodigo] = useState(codigoInicial);
  const [pedidos, setPedidos] = useState<PedidoAcompanhamento[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [buscaRealizada, setBuscaRealizada] = useState(false);
  const [erro, setErro] = useState("");
  const ultimaBusca = useRef<FiltroPedidos | null>(null);
  const buscaAutomaticaExecutada = useRef("");
  const chaveTelefoneSalvo = `delicias-lolo:ultimo-telefone:${negocio.slug}`;

  const executarBusca = useCallback(
    async (filtro: FiltroPedidos) => {
      const telefoneNormalizado =
        filtro.tipo === "telefone" ? normalizarTelefone(filtro.valor) : "";
      if (
        filtro.tipo === "telefone" &&
        !/^\d{10,11}$/.test(telefoneNormalizado)
      ) {
        setErro("Informe um telefone com DDD e 10 ou 11 dígitos.");
        setPedidos([]);
        setBuscaRealizada(false);
        return;
      }

      setCarregando(true);
      setErro("");
      ultimaBusca.current = filtro;
      if (filtro.tipo === "telefone") {
        salvarTelefone(chaveTelefoneSalvo, telefoneNormalizado);
      }

      try {
        let consulta = supabase
          .from("pedidos")
          .select("*, itens_pedido(*), pedido_pagamentos(*)")
          .eq("negocio_id", negocio.id);

        consulta =
          filtro.tipo === "telefone"
            ? consulta.eq("cliente_telefone", telefoneNormalizado)
            : consulta.eq("codigo_pedido", filtro.valor.trim().toUpperCase());

        const { data, error: erroBusca } = await consulta.order("criado_em", {
          ascending: false,
        });
        if (erroBusca) {
          throw new Error(erroBusca.message);
        }

        const encontrados = (data ?? []) as PedidoAcompanhamento[];
        setPedidos(encontrados);
        setBuscaRealizada(true);

        if (filtro.tipo === "codigo" && encontrados[0]?.cliente_telefone) {
          const telefonePedido = normalizarTelefone(
            encontrados[0].cliente_telefone,
          );
          setTelefone(telefonePedido);
          salvarTelefone(chaveTelefoneSalvo, telefonePedido);
        }
      } catch (error) {
        console.error("Não foi possível consultar os pedidos.", error);
        setPedidos([]);
        setBuscaRealizada(true);
        setErro(
          error instanceof Error
            ? error.message
            : "Não foi possível consultar os pedidos agora.",
        );
      } finally {
        setCarregando(false);
      }
    },
    [chaveTelefoneSalvo, negocio.id],
  );

  useEffect(() => {
    if (codigoInicial || telefoneInicial) {
      const chaveBusca = codigoInicial
        ? `codigo:${codigoInicial}`
        : `telefone:${telefoneInicial}`;
      if (buscaAutomaticaExecutada.current === chaveBusca) return;
      buscaAutomaticaExecutada.current = chaveBusca;

      if (telefoneInicial) setTelefone(telefoneInicial);
      if (codigoInicial) setCodigo(codigoInicial);
      void executarBusca(
        codigoInicial
          ? { tipo: "codigo", valor: codigoInicial }
          : { tipo: "telefone", valor: telefoneInicial },
      );
      return;
    }

    setTelefone((atual) => atual || lerTelefoneSalvo(chaveTelefoneSalvo));
  }, [
    chaveTelefoneSalvo,
    codigoInicial,
    executarBusca,
    telefoneInicial,
  ]);

  function buscarPorTelefone(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void executarBusca({ tipo: "telefone", valor: telefone });
  }

  function buscarPorCodigo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!codigo.trim()) {
      setErro("Informe o código do pedido.");
      return;
    }
    void executarBusca({ tipo: "codigo", valor: codigo });
  }

  function atualizarPedidos() {
    if (ultimaBusca.current) {
      void executarBusca(ultimaBusca.current);
    }
  }

  return (
    <main className="min-h-screen px-4 pb-10 pt-6">
      <header className="mx-auto max-w-3xl">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#765D50] underline underline-offset-2 hover:text-[#5C2D16]"
        >
          Voltar ao cardápio
        </Link>
        <p className="mt-6 text-xs font-bold uppercase tracking-[0.16em] text-[#B87A3D]">
          {negocio.nome}
        </p>
        <h1 className="mt-1 text-2xl font-bold text-[#2C1810]">
          Acompanhar pedidos
        </h1>
        <p className="mt-2 text-sm text-[#765D50]">
          Consulte seus pedidos usando o telefone informado na compra.
        </p>
      </header>

      <section className="mx-auto mt-5 max-w-3xl rounded-3xl bg-white p-4 shadow-sm">
        <form onSubmit={buscarPorTelefone} className="flex flex-col gap-3 sm:flex-row">
          <label className="flex-1 text-sm font-semibold text-[#2C1810]">
            Telefone com DDD
            <input
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={telefone}
              onChange={(event) => setTelefone(event.target.value)}
              placeholder="(27) 99999-9999"
              className="mt-1.5 w-full rounded-xl border border-[#E9DED0] bg-white px-3.5 py-3 text-sm text-[#2C1810] outline-none transition placeholder:text-[#AA9A8F] focus:border-[#B87A3D] focus:ring-2 focus:ring-[#B87A3D]/15"
            />
          </label>
          <button
            type="submit"
            disabled={carregando}
            className="inline-flex items-center justify-center gap-2 self-end rounded-xl bg-[#5C2D16] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#744027] disabled:cursor-wait disabled:opacity-70 sm:min-h-[46px]"
          >
            {carregando ? (
              <LoaderCircle size={17} className="animate-spin" />
            ) : (
              <Search size={17} />
            )}
            Buscar pedidos
          </button>
        </form>

        <form
          onSubmit={buscarPorCodigo}
          className="mt-4 flex flex-col gap-3 border-t border-[#F0E7DB] pt-4 sm:flex-row"
        >
          <label className="flex-1 text-sm font-semibold text-[#2C1810]">
            Código do pedido
            <input
              type="text"
              autoCapitalize="characters"
              value={codigo}
              onChange={(event) => setCodigo(event.target.value)}
              placeholder="Ex.: L00109012699"
              className="mt-1.5 w-full rounded-xl border border-[#E9DED0] bg-white px-3.5 py-3 text-sm uppercase text-[#2C1810] outline-none transition placeholder:normal-case placeholder:text-[#AA9A8F] focus:border-[#B87A3D] focus:ring-2 focus:ring-[#B87A3D]/15"
            />
          </label>
          <button
            type="submit"
            disabled={carregando}
            className="inline-flex items-center justify-center gap-2 self-end rounded-xl border border-[#5C2D16] px-5 py-3 text-sm font-semibold text-[#5C2D16] transition hover:bg-[#FBF5E9] disabled:cursor-wait disabled:opacity-70 sm:min-h-[46px]"
          >
            <Search size={17} />
            Buscar por código
          </button>
        </form>

        {erro && (
          <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">
            {erro}
          </p>
        )}
      </section>

      <section
        aria-live="polite"
        className="mx-auto mt-5 max-w-3xl space-y-4"
      >
        {buscaRealizada && pedidos.length > 0 && (
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-bold text-[#2C1810]">
              {pedidos.length} {pedidos.length === 1 ? "pedido encontrado" : "pedidos encontrados"}
            </h2>
            <button
              type="button"
              onClick={atualizarPedidos}
              disabled={carregando}
              className="inline-flex items-center gap-2 rounded-lg border border-[#E9DED0] bg-white px-3 py-2 text-sm font-semibold text-[#5C2D16] transition hover:bg-[#FBF5E9] disabled:cursor-wait disabled:opacity-70"
            >
              <RefreshCw size={15} className={carregando ? "animate-spin" : ""} />
              Atualizar
            </button>
          </div>
        )}

        {buscaRealizada && pedidos.length === 0 && !erro && (
          <div className="rounded-2xl bg-white p-5 text-center text-sm text-[#765D50] shadow-sm">
            Não encontramos pedidos para este telefone ou código.
          </div>
        )}

        {pedidos.map((pedido) => (
          <PedidoAcompanhamentoCard
            key={pedido.id}
            pedido={pedido}
            negocio={negocio}
            onAtualizar={() =>
              ultimaBusca.current
                ? executarBusca(ultimaBusca.current)
                : Promise.resolve()
            }
          />
        ))}
      </section>
    </main>
  );
}
