"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type {
  ItemSacola,
  Produto,
  ProdutoVariacao,
} from "@/types/vitrine";

interface SacolaContextValue {
  itens: ItemSacola[];
  adicionarItem: (item: ItemSacola) => void;
  alterarQuantidade: (idLocal: string, quantidade: number) => void;
  removerItem: (idLocal: string) => void;
  limparSacola: () => void;
  totalItens: number;
  valorTotal: number;
}

const STORAGE_KEY = "delicias-lolo-sacola";
const SacolaContext = createContext<SacolaContextValue | null>(null);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isProdutoVariacao(value: unknown): value is ProdutoVariacao {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.produto_id === "string" &&
    typeof value.nome === "string" &&
    typeof value.preco === "number" &&
    typeof value.unidades_por_item === "number" &&
    typeof value.disponivel === "boolean" &&
    typeof value.ordem_exibicao === "number"
  );
}

function isProduto(value: unknown): value is Produto {
  if (!isRecord(value)) return false;

  const gruposPersonalizacaoValidos =
    value.grupos_personalizacao === undefined ||
    (Array.isArray(value.grupos_personalizacao) &&
      value.grupos_personalizacao.every(
        (grupo: unknown) =>
          isRecord(grupo) &&
          typeof grupo.titulo === "string" &&
          (grupo.obrigatorio === undefined ||
            typeof grupo.obrigatorio === "boolean") &&
          Array.isArray(grupo.opcoes) &&
          grupo.opcoes.every((opcao: unknown) => typeof opcao === "string"),
      ));

  return (
    gruposPersonalizacaoValidos &&
    typeof value.id === "string" &&
    typeof value.negocio_id === "string" &&
    typeof value.categoria === "string" &&
    typeof value.nome === "string" &&
    (typeof value.descricao === "string" || value.descricao === null) &&
    Array.isArray(value.opcoes_personalizacao) &&
    value.opcoes_personalizacao.every(
      (opcao: unknown) => typeof opcao === "string",
    ) &&
    typeof value.exige_personalizacao === "boolean" &&
    (typeof value.imagem_url === "string" || value.imagem_url === null) &&
    typeof value.disponivel === "boolean" &&
    typeof value.ordem_exibicao === "number" &&
    Array.isArray(value.produto_variacoes) &&
    value.produto_variacoes.every(isProdutoVariacao)
  );
}

function isItemSacola(value: unknown): value is ItemSacola {
  if (!isRecord(value)) return false;

  const detalhesValidos =
    value.detalhesPersonalizacao === null ||
    (Array.isArray(value.detalhesPersonalizacao) &&
      value.detalhesPersonalizacao.every(
        (detalhe: unknown) =>
          isRecord(detalhe) &&
          typeof detalhe.opcao === "string" &&
          (typeof detalhe.grupo === "string" ||
            typeof detalhe.quantidade === "number"),
      ));

  return (
    typeof value.idLocal === "string" &&
    isProduto(value.produto) &&
    isProdutoVariacao(value.variacao) &&
    typeof value.quantidade === "number" &&
    Number.isInteger(value.quantidade) &&
    value.quantidade > 0 &&
    (typeof value.opcaoEscolhida === "string" ||
      value.opcaoEscolhida === null) &&
    detalhesValidos &&
    typeof value.precoUnitario === "number" &&
    Number.isFinite(value.precoUnitario)
  );
}

export function SacolaProvider({ children }: { children: ReactNode }) {
  const [itens, setItens] = useState<ItemSacola[]>([]);
  const [carregada, setCarregada] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const salva = window.localStorage.getItem(STORAGE_KEY);
        if (salva) {
          const dados: unknown = JSON.parse(salva);
          if (!Array.isArray(dados)) {
            throw new Error("O conteúdo salvo da sacola não é uma lista.");
          }
          const itensValidos = dados.filter(isItemSacola);
          if (itensValidos.length !== dados.length) {
            console.error(
              "A sacola salva contém itens inválidos; eles foram ignorados.",
            );
          }
          setItens(itensValidos);
        }
      } catch (error) {
        console.error("Não foi possível carregar a sacola salva.", error);
      } finally {
        setCarregada(true);
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!carregada) return;

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(itens));
    } catch (error) {
      console.error("Não foi possível salvar a sacola no navegador.", error);
    }
  }, [carregada, itens]);

  const adicionarItem = useCallback((item: ItemSacola) => {
    setItens((atuais) => {
      const existente = atuais.find((atual) => atual.idLocal === item.idLocal);
      if (!existente) return [...atuais, item];

      return atuais.map((atual) =>
        atual.idLocal === item.idLocal
          ? { ...atual, quantidade: atual.quantidade + item.quantidade }
          : atual,
      );
    });
  }, []);

  const alterarQuantidade = useCallback(
    (idLocal: string, quantidade: number) => {
      setItens((atuais) =>
        quantidade <= 0
          ? atuais.filter((item) => item.idLocal !== idLocal)
          : atuais.map((item) =>
              item.idLocal === idLocal ? { ...item, quantidade } : item,
            ),
      );
    },
    [],
  );

  const removerItem = useCallback((idLocal: string) => {
    setItens((atuais) => atuais.filter((item) => item.idLocal !== idLocal));
  }, []);

  const limparSacola = useCallback(() => setItens([]), []);

  const value = useMemo(
    () => ({
      itens,
      adicionarItem,
      alterarQuantidade,
      removerItem,
      limparSacola,
      totalItens: itens.reduce((total, item) => total + item.quantidade, 0),
      valorTotal: itens.reduce(
        (total, item) => total + item.precoUnitario * item.quantidade,
        0,
      ),
    }),
    [
      adicionarItem,
      alterarQuantidade,
      limparSacola,
      itens,
      removerItem,
    ],
  );

  return (
    <SacolaContext.Provider value={value}>{children}</SacolaContext.Provider>
  );
}

export function useSacola() {
  const context = useContext(SacolaContext);
  if (!context) {
    throw new Error("useSacola deve ser usado dentro de SacolaProvider.");
  }
  return context;
}
