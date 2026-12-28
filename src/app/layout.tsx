import type { Metadata } from "next";
import "./globals.css";
import { SacolaProvider } from "@/context/SacolaContext";
import NavegacaoInferior from "@/components/NavegacaoInferior";

const description =
  "Bolos, pães e sabores artesanais feitos com carinho para deixar seu dia mais especial";

export const metadata: Metadata = {
  title: "Delícias da Lolô | Vitrine",
  description,
  openGraph: { description },
  twitter: { description },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className="h-full antialiased">
      <body className="min-h-full bg-[#efe6d8] text-[#2C1810]">
        <SacolaProvider>
          <div className="mx-auto min-h-screen max-w-md bg-[#FBF5E9] shadow-sm">
            {children}
          </div>
          <NavegacaoInferior />
        </SacolaProvider>
      </body>
    </html>
  );
}
