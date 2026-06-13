// Tipos do banco — mantidos manualmente, alinhados ao schema.sql (a verdade).
// Crescem fase a fase, sem nunca alterar o schema.
// Cobertura atual: profile (F1) + lookups/fato da importação (F2).

export type AppRole = 'admin' | 'consultor'
export type MedicoClasse = 'A' | 'B' | 'C'
export type FollowStatus = 'pendente' | 'feito' | 'cancelado'
export type DemandaTipo = 'demanda' | 'objecao'
export type DemandaStatus = 'aberta' | 'resolvida'

export type Profile = {
  id: string
  nome: string
  role: AppRole
  ativo: boolean
  created_at: string
}

export type Especialidade = {
  id: string
  nome: string
}

export type Convenio = {
  id: string
  sigla: string
  descricao: string | null
}

export type Exame = {
  id: string
  descricao: string
}

export type Medico = {
  id: string
  nome: string
  nome_norm: string | null
  especialidade_id: string | null
  clinica: string | null
  telefone: string | null
  email: string | null
  endereco: string | null
  regiao: string | null
  classe: MedicoClasse | null
  responsavel_id: string | null
  observacoes: string | null
  created_at: string
}

export type Importacao = {
  id: string
  arquivo: string | null
  competencia: string
  linhas_total: number
  criado_por: string | null
  created_at: string
}

export type Solicitacao = {
  id: string
  medico_id: string
  exame_id: string
  convenio_id: string
  competencia: string
  quantidade: number
  importacao_id: string | null
}

export type Visita = {
  id: string
  medico_id: string
  consultor_id: string
  data: string
  apresentado: string | null
  reacao: string | null
  proximo_passo: string | null
  created_at: string
}

export type FollowUp = {
  id: string
  medico_id: string
  visita_id: string | null
  data_prevista: string
  objetivo: string | null
  status: FollowStatus
  responsavel_id: string | null
  created_at: string
}

export type Demanda = {
  id: string
  medico_id: string
  tipo: DemandaTipo
  descricao: string
  status: DemandaStatus
  origem_visita_id: string | null
  created_at: string
}

// Views de análise (schema.sql). Rodam como o dono da view (bypassa RLS das
// tabelas-base) — esperado: o consultor precisa enxergar a base toda.
export type VRankingExameMedico = {
  medico_id: string
  medico: string
  exame_id: string
  exame: string
  total: number
}

export type VMedicoResumo = {
  medico_id: string
  nome: string
  especialidade_id: string | null
  responsavel_id: string | null
  classe: MedicoClasse | null
  total_exames: number
  media_mes: number | null
  ultima_visita: string | null
  dias_sem_visita: number | null
}

export type VMedicoVolumeMes = {
  medico_id: string
  competencia: string
  quantidade: number
}

export type VMedicoConvenioPrincipal = {
  medico_id: string
  convenio: string
  qtd: number
  pct: number
}

export type Database = {
  public: {
    Tables: {
      profile: {
        Row: Profile
        Insert: {
          id: string
          nome?: string
          role?: AppRole
          ativo?: boolean
          created_at?: string
        }
        Update: Partial<Profile>
        Relationships: []
      }
      especialidade: {
        Row: Especialidade
        Insert: { id?: string; nome: string }
        Update: Partial<Especialidade>
        Relationships: []
      }
      convenio: {
        Row: Convenio
        Insert: { id?: string; sigla: string; descricao?: string | null }
        Update: Partial<Convenio>
        Relationships: []
      }
      exame: {
        Row: Exame
        Insert: { id?: string; descricao: string }
        Update: Partial<Exame>
        Relationships: []
      }
      medico: {
        Row: Medico
        // nome_norm é preenchido por trigger no banco — não enviar.
        Insert: {
          id?: string
          nome: string
          especialidade_id?: string | null
          clinica?: string | null
          telefone?: string | null
          email?: string | null
          endereco?: string | null
          regiao?: string | null
          classe?: MedicoClasse | null
          responsavel_id?: string | null
          observacoes?: string | null
          created_at?: string
        }
        Update: Partial<Omit<Medico, 'id' | 'nome_norm'>>
        Relationships: []
      }
      importacao: {
        Row: Importacao
        Insert: {
          id?: string
          arquivo?: string | null
          competencia: string
          linhas_total?: number
          criado_por?: string | null
          created_at?: string
        }
        Update: Partial<Importacao>
        Relationships: []
      }
      solicitacao: {
        Row: Solicitacao
        Insert: {
          id?: string
          medico_id: string
          exame_id: string
          convenio_id: string
          competencia: string
          quantidade?: number
          importacao_id?: string | null
        }
        Update: Partial<Solicitacao>
        Relationships: []
      }
      visita: {
        Row: Visita
        Insert: {
          id?: string
          medico_id: string
          consultor_id: string
          data?: string
          apresentado?: string | null
          reacao?: string | null
          proximo_passo?: string | null
          created_at?: string
        }
        Update: Partial<Visita>
        Relationships: []
      }
      follow_up: {
        Row: FollowUp
        Insert: {
          id?: string
          medico_id: string
          visita_id?: string | null
          data_prevista: string
          objetivo?: string | null
          status?: FollowStatus
          responsavel_id?: string | null
          created_at?: string
        }
        Update: Partial<FollowUp>
        Relationships: []
      }
      demanda: {
        Row: Demanda
        Insert: {
          id?: string
          medico_id: string
          tipo?: DemandaTipo
          descricao: string
          status?: DemandaStatus
          origem_visita_id?: string | null
          created_at?: string
        }
        Update: Partial<Demanda>
        Relationships: []
      }
    }
    Views: {
      v_medico_resumo: {
        Row: VMedicoResumo
        Relationships: []
      }
      v_ranking_exame_medico: {
        Row: VRankingExameMedico
        Relationships: []
      }
      v_medico_volume_mes: {
        Row: VMedicoVolumeMes
        Relationships: []
      }
      v_medico_convenio_principal: {
        Row: VMedicoConvenioPrincipal
        Relationships: []
      }
    }
    Functions: {
      // Exames que os pares da especialidade pedem e este médico pede
      // pouco/nada, por prioridade (score = gap × penetração).
      oportunidades_medico: {
        Args: { p_medico: string }
        Returns: {
          exame: string
          qtd_medico: number
          penetracao: number
          media_qtd_peer: number
          score: number
        }[]
      }
    }
    Enums: {
      app_role: AppRole
      medico_classe: MedicoClasse
      follow_status: FollowStatus
      demanda_tipo: DemandaTipo
      demanda_status: DemandaStatus
    }
  }
}
