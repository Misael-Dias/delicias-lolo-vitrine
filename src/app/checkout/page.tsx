import { Suspense } from "react";
import { notFound } from "next/navigation";
import CheckoutVitrine from "@/components/CheckoutVitrine";
import { supabase } from "@/lib/supabase";

async function CarregarCheckout() {
  const slug = process.env.NEXT_PUBLIC_NEGOCIO_SLUG || "delicias-da-lolo";
  const { data, error } = await supabase
    .from("negocios")
    .select(
      "id, slug, nome, subtitulo, banner_url, taxa_entrega_padrao, dias_semana_bloqueados, datas_bloqueadas, limites_diarios_categoria, pix_chave, pix_tipo_chave, pix_nome_recebedor, pix_cidade, ativo",
    )
    .eq("slug", slug)
    .eq("ativo", true)
    .maybeSingle();

  if (error) {
    throw new Error(
      `Não foi possível carregar os dados da loja para o checkout: ${error.message}`,
    );
  }
  if (!data) {
    notFound();
  }

  return <CheckoutVitrine negocio={data} />;
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm font-medium text-[#5C2D16]">
          Carregando checkout...
        </div>
      }
    >
      <CarregarCheckout />
    </Suspense>
  );
}
