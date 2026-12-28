"use client";

import Link from "next/link";
import { useState } from "react";
import { ClipboardList, Home, ShoppingBag } from "lucide-react";
import SacolaDrawer from "@/components/SacolaDrawer";
import { useSacola } from "@/context/SacolaContext";

const formatarPreco = (valor: number) =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(valor);

export default function NavegacaoInferior() {
  const { totalItens, valorTotal } = useSacola();
  const [sacolaAberta, setSacolaAberta] = useState(false);

  return (
    <>
      <nav
        aria-label="Navegação principal"
        className="fixed bottom-0 left-1/2 z-40 grid w-full max-w-md -translate-x-1/2 grid-cols-3 border-t border-[#E9DED0] bg-white/95 px-2 pb-[env(safe-area-inset-bottom)] pt-2 shadow-[0_-6px_20px_rgba(44,24,16,0.08)] backdrop-blur"
      >
        <Link
          href="/"
          onClick={(event) => {
            if (window.location.pathname === "/") {
              event.preventDefault();
              window.scrollTo({ top: 0, behavior: "smooth" });
            }
          }}
          className="flex flex-col items-center gap-1 px-2 py-1.5 text-xs font-semibold text-[#5C2D16]"
        >
          <Home size={20} aria-hidden="true" />
          Início
        </Link>
        <button
          type="button"
          onClick={() => setSacolaAberta(true)}
          aria-label={`Sacola, ${totalItens} ${totalItens === 1 ? "item" : "itens"}, subtotal ${formatarPreco(valorTotal)}`}
          className="relative flex flex-col items-center gap-0.5 px-2 py-1.5 text-xs font-semibold text-[#5C2D16]"
        >
          <span className="relative">
            <ShoppingBag size={20} aria-hidden="true" />
            {totalItens > 0 && (
              <span className="absolute -right-2 -top-2 grid min-w-4 place-items-center rounded-full bg-[#B87A3D] px-1 text-[10px] leading-4 text-white">
                {totalItens}
              </span>
            )}
          </span>
          <span>Sacola · {formatarPreco(valorTotal)}</span>
        </button>
        <Link
          href="/meus-pedidos"
          className="flex flex-col items-center gap-1 px-2 py-1.5 text-xs font-semibold text-[#5C2D16]"
        >
          <ClipboardList size={20} aria-hidden="true" />
          Meus Pedidos
        </Link>
      </nav>
      <SacolaDrawer
        aberta={sacolaAberta}
        aoFechar={() => setSacolaAberta(false)}
      />
    </>
  );
}
