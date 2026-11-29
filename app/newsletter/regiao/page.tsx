import { Recado } from '@/components/newsletter/recado'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Onde você mora? — Cruz Vermelha RJ', robots: { index: false } }

const BOTAO = 'flex min-h-14 w-full items-center justify-center rounded-lg px-6 py-3 text-center text-lg font-semibold transition hover:opacity-90'

/**
 * A pergunta da primeira mensagem da sequência de boas-vindas: "você mora no estado do Rio de Janeiro?".
 *
 * A PÁGINA NÃO GRAVA NADA. Mostra dois botões grandes; a resposta é o POST que o botão envia para
 * /api/newsletter/regiao (o porquê está lá). Formulários comuns, sem JavaScript, um toque por resposta.
 */
export default async function Regiao({ searchParams }: { searchParams: Promise<{ t?: string; ok?: string }> }) {
  const { t, ok } = await searchParams
  const token = (t ?? '').trim()

  if (ok === 'rj' || ok === 'fora') {
    return (
      <Recado tom="confirmado" titulo="Anotado, obrigado!">
        <p>{ok === 'rj'
          ? 'Você passa a receber também os avisos de cursos presenciais e de voluntariado no Rio.'
          : 'Você continua recebendo os guias e as orientações, que servem para qualquer cidade.'}</p>
        <p>Pode fechar esta página.</p>
      </Recado>
    )
  }

  if (!/^[0-9a-f]{48}$/.test(token)) {
    return (
      <Recado tom="erro" titulo="Link inválido">
        <p>Este endereço não parece um link válido.</p>
        <p>Se copiou e colou da mensagem, confira se veio inteiro: links longos às vezes quebram em duas linhas.</p>
      </Recado>
    )
  }

  return (
    <Recado
      tom="aguardando"
      titulo="Você mora no estado do Rio de Janeiro?"
      acao={
        <div className="grid w-full max-w-sm gap-3">
          <form action="/api/newsletter/regiao" method="post">
            <input type="hidden" name="t" value={token} />
            <input type="hidden" name="r" value="rj" />
            <button type="submit" className={`${BOTAO} bg-primary text-primary-foreground`}>Sim, moro no estado do Rio</button>
          </form>
          <form action="/api/newsletter/regiao" method="post">
            <input type="hidden" name="t" value={token} />
            <input type="hidden" name="r" value="fora" />
            <button type="submit" className={`${BOTAO} border-2 border-foreground bg-background text-foreground`}>Não, moro em outro lugar</button>
          </form>
        </div>
      }
    >
      <p>Os cursos presenciais e o voluntariado da filial acontecem no Rio. Com a sua resposta, mandamos só o que serve para você.</p>
    </Recado>
  )
}
