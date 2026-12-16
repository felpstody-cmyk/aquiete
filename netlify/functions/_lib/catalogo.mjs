/**
 * Fonte de verdade dos preços.
 *
 * Isto roda NO SERVIDOR. O preço que o navegador manda é ignorado —
 * sempre. Sem isso, qualquer pessoa abre o console e compra por R$ 1.
 */

/*
 * Oferta: o segundo frasco sai por R$ 14,91. O kit de 2 custa R$ 99,90 e
 * o avulso R$ 84,99, entao levar o segundo custa quase nada — e e essa
 * diferenca, posta lado a lado, que faz a pessoa subir de kit.
 *
 * Os valores aqui sao ANTES do cupom. Com o PRIMEIRA10 viram
 * 84,99 / 99,90 / 179,90, que sao os numeros que o cliente ve. Escolhidos
 * pra cair redondos depois do desconto.
 */
/**
 * Caixa e peso de cada kit, pesados na balança em 12/10/2026.
 *
 * É a mesma caixa para os três kits, 19 x 12 x 7 cm. O que muda é o peso.
 *
 * A transportadora cobra pelo maior entre o peso real e o cúbico
 * (volume / 6000). Nesta caixa o cúbico dá 266 g, então os kits de 1 e 2
 * são cobrados por 266 g e o de 4 pelos 380 g reais. Os três continuam
 * dentro de faixas baratas, e caixa menor não mudaria nada: abaixo de
 * 16 x 11 x 2 o cálculo sobe pro mínimo dos Correios de qualquer jeito.
 *
 * ---------------------------------------------------------------
 * `caixa` é o que a loja COTA. `caixaEnvio`, quando existe, é o que vai
 * declarado na ETIQUETA.
 *
 * Os dois existem porque o de 1 frasco passou a ir numa caixinha menor,
 * mas a loja continua cobrando pela caixa que cabe qualquer kit — a
 * diferença fica com a loja.
 *
 * Isso é seguro na direção certa e só nela: transportadora cobra a mais
 * quando você declara MENOS do que envia. Declarar o tamanho real, sendo
 * ele menor que o cotado, é o caso bom, e é o único jeito de a etiqueta
 * bater com o pacote se alguém medir no balcão.
 *
 * Nunca o contrário: `caixaEnvio` maior que `caixa` seria vender frete
 * barato e postar pacote grande, e aí a diferença vem cobrada depois.
 *
 * MEDIDO EM 30/10/2026: a caixa menor NÃO economiza frete.
 *
 * A caixinha de 1 frasco é 11 x 11 x 6,5. O cúbico dela cai de 266 g pra
 * 141 g, mas o peso real é 100 g e todas as faixas de preço cobrem os
 * dois. Cotado de verdade contra São Paulo e Mossoró, a diferença foi
 * ZERO em Jadlog, Loggi e Correios — um centavo na Azul e R$ 3 na JeT,
 * que ninguém escolhe porque custa o triplo.
 *
 * Então o `caixaEnvio` do kit de 1 está ligado por OUTRO motivo: a
 * etiqueta passa a declarar o pacote que de fato sai daqui. Se alguém
 * medir no balcão, confere. Não espere economia disto.
 *
 * O peso declarado também é folgado de propósito: a montada pesa 115 g
 * e vai como 150. Cotado em 115, 150 e 300 g contra os mesmos dois CEPs,
 * o preço foi IDÊNTICO nos três — a faixa cobre tudo isso. Margem de
 * graça, e o peso é o que mais costuma variar de uma montagem pra outra.
 *
 * Pra refazer a conta com outra caixa ou outro peso:
 *   /api/admin-envio?cep=01310100&c=11&l=11&a=7&p=0.15
 * ---------------------------------------------------------------
 */
export const KITS = {
  '1': { rotulo: '1 unidade',  unidades: 1, preco:  69.99, frete: 14.99,
         // Cota pela caixa grande, posta na pequena. Tudo arredondado
         // pra cima: 6,5 cm vira 7, e os 115 g pesados na balanca vao
         // declarados como 150. Pra menos a transportadora cobraria a
         // diferenca se medisse no balcao; pra mais nao custa nada, e
         // isso foi medido (ver abaixo).
         caixa:      { altura: 19, largura: 12, comprimento:  7, peso: 0.10 },
         caixaEnvio: { altura:  7, largura: 11, comprimento: 11, peso: 0.15 } },
  '2': { rotulo: '2 unidades', unidades: 2, preco: 129.90, frete: 0,
         caixa: { altura: 19, largura: 12, comprimento:  7, peso: 0.17 } },
  '4': { rotulo: '4 unidades', unidades: 4, preco: 199.90, frete: 0,
         caixa: { altura: 19, largura: 12, comprimento:  7, peso: 0.38 } },
}

