/**
 * /api/admin-zap   (cabeçalho x-admin-token: ADMIN_TOKEN)
 *
 * Lê e responde as conversas do WhatsApp da loja pela API da WAME.
 *
 * Por que existe: em 12/12/2026 a tela do celular que segura o chip da
 * loja quebrou inteira. A sessão continua de pé no servidor da WAME — foi
 * por ela que saíram os 14 avisos de rastreio no dia 10 — mas não havia
 * como LER o que os clientes respondiam. Mensagem de quem já comprou
 * ficava sem resposta, e é exatamente essa a pessoa que vai reclamar em
 * público.
 *
 * Isto é um proxy fino. Não guarda conversa nenhuma: pergunta pra WAME na
 * hora e devolve. Assim não existe uma segunda cópia do histórico pra
 * ficar desatualizada, e nada se perde se o blob sumir.
 *
 * O que a WAME oferece (docs/api):
 *   GET   /{key}/chat                      lista as conversas
 *   GET   /{key}/chat/{jid}?page=&limit=   as mensagens de uma
 *   GET   /{key}/message/{id}/media        baixa a mídia de uma mensagem
 *   GET   /{key}/contacts/{numero}         nome e foto
 *   PATCH /{key}/chat/{jid}?action=markRead&value=true
 *
 * A documentação imprime esses caminhos ora com "?" ora com "&" antes do
 * primeiro parâmetro. Em vez de apostar num, `tentarDoisJeitos` tenta o
 * certo e cai no outro se vier erro — custa uma chamada a mais só quando
 * o primeiro falha, e some sozinho quando a doc for corrigida.
 */

import { chamarInstancia, enviarZap, numeroZap, zapAtivo, reiniciarZap } from './_lib/zap.mjs'

/* Servidores da WAME que a documentação cita. A instância vive em UM
 * deles e "Instance not found" é o que o errado responde — mesmo com a
 * key certa, o que faz o erro parecer problema de credencial. A lista é
 * fechada de propósito: `host` manda a ZAP_KEY junto, e isso não pode
 * virar um jeito de apontar a chave pra um servidor qualquer. */
const HOSTS = {
  'us.api-wa.me': 'https://us.api-wa.me',
  'server.api-wa.me': 'https://server.api-wa.me',
  'server.wame.api.br': 'https://server.wame.api.br',
  'api-wa.me': 'https://api-wa.me',
  'wame.api.br': 'https://wame.api.br',
  'br.api-wa.me': 'https://br.api-wa.me',
  'eu.api-wa.me': 'https://eu.api-wa.me',
}

/** Mesma chamada de chamarInstancia, mas num servidor escolhido na mão. */
async function chamarEm(host, caminho) {
  const base = HOSTS[host]
  if (!base) return { ok: false, erro: 'host fora da lista' }
  try {
    const r = await fetch(`${base}/${process.env.ZAP_KEY}${caminho}`, {
      signal: AbortSignal.timeout ? AbortSignal.timeout(12000) : undefined,
    })
    const dados = await r.json().catch(() => ({}))
    return { ok: r.ok, http: r.status, dados }
  } catch (e) {
    return { ok: false, erro: e.message }
  }
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type, x-admin-token',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
}

const json = (dados, status = 200) =>
  new Response(JSON.stringify(dados), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...CORS },
  })

/**
 * O endereço de uma conversa no WhatsApp. Número vira jid; jid que já
 * veio pronto (inclusive de grupo, que acaba em @g.us) passa intacto.
 */
function paraJid(quem) {
  const cru = String(quem || '').trim()
  if (!cru) return ''
  if (cru.includes('@')) return cru
  const n = numeroZap(cru)
  return n ? `${n}@s.whatsapp.net` : ''
}

/** Tenta com "?" e, se a API reclamar, com "&". Devolve o que funcionar. */
async function tentarDoisJeitos(caminho, query, metodo = 'GET') {
  const comInterrogacao = query ? `${caminho}?${query}` : caminho
  const primeira = await chamarInstancia(comInterrogacao, metodo)
  if (primeira.ok || !query) return primeira
  const segunda = await chamarInstancia(`${caminho}&${query}`, metodo)
  return segunda.ok ? segunda : primeira
}

/* Só leitura, e só no que é conversa. O token de admin abre o painel
 * inteiro, mas isso não é motivo pra ele também poder reconfigurar a
 * instância da WAME por um atalho de diagnóstico. */
const CRU_LIBERADO = /^\/(chat|contacts|groups|instance|message)(\/|$|\?)/

