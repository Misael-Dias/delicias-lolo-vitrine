import { Suspense } from "react";
import { notFound } from "next/navigation";
import MeusPedidosVitrine from "@/components/MeusPedidosVitrine";
import { supabase } from "@/lib/supabase";

interface MeusPedidosPageProps {
  searchParams: Promise<{
    telefone?: string | string[];
    codigo?: string | string[];
  }>;
}

function primeiroParametro(valor: string | string[] | undefined) {
  return Array.isArray(valor) ? valor[0] ?? "" : valor ?? "";
}

async function CarregarMeusPedidos({
  searchParams,
}: MeusPedidosPageProps) {
  const slug = process.env.NEXT_PUBLIC_NEGOCIO_SLUG || "delicias-da-lolo";
  const { data: negocio, error } = await supabase
    .from("negocios")
    .select(
      "id, slug, nome, subtitulo, banner_url, taxa_entrega_padrao, dias_semana_bloqueados, datas_bloqueadas, limites_diarios_categoria, pix_chave, pix_tipo_chave, pix_nome_recebedor, pix_cidade, ativo",
    )
    .eq("slug", slug)
    .eq("ativo", true)
    .maybeSingle();

  if (error) {
    throw new Error(
      `Não foi possível carregar os dados da loja para acompanhar os pedidos: ${error.message}`,
    );
  }
  if (!negocio) {
    notFound();
  }

  const parametros = await searchParams;
  return (
    <MeusPedidosVitrine
      negocio={negocio}
      telefoneInicial={primeiroParametro(parametros.telefone)}
      codigoInicial={primeiroParametro(parametros.codigo)}
    />
  );
}

export default function MeusPedidosPage(props: MeusPedidosPageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center p-6 text-sm font-medium text-[#5C2D16]">
          Carregando seus pedidos...
        </div>
      }
    >
      <CarregarMeusPedidos searchParams={props.searchParams} />
    </Suspense>
  );
}
