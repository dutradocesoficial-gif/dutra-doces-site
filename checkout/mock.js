/*
 * Dutra Doces · Checkout — MODO DE TESTE (MOCK)
 * Só é carregado quando DUTRA_CONFIG.MOCK = true. Simula os endpoints do n8n com dados falsos.
 * As contas abaixo existem SÓ para simular o servidor; a página em si não calcula preço.
 *
 * Links de teste:
 *   ?p=mock-cartao     aguardando pagamento, forma cartão (cartão aprovado)
 *   ?p=mock-recusado   cartão é recusado
 *   ?p=mock-pix        Pix vira "pago" 15 s depois de gerado
 *   ?p=mock-sinal      Pix 50/50, etiqueta "Sinal 50%"
 *   ?p=mock-saldo      saldo do 50/50 (só Pix integral)
 *   ?p=mock-analise    cartão fica "em análise" e aprova 15 s depois
 *   ?p=mock-expirando  reserva acaba em 40 s (para ver a expiração com a página aberta)
 *   ?p=mock-expirado   link expirado
 *   ?p=mock-invalido   link inválido
 *   ?p=mock-offline    simula falha de rede
 */
window.DutraMock = (function () {
  'use strict';
  var pedidos = {};
  var MIN = 60000;

  function iso(ms) {
    // ISO com fuso de Brasília (-03:00), como o n8n deve devolver
    var d = new Date(ms - 3 * 3600000);
    return d.toISOString().replace(/\.\d{3}Z$/, '-03:00');
  }
  function r2(v) { return Math.round(v * 100) / 100; }

  function novo(token) {
    var base = {
      numero: 1042, primeiro_nome: 'Ana',
      itens: [{ nome: 'Mistão Clássico 150', quantidade: 1 }],
      quantidade_total: 150, data_entrega: '23/12', modalidade: 'entrega',
      subtotal: 225.00, frete: 18.00, desconto: 0, valor_total: 243.00, valor_a_pagar: 243.00,
      parcela: 'integral', forma_pagamento: 'cartao', formas_permitidas: ['cartao', 'pix_integral', 'pix_50'],
      entrega: { modalidade: 'entrega', endereco: 'Rua 1500, 200, ap 301', bairro: 'Centro', cep: '88330000', janela: null, taxa: 15.00, editavel: true,
                 endereco_retirada: 'R. Monte Bonete, 136 - Monte Alegre, Camboriú' },
      bairros_atendidos: [
        { bairro: 'Monte Alegre', cidade: 'Camboriú', valor: 12.50 }, { bairro: 'Centro', cidade: 'Balneário Camboriú', valor: 15.00 },
        { bairro: 'Barra Sul', cidade: 'Balneário Camboriú', valor: 17.50 }, { bairro: 'Pioneiros', cidade: 'Balneário Camboriú', valor: 20.00 }
      ]
    };
    base.frete = 15.00; base.valor_total = 240.00; base.valor_a_pagar = 240.00;
    var reg = { status: 'aguardando_pagamento', expira: Date.now() + 58 * MIN, pedido: base, pixEm: null, pagoEm: null, cartao: 'pago' };
    switch (token) {
      case 'mock-cartao': break;
      case 'mock-recusado': reg.cartao = 'recusado'; break;
      case 'mock-analise': reg.cartao = 'em_analise'; break;
      case 'mock-pix': aplicarForma(base, 'pix_integral'); break;
      case 'mock-sinal':
        base.itens = [{ nome: 'Bombons finos sortidos', quantidade: 2 }, { nome: 'Brigadeiro gourmet', quantidade: 100 }];
        base.quantidade_total = 160; base.modalidade = 'retirada'; base.frete = 0; base.entrega.modalidade = 'retirada'; base.subtotal = 312.00; base.data_entrega = '24/12';
        aplicarForma(base, 'pix_50'); break;
      case 'mock-saldo':
        base.modalidade = 'retirada'; base.frete = 0; base.subtotal = 312.00; base.data_entrega = '24/12';
        base.entrega.modalidade = 'retirada'; base.entrega.editavel = false; base.bairros_atendidos = [];
        aplicarForma(base, 'pix_50');
        base.parcela = 'saldo'; base.forma_pagamento = 'pix_integral'; base.formas_permitidas = ['pix_integral'];
        base.valor_a_pagar = r2(base.valor_total - r2(base.valor_total / 2)); break;
      case 'mock-expirando': reg.expira = Date.now() + 40000; break;
      case 'mock-expirado': reg.status = 'expirado'; reg.expira = Date.now() - MIN; break;
      default: return null;
    }
    return reg;
  }

  // Simula o servidor recalculando (5% de desconto no Pix, metade no 50/50)
  function aplicarForma(p, forma) {
    var pix = forma !== 'cartao';
    p.forma_pagamento = forma;
    p.desconto = pix ? r2(p.subtotal * 0.05) : 0;
    p.valor_total = r2(p.subtotal + p.frete - p.desconto);
    p.parcela = forma === 'pix_50' ? 'sinal' : 'integral';
    p.valor_a_pagar = forma === 'pix_50' ? r2(p.valor_total / 2) : p.valor_total;
  }

  function reg(token) {
    if (!(token in pedidos)) pedidos[token] = novo(token);
    var r = pedidos[token];
    if (r && r.status === 'aguardando_pagamento') {
      if (r.pagoEm && Date.now() >= r.pagoEm) r.status = 'pago';
      else if (Date.now() >= r.expira) r.status = 'expirado';
    }
    return r;
  }

  function qrFalso() {
    // Desenho de QR só para teste (não é um Pix válido)
    var n = 25, c = '', seed = 7;
    function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
    function finder(x, y) { return '<rect x="' + x + '" y="' + y + '" width="7" height="7"/><rect x="' + (x + 1) + '" y="' + (y + 1) + '" width="5" height="5" fill="#fff"/><rect x="' + (x + 2) + '" y="' + (y + 2) + '" width="3" height="3"/>'; }
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
      var emFinder = (x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9);
      if (!emFinder && rnd() > 0.52) c += '<rect x="' + x + '" y="' + y + '" width="1" height="1"/>';
    }
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 ' + (n + 2) + ' ' + (n + 2) + '" shape-rendering="crispEdges"><rect x="-1" y="-1" width="' + (n + 2) + '" height="' + (n + 2) + '" fill="#fff"/><g fill="#231f20">' + c + finder(0, 0) + finder(n - 7, 0) + finder(0, n - 7) + '</g></svg>';
    return 'data:image/svg+xml,' + encodeURIComponent(svg);
  }

  function resposta(status, json) {
    return new Promise(function (ok, falha) {
      setTimeout(function () {
        if (status >= 400) falha(Object.assign({ status: status }, json));
        else ok(JSON.parse(JSON.stringify(json)));
      }, 450 + Math.random() * 400);
    });
  }
  function erro(status, codigo, msg, extra) { return resposta(status, Object.assign({ erro: codigo, mensagem: msg }, extra || {})); }

  /* ---------- Pedido direto (sem link): catálogo e criação ----------
   * Mesmos mistões e bairros do banco (tabelas produtos e frete_bairros) em 29/11/2026.
   * Para testar data lotada, escolha qualquer dia 25. Dia 26: cai na aprovação da equipe.
   */
  var MISTOES = [
    ['combo-50-classicos', 50, 110, 'Clássicos', '25 Brigadeiros + 25 Beijinhos'],
    ['combo-50-gourmet', 50, 110, 'Misto Gourmet', '20 Brigadeiros + 15 Leite Ninho com Nutella + 15 Churros'],
    ['combo-50-finos', 50, 110, 'Seleção Finos', '20 Bombons de Morango + 15 Trufas de Maracujá + 15 Prestígios'],
    ['combo-100-chocolovers', 100, 190, 'Especial Chocolate', '30 Brigadeiros + 25 Sensação + 25 Cacau 50% + 20 Oreo'],
    ['combo-100-misto-fino', 100, 190, 'Misto & Finos', '30 Brigadeiros + 25 Leite Ninho com Nutella + 25 Bombons de Morango + 20 Roche'],
    ['combo-100-tradicional', 100, 190, 'Tradicional', '30 Brigadeiros + 30 Beijinhos + 20 Casadinhos + 20 Cajuzinhos'],
    ['combo-150-tradicional', 150, 250, 'Festa Tradicional', '50 Brigadeiros + 40 Beijinhos + 30 Bicho de Pé + 30 Casadinhos'],
    ['combo-150-gourmet-finos', 150, 250, 'Gourmet & Finos', '40 Brigadeiros + 30 Ninho com Nutella + 30 Churros + 25 Bombom Morango + 25 Bombom Uva'],
    ['combo-150-variado', 150, 250, 'Mix Clássico & Amendoim', '40 Brigadeiros + 30 Beijinhos + 30 Paçoca + 25 Charge + 25 Coco Queimado'],
    ['combo-200-tradicional', 200, 400, 'Mega Festa', '60 Brigadeiros + 50 Beijinhos + 30 Casadinhos + 30 Bicho de Pé + 30 Cajuzinhos'],
    ['combo-200-premium', 200, 400, 'Premium Eventos', '40 Bombom Morango + 40 Nozes + 40 Roche + 40 Ninho com Nutella + 40 Brigadeiros'],
    ['combo-200-gourmet', 200, 400, 'Seleção Gourmet', '50 Brigadeiros + 40 Ninho com Nutella + 40 Churros + 35 Oreo + 35 Torta de Limão'],
    ['combo-250-gala', 250, 500, 'Gala Finos', '50 Bombom Morango + 50 Bombom Uva + 50 Nozes + 50 Trufa Maracujá + 50 Trufa Laka'],
    ['combo-250-tradicional', 250, 500, 'Grande Evento', '80 Brigadeiros + 60 Beijinhos + 40 Casadinhos + 40 Bicho de Pé + 30 Coco Queimado'],
    ['combo-250-completo', 250, 500, 'Mix da Casa', '60 Brigadeiros + 50 Ninho com Nutella + 50 Bombom Morango + 45 Churros + 45 Beijinhos']
  ];
  var BAIRROS = [
    ['Estados', 'Balneário Camboriú', 12.5], ['Monte Alegre', 'Camboriú', 12.5], ['Municípios', 'Balneário Camboriú', 12.5],
    ['Tabuleiro', 'Camboriú', 12.5], ['Barra', 'Balneário Camboriú', 15], ['Centro', 'Balneário Camboriú', 15],
    ['Iate Clube', 'Balneário Camboriú', 15], ['Jardim Iate Clube', 'Balneário Camboriú', 15], ['Nações', 'Balneário Camboriú', 15],
    ['Vila Real', 'Balneário Camboriú', 15], ['Ariribá', 'Balneário Camboriú', 17.5], ['Barra Sul', 'Balneário Camboriú', 17.5],
    ['Nova Esperança', 'Balneário Camboriú', 17.5], ['São Judas Tadeu', 'Balneário Camboriú', 17.5],
    ['Várzea do Ranchinho', 'Balneário Camboriú', 17.5], ['Pioneiros', 'Balneário Camboriú', 20]
  ].map(function (b) { return { bairro: b[0], cidade: b[1], valor: b[2] }; });
  var RETIRADA = 'R. Monte Bonete, 136 - Monte Alegre, Camboriú';
  var seqPedido = 1100;

  // Mesma regra do fn_data_minima: até 11h → amanhã; depois → depois de amanhã; acima de 200 doces → mínimo 3 dias.
  function diaLocal(somaDias) {
    var d = new Date(Date.now() - 3 * 3600000); d.setUTCDate(d.getUTCDate() + somaDias);
    return d.toISOString().slice(0, 10);
  }
  function dataMinima(doces) {
    var agora = new Date(Date.now() - 3 * 3600000);
    var hm = agora.getUTCHours() * 60 + agora.getUTCMinutes();
    var dias = hm <= 11 * 60 ? 1 : 2;
    if (doces > 200) dias = Math.max(dias, 3);
    return diaLocal(dias);
  }
  function catalogo() {
    return {
      agora: iso(Date.now()),
      mistoes: MISTOES.map(function (m) {
        return { codigo: m[0], doces: m[1], preco: m[2], titulo: m[3], composicao: m[4], data_minima: dataMinima(m[1]) };
      }),
      data_minima: dataMinima(50),
      bairros: BAIRROS, janelas: { entrega: ['10h às 12h', '14h às 16h', '18h às 19h'], retirada: ['12h às 13h', '16h às 17h'] }, endereco_retirada: RETIRADA, desconto_pix_percentual: 5, minutos_reserva: 60
    };
  }
  function cpfOk(c) {
    if (!/^\d{11}$/.test(c) || /^(\d)\1{10}$/.test(c)) return false;
    for (var t = 9; t < 11; t++) { var s = 0; for (var i = 0; i < t; i++) s += +c[i] * (t + 1 - i); if (((s * 10) % 11) % 10 !== +c[t]) return false; }
    return true;
  }
  function criarPedido(c) {
    if (c.site) return erro(400, 'dados_invalidos', 'Não foi possível concluir o pedido.');
    var m = MISTOES.filter(function (x) { return x[0] === c.codigo; })[0];
    if (!m) return erro(400, 'produto_invalido', 'Esse mistão não está mais disponível. Escolha outro.');
    if (String(c.nome || '').trim().split(/\s+/).length < 2) return erro(400, 'dados_invalidos', 'Informe nome e sobrenome.', { campo: 'nome' });
    var tel = String(c.whatsapp || '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');
    if (tel.length !== 11) return erro(400, 'telefone_invalido', 'Informe o WhatsApp com DDD.');
    if (!cpfOk(String(c.cpf || ''))) return erro(400, 'cpf_invalido', 'CPF inválido.');
    var JAN = { entrega: ['10h às 12h', '14h às 16h', '18h às 19h'], retirada: ['12h às 13h', '16h às 17h'] };
    if ((JAN[c.modalidade] || []).indexOf(c.janela) < 0) return erro(400, 'dados_invalidos', 'Escolha o horário.', { campo: 'janela' });
    var min = dataMinima(m[1]);
    if (!c.data_entrega || c.data_entrega < min) return erro(400, 'antes_do_prazo', 'Para esse mistão, a primeira data é ' + min.slice(8, 10) + '/' + min.slice(5, 7) + '.', { data_minima: min });
    var frete = 0, bairro = null;
    if (c.modalidade === 'entrega') {
      var b = BAIRROS.filter(function (x) { return x.bairro === c.bairro; })[0];
      if (!b) return erro(400, 'fora_da_area', 'Ainda não entregamos nesse bairro. Você pode escolher retirada em ' + RETIRADA + '.');
      if (String(c.endereco || '').trim().length < 6) return erro(400, 'endereco_invalido', 'Informe rua, número e complemento.');
      if (String(c.cep || '').length !== 8) return erro(400, 'cep_invalido', 'Informe um CEP com 8 números.');
      frete = b.valor; bairro = b.bairro;
    }
    if (c.data_entrega.slice(8, 10) === '25') {
      var d0 = c.data_entrega;
      return erro(409, 'sem_vaga', 'Essa data já está lotada.', { proximas_datas: [1, 2, 3].map(function (n) {
        var d = new Date(d0 + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10);
      }) });
    }
    var numero = ++seqPedido;
    if (c.data_entrega.slice(8, 10) === '26') {
      return resposta(200, { aprovacao: true, numero: numero, mensagem: 'Essa data está quase cheia. Nossa equipe vai confirmar a vaga e te mandar o link de pagamento no WhatsApp.' });
    }
    var token = 'mock-site-' + numero;
    var p = {
      numero: numero, primeiro_nome: String(c.nome).trim().split(/\s+/)[0],
      itens: [{ nome: 'Combo ' + m[1] + ' · ' + m[3] + ' (' + m[4] + ')', quantidade: 1 }],
      quantidade_total: m[1], data_entrega: c.data_entrega.slice(8, 10) + '/' + c.data_entrega.slice(5, 7), modalidade: c.modalidade,
      subtotal: m[2], frete: frete, desconto: 0, valor_total: m[2] + frete, valor_a_pagar: m[2] + frete,
      parcela: 'integral', forma_pagamento: 'pix_integral', formas_permitidas: ['cartao', 'pix_integral', 'pix_50'],
      entrega: { modalidade: c.modalidade, endereco: c.endereco || null, bairro: bairro, cep: c.cep || null, janela: null, taxa: frete, editavel: true, endereco_retirada: RETIRADA },
      bairros_atendidos: BAIRROS
    };
    aplicarForma(p, 'pix_integral');
    pedidos[token] = { status: 'aguardando_pagamento', expira: Date.now() + 60 * MIN, pedido: p, pixEm: null, pagoEm: null, cartao: 'pago' };
    return resposta(200, { token: token, numero: numero });
  }

  function chamar(metodo, rota, corpo) {
    var partes = rota.split('?');
    var nome = partes[0];
    if (nome === 'checkout-catalogo') return resposta(200, catalogo());
    if (nome === 'checkout-novo') return criarPedido(corpo || {});
    var token = corpo && corpo.token || new URLSearchParams(partes[1] || '').get('p') || '';
    if (token === 'mock-offline') {
      return new Promise(function (ok, falha) { setTimeout(function () { falha({ rede: true }); }, 700); });
    }
    var r = reg(token);
    if (!r) return erro(404, 'link_invalido', 'Não encontramos este pedido.');

    if (nome === 'checkout-dados') {
      return resposta(200, { status: r.status, agora: iso(Date.now()), expira_em: iso(r.expira), pedido: r.pedido });
    }
    if (nome === 'checkout-status') return resposta(200, { status: r.status });

    if (r.status === 'expirado') return erro(410, 'link_expirado', 'Sua reserva expirou.');

    if (nome === 'checkout-forma') {
      if (r.pixEm) return erro(409, 'pagamento_ja_iniciado', 'O Pix já foi gerado para este pedido. Para trocar a forma, fale com a gente.');
      if (r.pedido.formas_permitidas.indexOf(corpo.forma_pagamento) < 0) return erro(400, 'forma_invalida', 'Esta forma de pagamento não está disponível.');
      aplicarForma(r.pedido, corpo.forma_pagamento);
      return resposta(200, r.pedido);
    }
    if (nome === 'checkout-entrega') {
      var p = r.pedido;
      if (r.pixEm || !p.entrega.editavel) return erro(409, 'pagamento_ja_iniciado', 'O pagamento já foi iniciado. Para mudar a entrega, fale com a gente no WhatsApp.');
      if (corpo.modalidade === 'retirada') {
        p.frete = 0; p.entrega.endereco = null; p.entrega.bairro = null; p.entrega.cep = null;
      } else {
        var b = p.bairros_atendidos.filter(function (x) { return x.bairro === corpo.bairro; })[0];
        if (!b) return erro(400, 'fora_da_area', 'Ainda não entregamos nesse bairro. Você pode escolher retirada.');
        if (String(corpo.cep || '').length !== 8) return erro(400, 'cep_invalido', 'Informe um CEP com 8 números.');
        p.frete = b.valor; p.entrega.endereco = corpo.endereco; p.entrega.bairro = b.bairro; p.entrega.cep = corpo.cep;
      }
      p.modalidade = corpo.modalidade; p.entrega.modalidade = corpo.modalidade; p.entrega.taxa = p.frete;
      aplicarForma(p, p.forma_pagamento);
      return resposta(200, p);
    }
    if (nome === 'checkout-pix') {
      r.pedido.entrega.editavel = false;
      if (!r.pixEm) { r.pixEm = Date.now(); r.pagoEm = Date.now() + 15000; }
      return resposta(200, {
        qr_code_texto: '00020126580014br.gov.bcb.pix0136TESTE-DUTRA-DOCES-NAO-PAGUE52040000530398654' + r.pedido.valor_a_pagar.toFixed(2) + '5802BR5911DUTRA DOCES6008CAMBORIU62070503***6304ABCD',
        qr_code_imagem: qrFalso(),
        valor: r.pedido.valor_a_pagar,
        expira_em: iso(r.expira)
      });
    }
    if (nome === 'checkout-parcelas') {
      var v = r.pedido.valor_a_pagar, opcoes = [];
      for (var n = 1; n <= 10; n++) {
        var total = n <= 3 ? v : r2(v * Math.pow(1.0299, n) * 0.0299 / (Math.pow(1.0299, n) - 1) * n);
        opcoes.push({ parcelas: n, valor_parcela: r2(total / n), total: total });
      }
      return resposta(200, { opcoes: opcoes });
    }
    if (nome === 'checkout-cartao') {
      if (!corpo.cartao_criptografado) return erro(400, 'cartao_invalido', 'Dados do cartão inválidos.');
      if (r.cartao === 'recusado') return resposta(200, { status: 'recusado', mensagem: 'Pagamento não autorizado pelo banco emissor. Tente outro cartão ou pague com Pix.' });
      if (r.cartao === 'em_analise') { r.pagoEm = Date.now() + 15000; return resposta(200, { status: 'em_analise', mensagem: 'Seu pagamento está em análise pela operadora. Avisaremos assim que for aprovado.' }); }
      r.status = 'pago';
      return resposta(200, { status: 'pago', mensagem: 'Pagamento aprovado!' });
    }
    return erro(404, 'rota_desconhecida', 'Rota de teste desconhecida.');
  }

  return { chamar: chamar };
})();
