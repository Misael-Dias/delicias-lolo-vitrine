"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { useSacola } from "@/context/SacolaContext";

const formatarPreco = (valor: number) =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(valor);

export default function SacolaDrawer() {
  const {
    itens,
    totalItens,
    valorTotal,
    alterarQuantidade,
    removerItem,
    limparSacola,
  } = useSacola();
  const [aberta, setAberta] = useState(false);

  useEffect(() => {
    if (!aberta) return;
    function fecharComEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setAberta(false);
    }
    window.addEventListener("keydown", fecharComEscape);
    return () => window.removeEventListener("keydown", fecharComEscape);
  }, [aberta]);

  if (totalItens === 0 && !aberta) return null;

  return (
    <>
      {totalItens > 0 && (
        <div className="sticky bottom-0 z-30 px-4 pb-4 pt-3">
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#5C2D16] px-4 py-3 text-white shadow-[0_8px_28px_rgba(44,24,16,0.3)]">
            <div>
              <p className="text-xs text-white/75">
                {totalItens} {totalItens === 1 ? "item" : "itens"}
              </p>
              <p className="font-bold">{formatarPreco(valorTotal)}</p>
            </div>
            <button
              type="button"
              onClick={() => setAberta(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-[#5C2D16] transition hover:bg-[#FBF5E9]"
            >
              <ShoppingBag size={17} aria-hidden="true" />
              Ver sacola
            </button>
          </div>
        </div>
      )}

      {aberta && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <button
            type="button"
            aria-label="Fechar sacola"
            onClick={() => setAberta(false)}
            className="absolute inset-0 bg-[#2C1810]/55"
          />
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="sacola-titulo"
            className="relative flex max-h-[90vh] w-full max-w-md flex-col rounded-t-3xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#F0E7DB] px-5 py-4">
              <div>
                <h2 id="sacola-titulo" className="text-xl font-bold">
                  Sua sacola
                </h2>
                <p className="mt-0.5 text-xs text-[#8A766A]">
                  {totalItens} {totalItens === 1 ? "item" : "itens"}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={limparSacola}
                  className="rounded-full px-3 py-2 text-xs font-semibold text-[#8A766A] hover:bg-[#FBF5E9]"
                >
                  Limpar
                </button>
                <button
                  type="button"
                  aria-label="Fechar sacola"
                  onClick={() => setAberta(false)}
                  className="rounded-full p-2 text-[#765D50] hover:bg-[#FBF5E9]"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            <div className="overflow-y-auto px-5 py-3">
              {itens.map((item) => (
                <article
                  key={item.idLocal}
                  className="border-b border-[#F0E7DB] py-4 last:border-0"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-semibold">{item.produto.nome}</h3>
                      {item.detalhesPersonalizacao?.some(
                        (detalhe) => "grupo" in detalhe,
                      ) && item.opcaoEscolhida && (
                        <p className="mt-1 text-xs leading-relaxed text-[#8A766A]">
                          {item.opcaoEscolhida}
                        </p>
                      )}
                      <p className="mt-0.5 text-sm text-[#765D50]">
                        {item.variacao.nome}
                      </p>
                      {!item.detalhesPersonalizacao?.some(
                        (detalhe) => "grupo" in detalhe,
                      ) &&
                        (item.detalhesPersonalizacao?.length ? (
                          <p className="mt-1 text-xs leading-relaxed text-[#8A766A]">
                            {item.detalhesPersonalizacao
                              .map((detalhe) =>
                                "quantidade" in detalhe
                                  ? `${detalhe.opcao}: ${detalhe.quantidade} un.`
                                  : `${detalhe.grupo}: ${detalhe.opcao}`,
                              )
                              .join(" · ")}
                          </p>
                        ) : (
                          item.opcaoEscolhida && (
                            <p className="mt-1 text-xs text-[#8A766A]">
                              Sabor: {item.opcaoEscolhida}
                            </p>
                          )
                        ))}
                    </div>
                    <p className="shrink-0 text-sm font-bold text-[#5C2D16]">
                      {formatarPreco(item.precoUnitario * item.quantidade)}
                    </p>
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <div className="flex items-center gap-2 rounded-full bg-[#FBF5E9] p-1">
                      <button
                        type="button"
                        aria-label={`Diminuir quantidade de ${item.produto.nome}`}
                        onClick={() =>
                          alterarQuantidade(item.idLocal, item.quantidade - 1)
                        }
                        className="rounded-full p-1.5 text-[#5C2D16]"
                      >
                        <Minus size={15} />
                      </button>
                      <span className="min-w-4 text-center text-sm font-semibold">
                        {item.quantidade}
                      </span>
                      <button
                        type="button"
                        aria-label={`Aumentar quantidade de ${item.produto.nome}`}
                        onClick={() =>
                          alterarQuantidade(item.idLocal, item.quantidade + 1)
                        }
                        className="rounded-full p-1.5 text-[#5C2D16]"
                      >
                        <Plus size={15} />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => removerItem(item.idLocal)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-red-700 hover:text-red-900"
                    >
                      <Trash2 size={14} aria-hidden="true" />
                      Remover
                    </button>
                  </div>
                </article>
              ))}
            </div>

            {itens.length > 0 ? (
              <div className="border-t border-[#F0E7DB] px-5 pb-5 pt-4">
                <div className="mb-4 flex items-center justify-between">
                  <span className="text-sm text-[#765D50]">Subtotal</span>
                  <span className="text-lg font-bold text-[#5C2D16]">
                    {formatarPreco(valorTotal)}
                  </span>
                </div>
                <Link
                  href="/checkout"
                  onClick={() => setAberta(false)}
                  className="block rounded-xl bg-[#5C2D16] px-4 py-3.5 text-center font-semibold text-white transition hover:bg-[#744027]"
                >
                  Continuar para entrega
                </Link>
              </div>
            ) : (
              <div className="px-5 pb-6 text-center text-sm text-[#765D50]">
                Sua sacola está vazia.
              </div>
            )}
          </section>
        </div>
      )}
    </>
  );
}