/**
 * Order bump: mais um frasco, oferecido na hora de pagar.
 *
 * Aparece no pagamento e não na página de oferta de propósito. Ali a
 * pessoa ainda está decidindo se compra; aqui ela já decidiu, e um frasco
 * a mais é uma decisão pequena em cima de uma grande que já foi tomada.
 *
 * Os dois preços puxam pra lados diferentes, e isso é intencional:
 *
 *   kit 1 + 35,99  ->  120,97 por 2 frascos (frete cobrado)
 *                      fica R$ 8,93 ABAIXO do kit de 2. Quem escolheu 1
 *                      frasco já recusou o kit de 2 na oferta; 120,97 na
 *                      mão é melhor que 84,98, e o segundo frasco sai
 *                      R$ 34 abaixo do avulso.
 *
 *   kit 2 + 40,00  ->  169,90 por 3 frascos (frete grátis)
 *                      sai a 56,63 o frasco, ACIMA dos 49,98 do kit de 4.
 *                      Quem faz essa conta volta e sobe de kit, que é o
 *                      que a gente quer que aconteça.
 *
 * Não existe bump no kit de 4: a caixa cabe 4 frascos.
 *
 * Custa R$ 19 e mais nada. A caixa é a mesma de 1 a 4 frascos e o cubado
 * dela (0,266 kg) é o que a transportadora cobra em todas as faixas —
 * cotado em 02/11/2026 contra SP, Porto Alegre, Campo Grande, Fortaleza e
 * Manaus, o frete não muda com o frasco a mais.
 */
export const BUMP = {
  '1': { preco: 35.99, unidades: 1 },
  '2': { preco: 40.00, unidades: 1 },
}

/**
 * A caixa que cabe N frascos.
 *
 * Existe porque o bump muda a quantidade sem mudar o kit. O de 1 frasco
 * posta numa caixinha de 11 x 11 x 6,5 que não fecha com dois dentro, e
 * sem perguntar pela quantidade a etiqueta sairia declarando um pacote
 * que não existe.
 *
 * Escolhe a menor que serve. Como o cubado é o mesmo nas três, subir de
 * caixa aqui não muda o frete em nada — o que muda é a etiqueta bater com
 * o pacote se alguém medir no balcão.
 */
export function kitDaQuantidade(n) {
  const alvo = Math.max(1, Number(n) || 1)
  const ids = Object.keys(KITS).sort((a, b) => KITS[a].unidades - KITS[b].unidades)
  return KITS[ids.find((id) => KITS[id].unidades >= alvo) ?? ids[ids.length - 1]]
}

export const METODOS = new Set(['pix', 'card', 'boleto'])

/**
 * Cupons. O desconto incide só sobre o produto, nunca sobre o frete —
 * frete é custo real, desconto em cima dele sai do seu bolso duas vezes.
 *
 * Para desativar um cupom, troque `ativo` para false em vez de apagar:
 * assim os pedidos antigos continuam explicáveis.
 */
export const CUPONS = {
  /*
   * Religado em 02/11/2026, com um papel novo e estreito.
   *
   * Foi desligado em 05/10 porque a oferta virou o próprio compre-1-leve-2
   * e dar 10% por cima comia a margem duas vezes. Isso continua valendo
   * pra quem está comprando: ele não aparece em lugar nenhum da loja.
   *
   * Agora ele é a última carta do carrinho abandonado — vai só no terceiro
   * toque, no dia seguinte, pra quem já foi embora sem comprar. Ali os
   * 10% não disputam com a oferta: disputam com zero.
   *
   * O preço disso: código em link é público assim que sai. Quem receber
   * pode passar adiante, e quem digitar PRIMEIRA10 no checkout ganha os
   * 10% sem nunca ter abandonado nada. Pra fechar isso de verdade seria
   * preciso um código por pessoa, que é outra conversa.
   */
  PRIMEIRA10: { percentual: 0.10, rotulo: '10% na primeira compra', ativo: true },

  // Desligado — era so para o teste de compra real do dono.
  TESTEAQ0821: { percentual: 1.00, rotulo: 'Pedido de teste', ativo: false },
}

/**
 * Devolve o cupom válido ou null. Código inválido nunca derruba o pedido.
 *
 * Object.hasOwn é obrigatório: sem ele, um código como "constructor" ou
 * "toString" acharia uma propriedade herdada do prototype em vez de um cupom.
 */
