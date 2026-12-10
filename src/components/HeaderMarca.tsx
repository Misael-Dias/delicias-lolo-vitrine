import Image from "next/image";
import Link from "next/link";
import { ClipboardList } from "lucide-react";
import type { Negocio } from "@/types/vitrine";

export default function HeaderMarca({ negocio }: { negocio: Negocio }) {
  return (
    <header className="relative overflow-hidden bg-[#5C2D16] px-5 pb-7 pt-8 text-white">
      <div
        aria-hidden="true"
        className="absolute -right-14 -top-20 size-56 rounded-full border border-white/10"
      />
      <Link
        href="/meus-pedidos"
        className="absolute right-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-2 text-xs font-medium text-white transition hover:bg-white/20"
      >
        <ClipboardList size={15} aria-hidden="true" />
        Meus Pedidos
      </Link>

      <div className="relative flex items-center gap-4 pt-7">
        <Image
          src="/logo-delicias-lolo.jpeg"
          alt="Logo Delícias da Lolô"
          width={76}
          height={76}
          priority
          className="size-[76px] shrink-0 rounded-full border-2 border-white/70 object-cover shadow-md"
        />
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#E8BC84]">
            Feito com carinho
          </p>
          <h1 className="mt-1 text-2xl font-bold leading-tight">{negocio.nome}</h1>
          {negocio.subtitulo && (
            <p className="mt-1 text-sm text-white/80">{negocio.subtitulo}</p>
          )}
        </div>
      </div>

      <div className="relative mt-5">
        <span
          className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ${
            negocio.ativo
              ? "bg-emerald-100 text-emerald-800"
              : "bg-red-100 text-red-800"
          }`}
        >
          <span
            aria-hidden="true"
            className={`size-2 rounded-full ${
              negocio.ativo ? "bg-emerald-600" : "bg-red-600"
            }`}
          />
          {negocio.ativo ? "Aberto para encomendas" : "Encomendas pausadas"}
        </span>
      </div>
    </header>
  );
}
