"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Copy, LoaderCircle } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { confirmarPixPeloCliente } from "@/lib/pedidos";

interface PixQrCodeBoxProps {
  pedidoId: string;
  payloadPix: string;
  valor: number;
  codigoPedido: string;
  clienteNome: string;
  descricaoPagamento: string;
  onConfirmado?: () => void;
}

const formatarPreco = (valor: number) =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(valor);

export default function PixQrCodeBox({
  pedidoId,
  payloadPix,
  valor,
  codigoPedido,
  clienteNome,
  descricaoPagamento,
  onConfirmado,
}: PixQrCodeBoxProps) {
  const [copiado, setCopiado] = useState(false);
  const [confirmado, setConfirmado] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");

  async function copiarCodigo() {
    setErro("");
    setCopiado(false);
    try {
      await navigator.clipboard.writeText(payloadPix);
      setCopiado(true);
    } catch (error) {
      console.error("Não foi possível copiar o código Pix.", error);
      setErro("Não foi possível copiar automaticamente. Selecione e copie o código.");
    }
  }

  async function confirmarPagamento() {
    setCarregando(true);
    setErro("");
    try {
      await confirmarPixPeloCliente(pedidoId);
      try {
        void fetch("/api/notificar-pedido", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tipo_notificacao: "pagamento_informado",
            codigo_pedido: codigoPedido,
            cliente_nome: clienteNome,
            descricao_pagamento: descricaoPagamento,
            valor_informado: valor,
          }),
        }).catch(() => {});
      } catch {
        // A notificação não deve impedir a confirmação do pagamento.
      }
      setConfirmado(true);
      onConfirmado?.();
    } catch (error) {
      console.error("Não foi possível confirmar o Pix do cliente.", error);
      setErro(
        error instanceof Error
          ? error.message
          : "Não foi possível avisar sobre o pagamento.",
      );
    } finally {
      setCarregando(false);
    }
  }

  return (
    <section className="rounded-3xl border border-[#E9DED0] bg-white p-5 text-center shadow-sm">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#B87A3D]">
        Pagamento via Pix
      </p>
      <h2 className="mt-1 text-xl font-bold text-[#2C1810]">
        {formatarPreco(valor)}
      </h2>
      <p className="mt-1 text-sm text-[#765D50]">
        Escaneie o QR Code ou copie o código Pix.
      </p>

      <div className="mx-auto mt-5 flex w-fit rounded-2xl border border-[#F0E7DB] bg-white p-3">
        <QRCodeSVG
          value={payloadPix}
          size={208}
          level="M"
          includeMargin
          bgColor="#FFFFFF"
          fgColor="#2C1810"
          title="QR Code para pagamento Pix"
        />
      </div>

      <label className="mt-5 block text-left text-xs font-semibold text-[#765D50]">
        Pix Copia e Cola
        <textarea
          readOnly
          value={payloadPix}
          rows={4}
          className="mt-1.5 w-full resize-none rounded-xl border border-[#E9DED0] bg-[#FBF5E9] p-3 text-xs leading-relaxed text-[#5C2D16] outline-none"
        />
      </label>

      <button
        type="button"
        onClick={copiarCodigo}
        className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#5C2D16] px-4 py-3 text-sm font-semibold text-[#5C2D16] transition hover:bg-[#FBF5E9]"
      >
        {copiado ? <Check size={17} /> : <Copy size={17} />}
        {copiado ? "Copiado!" : "Copiar código Pix"}
      </button>

      {erro && (
        <p role="alert" className="mt-3 text-left text-sm text-red-700">
          {erro}
        </p>
      )}

      {confirmado ? (
        <p
          role="status"
          className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800"
        >
          Recebemos seu aviso. O pagamento será validado pela loja.
        </p>
      ) : (
        <button
          type="button"
          onClick={confirmarPagamento}
          disabled={carregando}
          className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#5C2D16] px-4 py-3.5 font-semibold text-white transition hover:bg-[#744027] disabled:cursor-wait disabled:opacity-70"
        >
          {carregando && <LoaderCircle size={17} className="animate-spin" />}
          ✅ Já fiz o Pix
        </button>
      )}

      <Link
        href="/meus-pedidos"
        className="mt-4 inline-block text-xs font-semibold text-[#765D50] underline underline-offset-2"
      >
        Acompanhar validação do pagamento
      </Link>
    </section>
  );
}
