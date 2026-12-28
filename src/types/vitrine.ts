export interface Negocio {
  id: string;
  slug: string;
  nome: string;
  subtitulo: string | null;
  banner_url?: string | null;
  taxa_entrega_padrao?: number;
  dias_semana_bloqueados?: number[];
  datas_bloqueadas?: { inicio: string; fim: string; motivo?: string }[];
  limites_diarios_categoria?: Record<string, number>;
  pix_chave: string | null;
  pix_tipo_chave: string | null;
  pix_nome_recebedor: string | null;
  pix_cidade: string | null;
  ativo: boolean;
}

export type ModalidadeRecebimento = "Entrega" | "Retirada";
export type PercentualSinal = 50 | 100;
export type StatusPagamentoSaldo =
  | "Não aplicável"
  | "Pendente"
  | "Aguardando validação"
  | "Pago";

export type MetodoPagamentoSaldo =
  | "Pix"
  | "Dinheiro na retirada"
  | "Cartão";

export interface ProdutoVariacao {
  id: string;
  produto_id: string;
  nome: string;
  preco: number;
  unidades_por_item: number;
  disponivel: boolean;
  ordem_exibicao: number;
}

export interface GrupoPersonalizacao {
  titulo: string;
  obrigatorio?: boolean;
  opcoes: string[];
}

export type DetalhePersonalizacao =
  | { grupo: string; opcao: string }
  | { opcao: string; quantidade: number };

export interface Produto {
  id: string;
  negocio_id: string;
  categoria: string;
  nome: string;
  descricao: string | null;
  opcoes_personalizacao: string[];
  grupos_personalizacao?: GrupoPersonalizacao[];
  exige_personalizacao: boolean;
  imagem_url: string | null;
  disponivel: boolean;
  ordem_exibicao: number;
  produto_variacoes: ProdutoVariacao[];
}

export interface ItemSacola {
  idLocal: string;
  produto: Produto;
  variacao: ProdutoVariacao;
  quantidade: number;
  opcaoEscolhida: string | null;
  detalhesPersonalizacao: DetalhePersonalizacao[] | null;
  precoUnitario: number;
}
