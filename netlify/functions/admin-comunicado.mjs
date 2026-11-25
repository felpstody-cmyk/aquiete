/**
 * POST /api/admin-comunicado   (cabeçalho x-admin-token: ADMIN_TOKEN)
 *
 * Manda UMA mensagem de texto livre para uma lista de clientes.
 *
 * Por que existe: o sistema só sabia mandar mensagem presa a um evento
 * (carrinho parado, Pix gerado, pagamento, rastreio). Quando o estoque
 * acabou em 25/11/2026 e dezesseis pedidos ficaram esperando, não havia
 * como avisar essas pessoas antes delas cobrarem — e três delas foram
 * reclamar no Instagram, em público, uma de cada vez. Isto é para falar
 * antes de ser cobrado.
 *
 * NÃO é disparo em massa de propaganda. É aviso operacional para quem já
 * comprou, e por isso nem tem agendamento nem lista automática: quem
 * chama escolhe cada destinatário na mão.
 *
 * Corpo:
 *   {
 *     texto: "Oi {nome}, ...",          // {nome} vira o primeiro nome
 *     destinos: [
 *       { nome, telefone, referencia }  // referencia só pro log
 *     ],
 *     etapa: "comunicado",              // rótulo no log, opcional
 *     teste: true                       // manda SÓ pro primeiro da lista
 *   }
 *
 * O limite de LOTE é pequeno de propósito. A função do Netlify morre aos
 * 26 segundos e cada envio leva uns dois (a WAME confere se o número
 * existe antes de mandar). Mandar seis por chamada deixa folga; quem
 * chama repete com o resto da lista.
 */

import { enviarZap, pausa, zapAtivo } from './_lib/zap.mjs'
import { registrarZap } from './_lib/zaplog.mjs'

const LOTE = 6
const ESPERA = 1500

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type, x-admin-token',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (dados, status = 200) =>
  new Response(JSON.stringify(dados), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...CORS },
  })

/** "Maria Clara Lira" -> "Maria". Vazio se não der pra saber. */
const primeiroNome = (nome) => String(nome ?? '').trim().split(/\s+/)[0] || ''

export default async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS })
  if (req.method !== 'POST') return json({ erro: 'Use POST' }, 405)

  const esperado = process.env.ADMIN_TOKEN
  if (!esperado) return json({ erro: 'ADMIN_TOKEN não configurado no Netlify' }, 500)
  if (req.headers.get('x-admin-token') !== esperado) return json({ erro: 'Token inválido' }, 401)

  if (!zapAtivo()) return json({ erro: 'O WhatsApp da loja não está configurado' }, 503)

  let corpo
  try { corpo = await req.json() } catch { return json({ erro: 'JSON inválido' }, 400) }

  const texto = String(corpo.texto ?? '').trim()
  if (!texto) return json({ erro: 'Faltando o texto da mensagem' }, 400)

  const etapa = String(corpo.etapa ?? 'comunicado').slice(0, 20)
  const todos = Array.isArray(corpo.destinos) ? corpo.destinos : []
  if (!todos.length) return json({ erro: 'Faltando a lista de destinos' }, 400)

  // `teste` manda só pro primeiro: serve pra ver como a mensagem chega
  // no celular antes de ela ir pra lista inteira.
  const fila = corpo.teste === true ? todos.slice(0, 1) : todos.slice(0, LOTE)

  const resultados = []
  for (const [i, d] of fila.entries()) {
    const nome = String(d?.nome ?? '').trim()
    const telefone = String(d?.telefone ?? '').trim()
    const referencia = String(d?.referencia ?? '').trim()

    if (!telefone) {
      resultados.push({ nome, referencia, enviado: false, erro: 'sem telefone' })
      continue
    }

    const personalizado = texto.replace(/\{nome\}/g, primeiroNome(nome))
    const r = await enviarZap({ telefone, texto: personalizado }).catch((e) => ({
      enviado: false, erro: String(e?.message || e),
    }))

    resultados.push({
      nome, referencia,
      enviado: Boolean(r?.enviado),
      erro: r?.erro || '',
    })

    await registrarZap({ referencia, nome, telefone, etapa, resultado: r }).catch(() => {})

    // Espaça os envios. Rajada no mesmo minuto é o que o WhatsApp lê como
    // comportamento de robô, e é a conta da loja que paga por isso.
    if (i < fila.length - 1) await pausa(ESPERA)
  }

  return json({
    ok: true,
    enviados: resultados.filter((r) => r.enviado).length,
    falharam: resultados.filter((r) => !r.enviado).length,
    // Quantos ficaram de fora deste lote, pra quem chamou saber que
    // precisa repetir com o resto.
    sobraram: corpo.teste === true ? 0 : Math.max(0, todos.length - fila.length),
    resultados,
  })
}

export const config = { path: '/api/admin-comunicado' }
