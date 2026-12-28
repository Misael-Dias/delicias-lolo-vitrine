import { Suspense } from "react";
import VitrineCatalogo from "@/components/VitrineCatalogo";
import { supabase } from "@/lib/supabase";
import type { Negocio, Produto } from "@/types/vitrine";

async function CarregarVitrine() {
  const slug = process.env.NEXT_PUBLIC_NEGOCIO_SLUG || "delicias-da-lolo";
  const { data: negocioData, error: erroNegocio } = await supabase
    .from("negocios")
    .select(
      "id, slug, nome, subtitulo, banner_url, taxa_entrega_padrao, dias_semana_bloqueados, datas_bloqueadas, limites_diarios_categoria, pix_chave, pix_tipo_chave, pix_nome_recebedor, pix_cidade, ativo",
    )
    .eq("slug", slug)
    .single();

  if (erroNegocio) {
    throw new Error(
      `Não foi possível carregar o negócio "${slug}": ${erroNegocio.message}`,
    );
  }

  const negocio = negocioData as Negocio;
  const { data: produtosData, error: erroProdutos } = await supabase
    .from("produtos")
    .select(
      "id, negocio_id, categoria, nome, descricao, opcoes_personalizacao, grupos_personalizacao, exige_personalizacao, imagem_url, disponivel, ordem_exibicao, produto_variacoes(id, produto_id, nome, preco, unidades_por_item, disponivel, ordem_exibicao)",
    )
    .eq("negocio_id", negocio.id)
    .eq("disponivel", true)
    .eq("produto_variacoes.disponivel", true)
    .order("ordem_exibicao", { ascending: true });

  if (erroProdutos) {
    throw new Error(
      `Não foi possível carregar os produtos: ${erroProdutos.message}`,
    );
  }

  const produtos: Produto[] = ((produtosData ?? []) as Produto[]).map(
    (produto) => ({
      ...produto,
      grupos_personalizacao: Array.isArray(produto.grupos_personalizacao)
        ? produto.grupos_personalizacao
        : [],
      produto_variacoes: [...(produto.produto_variacoes ?? [])].sort(
        (a, b) => a.ordem_exibicao - b.ordem_exibicao || a.preco - b.preco,
      ),
    }),
  );

  return <VitrineCatalogo negocio={negocio} produtos={produtos} />;
}

export default function Home() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center p-6 text-sm font-medium text-[#5C2D16]">
          A carregar o cardápio da Delícias da Lolô...
        </div>
      }
    >
      <CarregarVitrine />
    </Suspense>
  );
}