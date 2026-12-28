import Image from "next/image";
import type { Negocio } from "@/types/vitrine";

export default function HeaderMarca({ negocio }: { negocio: Negocio }) {
  const bannerUrl = negocio.banner_url?.trim();

  return (
    <header
      className="relative overflow-hidden bg-[#5C2D16] px-5 pb-7 pt-8 text-white"
      style={{
        backgroundImage: bannerUrl
          ? `url(${JSON.stringify(bannerUrl)})`
          : undefined,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }}
    >
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          backgroundImage:
            "linear-gradient(to bottom, rgba(46, 26, 15, 0.45) 0%, rgba(46, 26, 15, 0.72) 100%)",
        }}
      />
      <div
        aria-hidden="true"
        className="absolute -right-14 -top-20 size-56 rounded-full border border-white/10"
      />

      <div className="relative flex items-center gap-4 pt-2">
        <Image
          src="/logo-delicias-lolo.jpeg"
          alt="Logo Delícias da Lolô"
          width={112}
          height={112}
          priority
          className="size-[92px] shrink-0 rounded-full border border-white/80 object-cover md:size-28"
          style={{ boxShadow: "0 4px 14px rgba(0, 0, 0, 0.35)" }}
        />
        <div className="min-w-0">
          <p
            className="text-xs font-semibold uppercase tracking-[0.2em] text-[#E8BC84]"
            style={{ textShadow: "0 2px 6px rgba(0, 0, 0, 0.55)" }}
          >
            Feito com carinho
          </p>
          <h1
            className="mt-1 text-2xl font-bold leading-tight"
            style={{ textShadow: "0 2px 6px rgba(0, 0, 0, 0.55)" }}
          >
            {negocio.nome}
          </h1>
          {negocio.subtitulo && (
            <p
              className="mt-1 text-sm text-white/80"
              style={{ textShadow: "0 2px 6px rgba(0, 0, 0, 0.55)" }}
            >
              {negocio.subtitulo}
            </p>
          )}
        </div>
      </div>
    </header>
  );
}
