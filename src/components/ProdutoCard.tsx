"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import type { ChangeEvent } from "react";
import { Minus, Plus, ShoppingBag } from "lucide-react";
import { useSacola } from "@/context/SacolaContext";
import type {
  DetalhePersonalizacao,
  GrupoPersonalizacao,
  Produto,
} from "@/types/vitrine";
import ModalRateioRecheios from "@/components/ModalRateioRecheios";

function nomeGrupoPersonalizacao(grupo: GrupoPersonalizacao) {
  const titulo = grupo.titulo
    .trim()
    .replace(/^escolha\s+(?:(?:a|o|as|os)\s+)?/i, "");

  return titulo
    ? `${titulo.charAt(0).toLocaleUpperCase("pt-BR")}${titulo.slice(1)}`
    : grupo.titulo;
}

const formatarPreco = (valor: number) =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(valor);

export default function ProdutoCard({ produto }: { produto: Produto }) {
  const { adicionarItem } = useSacola();
  const variacoes = useMemo(
    () =>
      [...produto.produto_variacoes].sort(
        (a, b) =>
          a.ordem_exibicao - b.ordem_exibicao || a.preco - b.preco,
      ),
    [produto.produto_variacoes],
  );
  const [variacaoId, setVariacaoId] = useState(variacoes[0]?.id ?? "");
  const [quantidade, setQuantidade] = useState(1);
  const [opcaoEscolhida, setOpcaoEscolhida] = useState("");
  const [detalhesPersonalizacao, setDetalhesPersonalizacao] =
    useState<DetalhePersonalizacao[] | null>(null);
  const [opcoesGruposSelecionadas, setOpcoesGruposSelecionadas] = useState<
    Record<string, string>
  >({});
  const [modalAberto, setModalAberto] = useState(false);
  const variacaoSelecionada =
    variacoes.find((variacao) => variacao.id === variacaoId) ?? variacoes[0];
  const menorPreco = Math.min(...variacoes.map((variacao) => variacao.preco));
  const temPrecosDiferentes =
    variacoes.length > 1 &&
    variacoes.some((variacao) => variacao.preco !== variacoes[0].preco);
  const opcoes = produto.opcoes_personalizacao ?? [];
  const gruposPersonalizacao = produto.grupos_personalizacao ?? [];
  const permiteRateio =
    gruposPersonalizacao.length === 0 &&
    variacaoSelecionada !== undefined &&
    variacaoSelecionada.unidades_por_item >= 20 &&
    opcoes.length > 0;
  const precisaEscolher =
    gruposPersonalizacao.length > 0
      ? gruposPersonalizacao.some(
          (grupo, indice) =>
            grupo.obrigatorio !== false &&
            !opcoesGruposSelecionadas[String(indice)],
        )
      : produto.exige_personalizacao &&
        opcoes.length > 0 &&
        !opcaoEscolhida &&
        !detalhesPersonalizacao;

  function selecionarVariacao(event: ChangeEvent<HTMLSelectElement>) {
    setVariacaoId(event.target.value);
    setDetalhesPersonalizacao(null);
  }

  function confirmarRateio(
    detalhes: Array<{ opcao: string; quantidade: number }>,
  ) {
    setDetalhesPersonalizacao(detalhes);
    setOpcaoEscolhida("");
    setModalAberto(false);
  }

  function detalhesDosGruposSelecionados() {
    return gruposPersonalizacao.flatMap((grupo, indice) => {
      const opcao = opcoesGruposSelecionadas[String(indice)];
      return opcao
        ? [{ grupo: nomeGrupoPersonalizacao(grupo), opcao }]
        : [];
    });
  }

  function adicionar() {
    if (!variacaoSelecionada || precisaEscolher) return;

    const detalhesGrupos =
      gruposPersonalizacao.length > 0
        ? detalhesDosGruposSelecionados()
        : null;
    const textoGrupos = detalhesGrupos
      ?.map(({ grupo, opcao }) => `${grupo}: ${opcao}`)
      .join(" | ");
    const opcao = detalhesGrupos
      ? `grupos:${JSON.stringify(detalhesGrupos)}`
      : detalhesPersonalizacao
        ? `rateio:${JSON.stringify(detalhesPersonalizacao)}`
        : opcaoEscolhida || "sem-personalizacao";
    const idLocal = [
      produto.id,
      variacaoSelecionada.id,
      encodeURIComponent(opcao),
    ].join(":");

    adicionarItem({
      idLocal,
      produto,
      variacao: variacaoSelecionada,
      quantidade,
      opcaoEscolhida: detalhesGrupos
        ? textoGrupos || null
        : detalhesPersonalizacao
          ? null
          : opcaoEscolhida || null,
      detalhesPersonalizacao:
        detalhesGrupos ?? detalhesPersonalizacao,
      precoUnitario: variacaoSelecionada.preco,
    });
    setQuantidade(1);
  }

  return (
    <article className="overflow-hidden rounded-3xl bg-white shadow-[0_8px_24px_rgba(74,43,23,0.07)]">
      {produto.imagem_url && (
        <div className="relative h-48 w-full bg-[#F3E9DC]">
          <Image
            src={produto.imagem_url}
            alt={produto.nome}
            fill
            unoptimized
            sizes="(max-width: 448px) 100vw, 448px"
            className="object-cover"
          />
        </div>
      )}
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold leading-snug">{produto.nome}</h2>
          </div>
          {variacaoSelecionada && (
            <span className="shrink-0 rounded-full bg-[#FBF5E9] px-3 py-1.5 text-sm font-bold text-[#5C2D16]">
              {temPrecosDiferentes
                ? `A partir de ${formatarPreco(menorPreco)}`
                : formatarPreco(variacaoSelecionada.preco)}
            </span>
          )}
        </div>
        {produto.descricao && (
          <p className="mt-2 text-sm leading-relaxed text-[#765D50]">
            {produto.descricao}
          </p>
        )}

        {variacoes.length > 0 ? (
          <label className="mt-4 block">
            <span className="mb-1.5 block text-xs font-semibold text-[#765D50]">
              Escolha o tamanho
            </span>
            <select
              value={variacaoSelecionada?.id}
              onChange={selecionarVariacao}
              className="w-full rounded-xl border border-[#E9DED0] bg-white px-3 py-2.5 text-sm text-[#2C1810] outline-none focus:border-[#B87A3D]"
            >
              {variacoes.map((variacao) => (
                <option key={variacao.id} value={variacao.id}>
                  {variacao.nome} · {formatarPreco(variacao.preco)}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p className="mt-4 text-sm text-[#8A766A]">
            Pacotes indisponíveis no momento.
          </p>
        )}

        {gruposPersonalizacao.length > 0 && variacaoSelecionada && (
          <div className="mt-4 space-y-4">
            {gruposPersonalizacao.map((grupo, indice) => {
              const chaveGrupo = String(indice);
              const opcaoSelecionada = opcoesGruposSelecionadas[chaveGrupo];
              return (
                <fieldset key={`${grupo.titulo}-${indice}`}>
                  <legend className="mb-2 text-xs font-semibold text-[#765D50]">
                    {grupo.titulo}
                    {grupo.obrigatorio !== false ? " (obrigatório)" : ""}
                  </legend>
                  <div className="flex flex-wrap gap-2">
                    {grupo.opcoes.map((opcao) => {
                      const selecionada = opcaoSelecionada === opcao;
                      return (
                        <button
                          key={opcao}
                          type="button"
                          aria-pressed={selecionada}
                          onClick={() =>
                            setOpcoesGruposSelecionadas((atuais) => ({
                              ...atuais,
                              [chaveGrupo]: opcao,
                            }))
                          }
                          className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                            selecionada
                              ? "border-[#5C2D16] bg-[#5C2D16] text-white"
                              : "border-[#E9DED0] text-[#5C2D16] hover:border-[#B87A3D]"
                          }`}
                        >
                          {opcao}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              );
            })}
          </div>
        )}

        {gruposPersonalizacao.length === 0 &&
          opcoes.length > 0 &&
          variacaoSelecionada && (
          <div className="mt-4 space-y-3">
            <div>
              <p className="mb-2 text-xs font-semibold text-[#765D50]">
                Escolha um sabor
                {produto.exige_personalizacao ? " (obrigatório)" : ""}
              </p>
              <div className="flex flex-wrap gap-2">
                {opcoes.map((opcao) => {
                  const selecionada = opcaoEscolhida === opcao;
                  return (
                    <button
                      key={opcao}
                      type="button"
                      aria-pressed={selecionada}
                      onClick={() => {
                        setOpcaoEscolhida(opcao);
                        setDetalhesPersonalizacao(null);
                      }}
                      className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                        selecionada
                          ? "border-[#5C2D16] bg-[#5C2D16] text-white"
                          : "border-[#E9DED0] text-[#5C2D16] hover:border-[#B87A3D]"
                      }`}
                    >
                      {opcao}
                    </button>
                  );
                })}
              </div>
              </div>

            {permiteRateio && (
              <div>
                <button
                  type="button"
                  onClick={() => setModalAberto(true)}
                  className="w-full rounded-xl border border-dashed border-[#B87A3D] px-3 py-2.5 text-sm font-semibold text-[#5C2D16] transition hover:bg-[#FBF5E9]"
                >
                  Dividir recheios (mín. 10 un. por sabor)
                </button>
                {detalhesPersonalizacao && (
                  <p className="mt-2 text-xs text-[#765D50]">
                    {detalhesPersonalizacao
                      .map((detalhe) =>
                        "quantidade" in detalhe
                          ? `${detalhe.opcao}: ${detalhe.quantidade}`
                          : `${detalhe.grupo}: ${detalhe.opcao}`,
                      )
                      .join(" · ")}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        <div className="mt-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 rounded-full bg-[#FBF5E9] p-1">
            <button
              type="button"
              aria-label={`Diminuir quantidade de ${produto.nome}`}
              onClick={() => setQuantidade((atual) => Math.max(1, atual - 1))}
              className="rounded-full p-2 text-[#5C2D16] hover:bg-white"
            >
              <Minus size={16} />
            </button>
            <span className="min-w-4 text-center text-sm font-bold">
              {quantidade}
            </span>
            <button
              type="button"
              aria-label={`Aumentar quantidade de ${produto.nome}`}
              onClick={() => setQuantidade((atual) => atual + 1)}
              className="rounded-full p-2 text-[#5C2D16] hover:bg-white"
            >
              <Plus size={16} />
            </button>
          </div>
          <button
            type="button"
            disabled={!variacaoSelecionada || precisaEscolher}
            onClick={adicionar}
            className="inline-flex items-center gap-2 rounded-full bg-[#5C2D16] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#744027] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <ShoppingBag size={16} aria-hidden="true" />
            Adicionar
          </button>
        </div>
      </div>

      {variacaoSelecionada && modalAberto && (
        <ModalRateioRecheios
          key={variacaoSelecionada.id}
          aberto={modalAberto}
          variacao={variacaoSelecionada}
          opcoes={opcoes}
          aoFechar={() => setModalAberto(false)}
          aoConfirmar={confirmarRateio}
        />
      )}
    </article>
  );
}
