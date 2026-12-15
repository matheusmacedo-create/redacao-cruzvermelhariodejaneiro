import 'server-only'
import { createClient as clienteAvulso } from '@supabase/supabase-js'
import { publicSupabaseEnv } from '@/lib/supabase/env'

/**
 * Confirma que quem assina é a própria pessoa, como na assinatura de ofícios
 * (app/actions/oficios.ts): a senha é conferida num cliente avulso, sem mexer
 * na sessão do navegador, e a sessão aberta para isso é encerrada logo em
 * seguida. Mora fora do arquivo de actions para não virar uma action que o
 * navegador possa chamar.
 */
export async function conferirSenha(email: string, userId: string, senha: string) {
  const { url, key } = publicSupabaseEnv()
  if (!url || !key) throw new Error('Configuração do Supabase incompleta.')
  const avulso = clienteAvulso(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } })
  const { data, error } = await avulso.auth.signInWithPassword({ email, password: senha })
  if (error || data.user?.id !== userId) throw new Error('Senha incorreta. A assinatura não foi registrada.')
  await avulso.auth.signOut({ scope: 'local' }).catch(() => undefined)
}