export function acharCupom(codigo) {
  const chave = String(codigo ?? '').trim().toUpperCase()
  if (!chave || !Object.hasOwn(CUPONS, chave)) return null
  const cupom = CUPONS[chave]
  return cupom.ativo ? { codigo: chave, ...cupom } : null
}

/**
 * Frete do Norte.
 *
 * Mandar pro Norte custa muito mais que o frete padrão, e o frete grátis
 * dos kits de 2 e 4 comeria a margem inteira do pedido. Em vez de recusar
 * a venda, o pedido sai com frete cobrado nesses estados.
 *
 * As faixas são de CEP, não de nome de estado, porque nome vem do
 * formulário e dá pra digitar qualquer coisa:
 *   66000–69999  PA, AP, AM, RR e AC
 *   76800–76999  RO   (76000–76799 é Goiás e continua no frete normal)
 *   77000–77999  TO
 */
export const FRETE_NORTE = 19.99
const CEPS_NORTE = [[66000, 69999], [76800, 76999], [77000, 77999]]

export function ehNorte(cep) {
  const n = Number(String(cep ?? '').replace(/\D/g, '').slice(0, 5))
  if (!n) return false
  return CEPS_NORTE.some(([de, ate]) => n >= de && n <= ate)
}

/** Frete que vale pra esse kit nesse CEP. */
export function freteDoKit(kit, cep) {
  return ehNorte(cep) ? FRETE_NORTE : kit.frete
}

/**
 * Teto do frete que a loja banca nos kits anunciados com frete grátis.
 *
 * O frete grátis do kit de 2 e do de 4 foi desenhado pra um frete de uns
 * R$ 15, que é o que custa a esmagadora maioria dos destinos. Em
 * 10/11/2026 saiu uma etiqueta de R$ 62,87 pra Vitorino Freire, interior
 * do Maranhão: num pedido de R$ 126,83 líquido, com R$ 38 de frasco,
 * sobraram R$ 25,96 — menos que o custo de trazer o cliente. A venda deu
 * prejuízo.
 *
 * E não era erro de cotação. Cotadas as onze transportadoras no mesmo
 * dia pro mesmo pacote, a MAIS BARATA pedia R$ 59,84. É o preço do
 * lugar. Dos oito destinos reais que a loja já atendeu, seis ficam
 * abaixo de R$ 19 e só esse estoura.
 *
 * Por isso o frete grátis passou a ter teto. Até aqui a loja banca;
 * passou daqui, o cliente paga o frete INTEIRO, não a diferença — num
 * frete de R$ 60, bancar os primeiros R$ 20 ainda seria perder os R$ 20.
 *
 * Fora do teto ficam, como sempre estiveram, o kit de 1 (que já cobra
 * frete) e os CEPs do Norte (que têm preço próprio, FRETE_NORTE).
 *
 * SUBIU DE 20 PRA 21 EM 16/12/2026, quando a loja passou a postar em
 * Balneário Piçarras e a operar só com os Correios. Saindo de lá o PAC
 * custa R$ 20,62 pro Rio e pra Belo Horizonte — estourava o teto por 62
 * centavos, e como quem estoura paga o frete INTEIRO, o cliente de lá
 * veria "R$ 20,62" onde lia "frete grátis". Rio e BH são 9 das 30 vendas
 * da loja, então a conta é fácil: bancar uns R$ 4 a mais nesses pedidos
 * sai muito mais barato que perder o frete grátis em 30% das vendas.
 *
 * A proteção do caso do Maranhão (R$ 62,87) continua de pé: R$ 62 está
 * muito acima de 21 do mesmo jeito que estava acima de 20, e o cliente
 * continua pagando. O que mudou é só o caso que caía do lado errado por
 * centavos. Ver [[aquiete-mudou-para-picarras]].
 */
export const TETO_FRETE_GRATIS = 21

/** O kit depende do teto? Só os de frete grátis, e fora do Norte. */
export function freteTemTeto(kit, cep) {
  return kit.frete === 0 && !ehNorte(cep)
}

/**
 * Quanto o cliente paga de frete neste pedido.
 *
 * `envio` é a cotação JÁ CONFERIDA aqui no servidor, nunca o preço que o
 * navegador mandou. Sem ela cai na tabela fixa, que é o que mantém a
 * loja vendendo com o Melhor Envio fora do ar.
 */
export function freteCobrado(kit, cep, envio = null) {
  const cotado = envio && Number(envio.preco) > 0
    ? Number(Number(envio.preco).toFixed(2))
    : null
  if (!freteTemTeto(kit, cep)) return cotado ?? freteDoKit(kit, cep)
  return cotado !== null && cotado > TETO_FRETE_GRATIS ? cotado : 0
}

