"use client";

import { useState } from "react";
import { Minus, Plus, X } from "lucide-react";
import type { ProdutoVariacao } from "@/types/vitrine";

interface ModalRateioRecheiosProps {
  aberto: boolean;
  variacao: ProdutoVariacao;
  opcoes: string[];
  aoFechar: () => void;
  aoConfirmar: (
    detalhes: Array<{ opcao: string; quantidade: number }>,
  ) => void;
}

export default function ModalRateioRecheios({
  aberto,
  variacao,
  opcoes,
  aoFechar,
  aoConfirmar,
}: ModalRateioRecheiosProps) {
  const [quantidades, setQuantidades] = useState<Record<string, number>>({});

  if (!aberto) return null;

  const totalDistribuido = opcoes.reduce(
    (total, opcao) => total + (quantidades[opcao] ?? 0),
    0,
  );
  const unidadesRestantes = variacao.unidades_por_item - totalDistribuido;
  const temOpcaoAbaixoDoMinimo = opcoes.some((opcao) => {
    const quantidade = quantidades[opcao] ?? 0;
    return quantidade > 0 && quantidade < 10;
  });
  const podeConfirmar =
    totalDistribuido === variacao.unidades_por_item &&
    !temOpcaoAbaixoDoMinimo;

  function alterarQuantidade(opcao: string, quantidade: number) {
    setQuantidades((atuais) => ({
      ...atuais,
      [opcao]: Number.isFinite(quantidade)
        ? Math.max(0, Math.floor(quantidade))
        : 0,
    }));
  }

  function confirmar() {
    if (!podeConfirmar) return;
    aoConfirmar(
      opcoes
        .filter((opcao) => (quantidades[opcao] ?? 0) > 0)
        .map((opcao) => ({ opcao, quantidade: quantidades[opcao] })),
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <button
        type="button"
        aria-label="Fechar rateio de recheios"
        className="absolute inset-0 cursor-default bg-[#2C1810]/55"
        onClick={aoFechar}
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="rateio-titulo"
        className="relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white px-5 pb-6 pt-5 shadow-2xl sm:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#B87A3D]">
              {variacao.nome}
            </p>
            <h2 id="rateio-titulo" className="mt-1 text-xl font-bold">
              Divida os recheios
            </h2>
            <p className="mt-1 text-sm text-[#765D50]">
              Distribua as {variacao.unidades_por_item} unidades. Cada sabor
              escolhido precisa ter pelo menos 10.
            </p>
          </div>
          <button
            type="button"
            aria-label="Fechar"
            onClick={aoFechar}
            className="rounded-full p-2 text-[#765D50] hover:bg-[#FBF5E9]"
          >
            <X size={20} />
          </button>
        </div>

        <div className="mt-5 space-y-3">
          {opcoes.map((opcao) => {
            const quantidade = quantidades[opcao] ?? 0;
            return (
              <div
                key={opcao}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#F0E7DB] px-4 py-3"
              >
                <div>
                  <p className="font-semibold">{opcao}</p>
                  <p className="text-xs text-[#8A766A]">
                    {quantidade > 0 && quantidade < 10
                      ? "Mínimo de 10 unidades"
                      : "unidades"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label={`Diminuir ${opcao}`}
                    onClick={() => alterarQuantidade(opcao, quantidade - 1)}
                    disabled={quantidade === 0}
                    className="rounded-full border border-[#E8DED2] p-2 text-[#5C2D16] disabled:opacity-40"
                  >
                    <Minus size={16} />
                  </button>
                  <input
                    aria-label={`Quantidade de ${opcao}`}
                    type="number"
                    min="0"
                    max={variacao.unidades_por_item}
                    step="1"
                    value={quantidade}
                    onChange={(event) =>
                      alterarQuantidade(opcao, Number(event.target.value))
                    }
                    className="w-12 rounded-lg bg-[#FBF5E9] py-1.5 text-center font-semibold outline-none focus:ring-2 focus:ring-[#B87A3D]"
                  />
                  <button
                    type="button"
                    aria-label={`Aumentar ${opcao}`}
                    onClick={() => alterarQuantidade(opcao, quantidade + 1)}
                    className="rounded-full border border-[#E8DED2] p-2 text-[#5C2D16]"
                  >
                    <Plus size={16} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div
          aria-live="polite"
          className={`mt-4 rounded-xl px-4 py-3 text-sm font-medium ${
            unidadesRestantes === 0 && !temOpcaoAbaixoDoMinimo
              ? "bg-emerald-50 text-emerald-800"
              : "bg-[#FBF5E9] text-[#5C2D16]"
          }`}
        >
          {unidadesRestantes > 0
            ? `Faltam ${unidadesRestantes} ${
                unidadesRestantes === 1 ? "unidade" : "unidades"
              }`
            : unidadesRestantes < 0
              ? `Sobram ${Math.abs(unidadesRestantes)} ${
                  Math.abs(unidadesRestantes) === 1 ? "unidade" : "unidades"
                }`
              : temOpcaoAbaixoDoMinimo
                ? "Ajuste os sabores com menos de 10 unidades."
                : "Distribuição completa!"}
        </div>

        <button
          type="button"
          disabled={!podeConfirmar}
          onClick={confirmar}
          className="mt-4 w-full rounded-xl bg-[#5C2D16] px-4 py-3.5 font-semibold text-white transition hover:bg-[#744027] disabled:cursor-not-allowed disabled:opacity-45"
        >
          Confirmar recheios
        </button>
      </section>
    </div>
  );
}
