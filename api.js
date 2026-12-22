/* Comunicação com o servidor (Google Apps Script) ou com o modo demonstração */
var Demo = (function () {
  'use strict';
  var CHAVE = 'casa_demo_v3';
  var mem = null;
  var SENHA = '1234';

  function ler() { try { return JSON.parse(localStorage.getItem(CHAVE)); } catch (e) { return null; } }
  function gravar() {
    try { localStorage.setItem(CHAVE, JSON.stringify(mem)); }
    catch (e) { // sem espaço: apaga as fotos mais antigas e tenta de novo
      var ids = Object.keys(mem.fotos); ids.slice(0, Math.ceil(ids.length / 2)).forEach(function (k) { mem.fotos[k] = fotoFalsa('?'); });
      try { localStorage.setItem(CHAVE, JSON.stringify(mem)); } catch (e2) { /* segue só em memória */ }
    }
  }
  function fotoFalsa(letra) {
    var cores = { B: '#2f9e6e', D: '#7048e8', S: '#e8590c', E: '#1c7ed6' };
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="160"><rect width="120" height="160" fill="' + (cores[letra] || '#868e96') +
      '"/><circle cx="60" cy="62" r="30" fill="#fff" opacity=".85"/><rect x="22" y="100" width="76" height="60" rx="30" fill="#fff" opacity=".85"/>' +
      '<text x="60" y="74" font-size="30" text-anchor="middle" font-family="sans-serif" fill="#333">' + letra + '</text></svg>';
    return 'data:image/svg+xml;base64,' + btoa(svg);
  }
  function banco() {
    var key = function (t) { return Logica.TABELAS[t][0]; };
    return {
      all: function (t) { return (mem.tabelas[t] || []).map(function (r) { return Object.assign({}, r); }); },
      insert: function (t, o) { var r = {}; Logica.TABELAS[t].forEach(function (c) { r[c] = o[c] === undefined ? '' : String(o[c]); }); mem.tabelas[t].push(r); },
      update: function (t, id, p) { var r = mem.tabelas[t].filter(function (x) { return x[key(t)] === id; })[0]; if (r) Object.keys(p).forEach(function (k) { r[k] = String(p[k]); }); },
      remove: function (t, id) { mem.tabelas[t] = mem.tabelas[t].filter(function (x) { return x[key(t)] !== id; }); }
    };
  }
  function ambiente(relogio) {
    return {
      db: banco(), senhaPainel: SENHA,
      agora: relogio || function () { return new Date(); },
      fotos: {
        salvar: function (d) { var id = 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); mem.fotos[id] = d; return id; },
        ler: function (id) { return mem.fotos[id] || ''; }
      }
    };
  }
  // hora local de Recife -> Date
  function momento(data, min) { var p = data.split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2], 3, 0) + min * 60000); }
  function rnd(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }

  function criar() {
    var U = Logica.util;
    var hoje = U.fmtData(new Date());
    var inicio = U.somaDias(hoje, -14);
    mem = { tabelas: {}, fotos: {} };
    Object.keys(Logica.TABELAS).forEach(function (t) { mem.tabelas[t] = []; });
    var ini = Logica.dadosIniciais(true, inicio);
    ini.Config.forEach(function (c) {
      // ponto fictício (Esplanada, Brasília), só para a demonstração
      if (c.chave === 'casa_lat') c.valor = '-15.79900'; if (c.chave === 'casa_lng') c.valor = '-47.86400'; if (c.chave === 'bebe_nascimento') c.valor = U.somaDias(hoje, -20);
    });
    ini.RemediosBebe = [{ id: 'rb1', nome: 'Vitamina D (exemplo)', dose: 'conforme a receita', horarios: '09:00', inicio: '', fim: '', ativo: 'SIM', obs: '' }];
    var env0 = ambiente();
    Object.keys(ini).forEach(function (t) { ini[t].forEach(function (r) { env0.db.insert(t, r); }); });

    var cpf = { B: '11111111111', D: '22222222222', S: '33333333333', E: '44444444444' };
    var faltaSolange = null;
    function bater(letra, data, minuto, tipo, extra) {
      var env = ambiente(function () { return momento(data, minuto); });
      var d = Object.assign({ cpf: cpf[letra], tipo: tipo, foto: fotoFalsa(letra), lat: -15.7991 + Math.random() * 0.0005, lng: -47.8641 + Math.random() * 0.0005, precisao: 12 }, extra || {});
      return Logica.tratar('ponto', d, env);
    }
    function marcarVarias(letra, data, aPartirDe, chance) {
      var env = ambiente(function () { return momento(data, aPartirDe); });
      var st = Logica.tratar('entrar', { cpf: cpf[letra] }, env);
      var m = aPartirDe;
      (st.tarefas || []).forEach(function (t) {
        m += rnd(10, 35);
        if (Math.random() < chance) {
          var envT = ambiente(function () { return momento(data, m); });
          Logica.tratar('marcar', { cpf: cpf[letra], id: t.id, feito: true }, envT);
        }
      });
    }
    for (var i = 14; i >= 0; i--) {
      var data = U.somaDias(hoje, -i); var ds = U.diaSemana(data); var hojeMesmo = i === 0;
      var agoraMin = (function () { var n = new Date(); return ((n.getUTCHours() + 21) % 24) * 60 + n.getUTCMinutes(); })();
      // Belinha: seg a sex
      if (ds >= 1 && ds <= 5) {
        var e = 7 * 60 + rnd(-10, 20);
        if (!hojeMesmo || agoraMin > e + 5) {
          bater('B', data, e, 'ENTRADA');
          marcarVarias('B', data, e + 5, hojeMesmo ? 0.5 : 0.88);
          var s = 15 * 60 + rnd(-10, 40);
          if (!hojeMesmo || agoraMin > s + 5) bater('B', data, s, 'SAIDA', { pernoite: ds === 5 });
        }
      }
      // Enfermeira: seg a sex, 07h às 19h
      if (ds >= 1 && ds <= 5 && i !== 6) {
        var e2 = 7 * 60 + rnd(-5, 12);
        if (!hojeMesmo || agoraMin > e2 + 5) {
          bater('E', data, e2, 'ENTRADA');
          marcarVarias('E', data, e2 + 30, 0.9);
          var s2 = 19 * 60 + rnd(-5, 15);
          if (!hojeMesmo || agoraMin > s2 + 5) bater('E', data, s2, 'SAIDA');
        }
      }
      // Solange: ter, sex, dom
      if (ds === 2 || ds === 5 || ds === 0) {
        if (!faltaSolange && i > 1 && i < 10) { faltaSolange = data; }
        else {
          var e3 = 8 * 60 + rnd(-5, 25);
          if (!hojeMesmo || agoraMin > e3 + 5) {
            bater('S', data, e3, 'ENTRADA');
            var s3 = 14 * 60 + rnd(-10, 20);
            if (!hojeMesmo || agoraMin > s3 + 5) bater('S', data, s3, 'SAIDA');
          }
        }
      }
      // Duda: sáb e dom, dorme no serviço
      if (ds === 6 || ds === 0) {
        var e4 = 8 * 60 + rnd(-5, 15);
        if (!hojeMesmo || agoraMin > e4 + 5) {
          bater('D', data, e4, 'ENTRADA');
          var s4 = 20 * 60 + rnd(-20, 30);
          if (!hojeMesmo || agoraMin > s4 + 5) bater('D', data, s4, 'SAIDA', { pernoite: true });
        }
      }
    }
    criarBebeDemo(hoje, cpf.E);
    var env = ambiente();
    var semana = U.somaDias(hoje, -6);
    if (U.diaSemana(semana) >= 1 && U.diaSemana(semana) <= 5)
      env.db.insert('Ausencias', { id: 'a1', funcionaria: 'p-enfermeira', tipo: 'FOLGA', inicio: semana, fim: semana, obs: 'Folga combinada' });
    env.db.insert('Recados', { id: 'r1', data: hoje, para: 'TODAS', texto: 'Hoje as crianças saem mais cedo da escola, às 16h.', criado_em: hoje + ' 06:30:00' });
    env.db.insert('Compras', { id: 'm1', item: 'Leite', pedido_por: 'p-belinha', data: U.somaDias(hoje, -1), hora: '10:12', status: 'PEDIDO' });
    env.db.insert('Compras', { id: 'm2', item: 'Detergente', pedido_por: 'p-solange', data: U.somaDias(hoje, -1), hora: '11:40', status: 'PEDIDO' });
    env.db.insert('Ocorrencias', { id: 'o1', data: U.somaDias(hoje, -1), hora: '09:15', funcionaria: 'p-belinha', tipo: 'Quebrou', texto: 'A lâmpada do lavabo queimou.', foto: '', status: 'NOVA' });
    gravar();
  }

  function criarBebeDemo(hoje, cpfEnf) {
    var U = Logica.util;
    var agoraMin = (function () { var n = new Date(); return ((n.getUTCHours() + 21) % 24) * 60 + n.getUTCMinutes(); })();
    function reg(data, min, dados) {
      var ds = U.diaSemana(data);
      var enf = ds >= 1 && ds <= 5 && min >= 7 * 60 + 15 && min < 19 * 60;
      var cred = enf ? { cpf: cpfEnf } : { senha: SENHA, quem: 'Gabi' };
      var env = ambiente(function () { return momento(data, min); });
      return Logica.tratar('bebe_registrar', Object.assign(cred, dados), env);
    }
    var nasc = U.somaDias(hoje, -20);
    reg(hoje, 1, { tipo: 'VACINA', nome: 'BCG e Hepatite B', data: U.somaDias(nasc, 1), hora: '10:00', obs: 'Na maternidade' });
    reg(hoje, 2, { tipo: 'MEDIDAS', valor: '3.450', valor2: '50', valor3: '35', data: nasc, hora: '12:00', obs: 'Nascimento' });
    reg(hoje, 3, { tipo: 'MEDIDAS', valor: '3.380', valor2: '50', valor3: '35', data: U.somaDias(nasc, 5), hora: '12:00', obs: 'Teste do pezinho' });
    reg(hoje, 4, { tipo: 'MEDIDAS', valor: '3.720', valor2: '51.5', valor3: '35.8', data: U.somaDias(hoje, -10), hora: '12:00', obs: 'Consulta' });
    reg(hoje, 5, { tipo: 'MEDIDAS', valor: '3.950', valor2: '52.5', valor3: '36.2', data: U.somaDias(hoje, -3), hora: '12:00', obs: 'Consulta' });
    reg(hoje, 6, { tipo: 'CONSULTA', nome: 'Pediatra', data: U.somaDias(hoje, -3), hora: '12:00', obs: 'Exemplo: retorno em 30 dias.' });
    for (var i = 4; i >= 0; i--) {
      var data = U.somaDias(hoje, -i); var hojeMesmo = i === 0;
      var t = 40 + rnd(0, 30), n = 0, banho = false, temp = false, vit = false, choro = false;
      while (t < 24 * 60) {
        if (hojeMesmo && t > agoraMin - 5) break;
        n++;
        if (n % 3 === 0) reg(data, t, { tipo: 'MAMADEIRA', nome: 'Leite materno', ml: String(60 + rnd(0, 4) * 10) });
        else reg(data, t, { tipo: 'PEITO', lado: n % 2 ? 'E' : 'D', minutos: String(12 + rnd(0, 10)) });
        if (!hojeMesmo || t + 20 < agoraMin) reg(data, t + 20, Object.assign({ tipo: 'FRALDA', xixi: true }, Math.random() < 0.4 ? { coco: true, cor: 'Amarelo', consistencia: 'Pastoso' } : {}));
        if (!vit && t >= 8 * 60 + 30 && (!hojeMesmo || t + 25 < agoraMin)) { vit = true; reg(data, t + 25, { tipo: 'REMEDIO', programado: 'rb1@09:00' }); }
        if (!temp && t >= 8 * 60 && (!hojeMesmo || t + 28 < agoraMin)) { temp = true; reg(data, t + 28, { tipo: 'TEMPERATURA', valor: (36.5 + rnd(0, 4) / 10).toFixed(1) }); }
        if (!banho && t >= 10 * 60 && (!hojeMesmo || t + 30 < agoraMin)) { banho = true; reg(data, t + 30, { tipo: 'BANHO' }); }
        if (!choro && t >= 17 * 60 && (!hojeMesmo || t + 32 < agoraMin)) { choro = true; reg(data, t + 32, { tipo: 'CHORO', minutos: '20', obs: 'Acalmou no colo' }); }
        if (!hojeMesmo || t + 38 < agoraMin) reg(data, t + 38, { tipo: 'DORMIU' });
        if (U.diaSemana(data) >= 1 && U.diaSemana(data) <= 5 && t < 19 * 60 && t + 170 >= 19 * 60 && (!hojeMesmo || 19 * 60 < agoraMin)) {
          reg(data, 18 * 60 + 55, { tipo: 'PLANTAO', obs: 'Exemplo: mamou bem o dia todo, um pouco de cólica no fim da tarde.' });
        }
        t += 150 + rnd(0, 40);
      }
    }
  }

  function garantir() {
    mem = ler();
    if (!mem || !mem.tabelas) { criar(); mem.cardapio = 1; }
    Object.keys(Logica.TABELAS).forEach(function (t) { if (!mem.tabelas[t]) mem.tabelas[t] = []; });
    if (!mem.cardapio) { // aparelho que já usava a demonstração: acrescenta o cardápio sem apagar nada
      Logica.jantaresIniciais().forEach(function (j) {
        if (!mem.tabelas.Tarefas.some(function (t) { return t.id === j.id; })) mem.tabelas.Tarefas.push(j);
      });
      mem.cardapio = 1;
    }
  }

  return {
    tratar: function (acao, dados) {
      garantir();
      var r = Logica.tratar(acao, dados, ambiente());
      gravar();
      return JSON.parse(JSON.stringify(r));
    },
    zerar: function () { try { localStorage.removeItem(CHAVE); } catch (e) { /* nada */ } mem = null; },
    senha: SENHA,
    cpfs: [{ nome: 'Belinha', cpf: '111.111.111-11' }, { nome: 'Duda', cpf: '222.222.222-22' }, { nome: 'Solange', cpf: '333.333.333-33' }, { nome: 'Enfermeira', cpf: '444.444.444-44' }]
  };
})();

var Api = (function () {
  'use strict';
  var url = String((window.CONFIG && window.CONFIG.API_URL) || '').trim();
  var demo = !url;
  function chamar(acao, dados) {
    if (demo) {
      return new Promise(function (res) {
        setTimeout(function () {
          try { res(Demo.tratar(acao, dados)); } catch (e) { res({ ok: false, erro: 'Erro no modo demonstração: ' + e.message }); }
        }, 200);
      });
    }
    var controle = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = setTimeout(function () { if (controle) controle.abort(); }, 45000);
    return fetch(url, { method: 'POST', body: JSON.stringify({ acao: acao, dados: dados }), redirect: 'follow', signal: controle ? controle.signal : undefined })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .catch(function () { return { ok: false, rede: true, erro: 'Sem conexão com o sistema. Confira a internet e tente de novo.' }; })
      .then(function (r) { clearTimeout(timer); return r; });
  }
  return { chamar: chamar, demo: demo };
})();
