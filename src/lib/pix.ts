export interface GerarPayloadPixInput {
  chave: string;
  tipoChave: string;
  nomeRecebedor: string;
  cidade: string;
  valor: number;
  txid: string;
}

function campo(id: string, valor: string) {
  const tamanho = new TextEncoder().encode(valor).length;
  if (tamanho > 99) {
    throw new Error(`O campo Pix ${id} excede o limite de 99 caracteres.`);
  }
  return `${id}${String(tamanho).padStart(2, "0")}${valor}`;
}

function normalizarTextoPix(valor: string, limite: number, padrao: string) {
  const normalizado = valor
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, limite)
    .trim();

  return normalizado || padrao;
}

function normalizarChave(chave: string, tipoChave: string) {
  const chaveLimpa = chave.trim();
  switch (tipoChave.toLowerCase()) {
    case "telefone": {
      const digitos = chaveLimpa.replace(/\D/g, "");
      const semPais = digitos.startsWith("55")
        ? digitos.slice(2)
        : digitos;
      const numeroNacional = semPais.startsWith("0")
        ? semPais.slice(1)
        : semPais;
      return numeroNacional ? `+55${numeroNacional}` : "";
    }
    case "cpf":
    case "cnpj":
      return chaveLimpa.replace(/\D/g, "");
    case "email":
      return chaveLimpa.toLowerCase();
    default:
      return chaveLimpa;
  }
}

function crc16Ccitt(valor: string) {
  let crc = 0xffff;
  const bytes = new TextEncoder().encode(valor);

  for (const byte of bytes) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc =
        (crc & 0x8000) !== 0
          ? ((crc << 1) ^ 0x1021) & 0xffff
          : (crc << 1) & 0xffff;
    }
  }

  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function gerarPayloadPix({
  chave,
  tipoChave,
  nomeRecebedor,
  cidade,
  valor,
  txid,
}: GerarPayloadPixInput) {
  const chaveNormalizada = normalizarChave(chave, tipoChave);
  if (!chaveNormalizada) {
    throw new Error("Informe uma chave Pix válida para gerar o pagamento.");
  }
  if (!Number.isFinite(valor) || valor < 0) {
    throw new Error("O valor do Pix deve ser um número válido e não negativo.");
  }

  const dadosConta = [
    campo("00", "br.gov.bcb.pix"),
    campo("01", chaveNormalizada),
  ].join("");
  const txidNormalizado =
    txid.replace(/[^a-zA-Z0-9]/g, "").slice(0, 25) || "***";
  const dadosAdicionais = campo("05", txidNormalizado);

  const payload = [
    campo("00", "01"),
    campo("01", "11"),
    campo("26", dadosConta),
    campo("52", "0000"),
    campo("53", "986"),
    ...(valor > 0 ? [campo("54", valor.toFixed(2))] : []),
    campo("58", "BR"),
    campo("59", normalizarTextoPix(nomeRecebedor, 25, "DELICIAS DA LOLO")),
    campo("60", normalizarTextoPix(cidade, 15, "BRASIL")),
    campo("62", dadosAdicionais),
    "6304",
  ].join("");

  return `${payload}${crc16Ccitt(payload)}`;
}