export default async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS })

  const esperado = process.env.ADMIN_TOKEN
  if (!esperado) return json({ erro: 'ADMIN_TOKEN não configurado no Netlify' }, 500)
  if (req.headers.get('x-admin-token') !== esperado) return json({ erro: 'Token inválido' }, 401)
  if (!zapAtivo()) return json({ erro: 'O WhatsApp da loja não está configurado' }, 503)

  const url = new URL(req.url)

  /* ---------------- escrever ---------------- */
  if (req.method === 'POST') {
    let corpo
    try { corpo = await req.json() } catch { return json({ erro: 'JSON inválido' }, 400) }
    const acao = String(corpo.acao || '').trim()

    if (acao === 'responder') {
      const texto = String(corpo.texto || '').trim()
      const para = String(corpo.para || '').trim()
      if (!texto) return json({ erro: 'Faltando o texto' }, 400)
      if (!para) return json({ erro: 'Faltando pra quem' }, 400)
      // enviarZap já confere se o número tem WhatsApp e já registra o id
      // que o webhook usa depois pra marcar entregue/lida.
      const r = await enviarZap({ telefone: para, texto })
      return json({ ok: Boolean(r.enviado), ...r })
    }

    if (acao === 'lida') {
      const jid = paraJid(corpo.jid)
      if (!jid) return json({ erro: 'Faltando o jid' }, 400)
      const r = await tentarDoisJeitos(`/chat/${encodeURIComponent(jid)}`,
        'action=markRead&value=true', 'PATCH')
      return json({ ok: r.ok, erro: r.erro || '', dados: r.dados ?? null })
    }

    if (acao === 'restart') {
      const r = await reiniciarZap()
      return json(r)
    }

    return json({ erro: 'Ação desconhecida' }, 400)
  }

  if (req.method !== 'GET') return json({ erro: 'Use GET ou POST' }, 405)

  /* ---------------- ler ---------------- */
  const acao = String(url.searchParams.get('acao') || 'chats').trim()

  if (acao === 'chats') {
    const r = await chamarInstancia('/chat')
    if (!r.ok) return json({ erro: r.erro || 'a WAME recusou', dados: r.dados ?? null }, 502)
    return json({ ok: true, dados: r.dados })
  }

  if (acao === 'conversa') {
    const jid = paraJid(url.searchParams.get('jid'))
    if (!jid) return json({ erro: 'Faltando o jid' }, 400)
    const pagina = String(Number(url.searchParams.get('page') || 1) || 1)
    const limite = String(Math.min(Number(url.searchParams.get('limit') || 30) || 30, 100))
    const r = await tentarDoisJeitos(`/chat/${encodeURIComponent(jid)}`,
      `page=${pagina}&limit=${limite}`)
    if (!r.ok) return json({ erro: r.erro || 'a WAME recusou', dados: r.dados ?? null }, 502)
    return json({ ok: true, dados: r.dados })
  }

  if (acao === 'contato') {
    const n = numeroZap(url.searchParams.get('numero'))
    if (!n) return json({ erro: 'Número inválido' }, 400)
    const r = await chamarInstancia(`/contacts/${n}`)
    if (!r.ok) return json({ erro: r.erro || 'a WAME recusou' }, 502)
    return json({ ok: true, dados: r.dados })
  }

  if (acao === 'midia') {
    const id = String(url.searchParams.get('id') || '').trim()
    if (!id) return json({ erro: 'Faltando o id da mensagem' }, 400)
    // format=json devolve data:...;base64, que a tela joga direto num <img>
    // sem precisar de uma segunda rota autenticada pra servir binário.
    const r = await tentarDoisJeitos(`/message/${encodeURIComponent(id)}/media`, 'format=json')
    if (!r.ok) return json({ erro: r.erro || 'a WAME recusou' }, 502)
    return json({ ok: true, dados: r.dados })
  }

  /* Diagnóstico: deixa conferir um caminho da WAME sem precisar de deploy
   * pra cada tentativa. Foi assim que descobrimos qual host responde. */
  if (acao === 'cru') {
    const caminho = String(url.searchParams.get('caminho') || '').trim()
    if (!caminho.startsWith('/')) return json({ erro: 'caminho tem que começar com /' }, 400)
    if (!CRU_LIBERADO.test(caminho)) return json({ erro: 'caminho não liberado' }, 403)
    const r = await chamarInstancia(caminho)
    return json({ ok: r.ok, erro: r.erro || '', dados: r.dados ?? null })
  }

  /* Saúde ao vivo. O painel mostra o último valor CONHECIDO, que fica
   * dizendo "conectado" muito depois de a instância ter sumido. */
  if (acao === 'saude') {
    const r = await chamarInstancia('/instance/health')
    return json({ ok: r.ok, erro: r.erro || '', dados: r.dados ?? null })
  }

  /* Procura em qual servidor a instância está. Quando ela é movida, o
   * host antigo responde 404 "Instance not found" e tudo para de uma vez
   * sem nenhuma mensagem de erro útil. */
  if (acao === 'procurar') {
    const caminho = String(url.searchParams.get('caminho') || '/instance/health')
    if (!CRU_LIBERADO.test(caminho)) return json({ erro: 'caminho não liberado' }, 403)
    const nomes = Object.keys(HOSTS)
    const todos = await Promise.all(nomes.map((h) => chamarEm(h, caminho)))
    const achados = {}
    nomes.forEach((h, i) => {
      const r = todos[i]
      achados[h] = { ok: r.ok, http: r.http ?? null, erro: r.erro || '',
                     resumo: JSON.stringify(r.dados ?? null).slice(0, 300) }
    })
    return json({ ok: true, caminho, achados })
  }

  return json({ erro: 'Ação desconhecida' }, 400)
}

export const config = { path: '/api/admin-zap' }