/** Monta o pedido a partir do id do kit. Lança se o kit não existir. */
/**
 * `envio` e a opcao ja CONFERIDA no Melhor Envio por quem chamou — nunca
 * o que o navegador mandou. Sem ela, cai na tabela fixa de sempre, que e
 * o que mantem a loja vendendo se a integracao estiver fora.
 */
export function montarPedido(kitId, metodo, codigoCupom, cep, envio = null, comBump = false) {
  const kit = KITS[String(kitId)]
  if (!kit) throw new ErroDeEntrada(`Kit inválido: ${kitId}`)
  if (!METODOS.has(metodo)) throw new ErroDeEntrada(`Método inválido: ${metodo}`)

  // `comBump` é só um sim/não do navegador. O preço e a quantidade saem
  // DAQUI, como todo o resto: o que vem da tela nunca entra na conta.
  const bump = comBump ? BUMP[String(kitId)] ?? null : null
  const unidades = kit.unidades + (bump?.unidades || 0)

  const cupom = acharCupom(codigoCupom)
  const centavos = (v) => Number(v.toFixed(2))
  // O desconto incide só no kit, nunca no bump: o bump JÁ é o desconto.
  // Dar cupom em cima dele seria descontar duas vezes a mesma coisa.
  const desconto = cupom ? centavos(kit.preco * cupom.percentual) : 0
  // Passa pelo teto: no kit de frete grátis a cotação só vira cobrança
  // quando estoura TETO_FRETE_GRATIS. Abaixo disso o `envio` continua
  // sendo guardado logo abaixo — a etiqueta precisa dele — mas não
  // entra no total.
  const frete = freteCobrado(kit, cep, envio)

  return {
    kitId: String(kitId),
    metodo,
    // Pela QUANTIDADE, não pelo rótulo do kit. O webhook do Asaas
    // reconstrói quantos frascos foram vendidos lendo esta frase, e a
    // etiqueta declara o que estiver aqui — "1 unidade" num pedido de
    // dois seria uma declaração errada, não um detalhe de texto.
    descricao: `Aquiete — ${unidades} ${unidades === 1 ? 'unidade' : 'unidades'}`,
    unidades,
    bump: bump ? { preco: bump.preco, unidades: bump.unidades } : null,
    subtotal: centavos(kit.preco + (bump?.preco || 0)),
    cupom: cupom?.codigo ?? null,
    desconto,
    frete,
    // Guardado pra etiqueta: na hora de postar ele precisa saber qual
    // servico o cliente pagou, nao so quanto.
    envio: envio ? { id: envio.id, nome: envio.nome, empresa: envio.empresa, prazo: envio.prazo } : null,
    total: centavos(kit.preco + (bump?.preco || 0) - desconto + frete),
  }
}

export class ErroDeEntrada extends Error {
  constructor(msg) { super(msg); this.name = 'ErroDeEntrada'; this.status = 400 }
}

/* ---------------- Validação dos dados do cliente ---------------- */

const digitos = (v) => String(v ?? '').replace(/\D/g, '')

export function cpfValido(valor) {
  const v = digitos(valor)
  if (v.length !== 11 || /^(\d)\1{10}$/.test(v)) return false
  for (let t = 9; t < 11; t++) {
    let soma = 0
    for (let i = 0; i < t; i++) soma += Number(v[i]) * (t + 1 - i)
    if (((soma * 10) % 11) % 10 !== Number(v[t])) return false
  }
  return true
}

export function validarCliente(c = {}) {
  const faltando = []
  if (!String(c.nome ?? '').trim().includes(' ')) faltando.push('nome completo')
  if (!cpfValido(c.cpf))                          faltando.push('CPF')
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(c.email ?? '')) faltando.push('e-mail')
  if (digitos(c.telefone).length < 10)            faltando.push('celular')
  if (digitos(c.cep).length !== 8)                faltando.push('CEP')
  for (const campo of ['rua', 'numero', 'bairro', 'cidade']) {
    if (!String(c[campo] ?? '').trim()) faltando.push(campo)
  }
  if (faltando.length) {
    throw new ErroDeEntrada(`Dados incompletos: ${faltando.join(', ')}`)
  }

  return {
    nome: String(c.nome).trim(),
    cpf: digitos(c.cpf),
    email: String(c.email).trim().toLowerCase(),
    telefone: digitos(c.telefone),
    cep: digitos(c.cep),
    rua: String(c.rua).trim(),
    numero: String(c.numero).trim(),
    complemento: String(c.complemento ?? '').trim(),
    bairro: String(c.bairro).trim(),
    cidade: String(c.cidade).trim(),
  }
}
