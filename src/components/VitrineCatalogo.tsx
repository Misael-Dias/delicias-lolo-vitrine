"use client";

import { useMemo, useState } from "react";
import { Search, Sparkles } from "lucide-react";
import HeaderMarca from "@/components/HeaderMarca";
import ProdutoCard from "@/components/ProdutoCard";
import SacolaDrawer from "@/components/SacolaDrawer";
import type { Negocio, Produto } from "@/types/vitrine";

export default function VitrineCatalogo({
  negocio,
  produtos,
}: {
  negocio: Negocio;
  produtos: Produto[];
}) {
  const [busca, setBusca] = useState("");
  const [categoriaSelecionada, setCategoriaSelecionada] = useState("Todos");
  const categorias = useMemo(
    () => [
      "Todos",
      ...Array.from(new Set(produtos.map((produto) => produto.categoria))).sort(
        (a, b) => a.localeCompare(b, "pt-BR"),
      ),
    ],
    [produtos],
  );
  const produtosFiltrados = useMemo(() => {
    const termo = busca.trim().toLocaleLowerCase("pt-BR");
    return produtos.filter((produto) => {
      const correspondeCategoria =
        categoriaSelecionada === "Todos" ||
        produto.categoria === categoriaSelecionada;
      const texto = [
        produto.nome,
        produto.descricao ?? "",
        produto.categoria,
        ...produto.opcoes_personalizacao,
        ...(produto.grupos_personalizacao ?? []).flatMap((grupo) => [
          grupo.titulo,
          ...grupo.opcoes,
        ]),
      ]
        .join(" ")
        .toLocaleLowerCase("pt-BR");
      return correspondeCategoria && (!termo || texto.includes(termo));
    });
  }, [busca, categoriaSelecionada, produtos]);

  return (
    <>
      <HeaderMarca negocio={negocio} />
      <section className="px-4 pb-8 pt-6">
        <div className="mb-5">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#B87A3D]">
            <Sparkles size={14} aria-hidden="true" />
            Um carinho em cada pedaço
          </p>
          <h2 className="mt-1 text-2xl font-bold">Escolha suas delícias</h2>
        </div>

        <label className="flex items-center gap-3 rounded-2xl border border-[#E9DED0] bg-white px-4 py-3 shadow-sm focus-within:border-[#B87A3D]">
          <Search size={18} className="shrink-0 text-[#9A8475]" />
          <span className="sr-only">Buscar produtos</span>
          <input
            type="search"
            value={busca}
            onChange={(event) => setBusca(event.target.value)}
            placeholder="Buscar um doce..."
            className="w-full bg-transparent text-sm outline-none placeholder:text-[#AA9A8F]"
          />
        </label>

        {categorias.length > 1 && (
          <nav
            aria-label="Categorias de produtos"
            className="-mx-4 mt-5 flex gap-2 overflow-x-auto px-4 pb-2"
          >
            {categorias.map((categoria) => {
              const selecionada = categoriaSelecionada === categoria;
              return (
                <button
                  key={categoria}
                  type="button"
                  aria-pressed={selecionada}
                  onClick={() => setCategoriaSelecionada(categoria)}
                  className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition ${
                    selecionada
                      ? "bg-[#5C2D16] text-white"
                      : "border border-[#E9DED0] bg-white text-[#765D50] hover:border-[#B87A3D]"
                  }`}
                >
                  {categoria}
                </button>
              );
            })}
          </nav>
        )}

        <div className="mt-5 space-y-4">
          {produtosFiltrados.map((produto) => (
            <ProdutoCard key={produto.id} produto={produto} />
          ))}
          {produtosFiltrados.length === 0 && (
            <div className="rounded-3xl bg-white px-5 py-10 text-center shadow-sm">
              <p className="font-semibold">Nenhum produto encontrado</p>
              <p className="mt-1 text-sm text-[#765D50]">
                Tente buscar por outro nome ou categoria.
              </p>
            </div>
          )}
        </div>
      </section>
      <SacolaDrawer />
    </>
  );
}
