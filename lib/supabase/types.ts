// Tipos do banco — mantidos manualmente, alinhados ao schema.sql (a verdade).
// Por enquanto cobre o que as Fases 0/1 tocam (enums + profile).
// As demais tabelas/views entram conforme cada fase, sem alterar o schema.

export type AppRole = 'admin' | 'consultor'

export type Profile = {
  id: string
  nome: string
  role: AppRole
  ativo: boolean
  created_at: string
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
    }
    Views: Record<string, never>
    Functions: Record<string, never>
    Enums: {
      app_role: AppRole
    }
  }
}
