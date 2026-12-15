/* Diário do bebê: parte visual usada na tela da enfermeira (index.html) e na página dos pais (bebe.html) */
var BebeUI = (function () {
  'use strict';

  var CSS = [
    '.bb-cab{display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin:22px 2px 10px}',
    '.bb-cab h2{font-size:24px;margin:0}.bb-cab span{color:var(--suave);font-size:17px;font-weight:600}',
    '.bb-alerta{background:#ffe8e8;border:2px solid #f4a3a3;color:#8f1d1d;border-radius:16px;padding:11px 14px;margin-bottom:8px;font-weight:700;font-size:17px;display:flex;gap:8px}',
    '.bb-status{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px}',
    '.bb-st{background:#fff;border-radius:16px;padding:12px;box-shadow:var(--sombra);min-width:0}',
    '.bb-st .r{font-size:14px;color:var(--suave);font-weight:700}.bb-st .v{font-size:21px;font-weight:800;margin-top:2px}',
    '.bb-st .s{font-size:14.5px;color:var(--suave);margin-top:2px}.bb-st.atr{background:#fff0e2}.bb-st.atr .v{color:#a14500}',
    '.bb-sono{margin-bottom:12px}',
    '.bb-grade{display:grid;grid-template-columns:repeat(3,1fr);gap:9px;margin-bottom:14px}',
    '.bb-grade button{background:#fff;border:2px solid var(--linha);border-radius:16px;min-height:86px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;font-size:15.5px;font-weight:700;padding:6px 4px;box-shadow:var(--sombra)}',
    '.bb-grade button .e{font-size:30px;line-height:1}.bb-grade button:active{transform:scale(.97)}',
    '.bb-sec{font-size:19px;margin:18px 2px 8px;font-weight:800}',
    '.bb-rem{display:flex;align-items:center;gap:10px;background:#fff;border-radius:14px;padding:10px 12px;margin-bottom:8px;box-shadow:var(--sombra)}',
    '.bb-rem .t{flex:1;min-width:0}.bb-rem b{display:block;font-size:18px}.bb-rem small{color:var(--suave);font-size:14.5px}',
    '.bb-rem.ok{background:var(--verde-claro)}.bb-rem.atr{background:#fff0e2;border:2px solid #f3a35f}',
    '.bb-rem button{background:var(--verde);color:#fff;border-radius:12px;padding:10px 14px;font-weight:800;font-size:16px}',
    '.bb-ev{display:flex;gap:10px;align-items:flex-start;background:#fff;border-radius:14px;padding:10px 12px;margin-bottom:7px;box-shadow:var(--sombra)}',
    '.bb-ev .h{font-weight:800;font-variant-numeric:tabular-nums;width:50px;flex:none;font-size:17px}.bb-ev .i{font-size:24px;width:30px;text-align:center;flex:none}',
    '.bb-ev .t{flex:1;min-width:0}.bb-ev b{display:block;font-size:17px}.bb-ev small{display:block;color:var(--suave);font-size:14.5px}',
    '.bb-ev.al{border:2px solid #f4a3a3;background:#fff6f6}.bb-ev .x{width:38px;height:38px;border-radius:10px;background:#f3f0ea;font-size:16px;flex:none}',
    '.bb-resumo{background:#e7f1ff;color:#174a7c;border-radius:14px;padding:11px 14px;font-size:16.5px;margin:4px 0 10px;font-weight:600}',
    '.bb-num{display:flex;align-items:center;justify-content:center;gap:16px;margin:8px 0 16px}',
    '.bb-num button{width:64px;height:64px;border-radius:50%;background:#fff;border:2.5px solid var(--linha);font-size:30px;font-weight:800}',
    '.bb-num .val{font-size:46px;font-weight:800;min-width:150px;text-align:center;font-variant-numeric:tabular-nums}',
    '.bb-rot{font-weight:800;font-size:17px;margin:4px 2px 8px}',
    '.bb-hora{display:flex;align-items:center;gap:10px;margin:2px 0 14px;font-size:17px;font-weight:600}',
    '.bb-hora input{font:inherit;font-size:20px;padding:8px 10px;border-radius:12px;border:2.5px solid var(--linha);background:#fff;color:var(--texto)}',
    '.bb-inp{width:100%;font:inherit;font-size:20px;padding:12px;border-radius:14px;border:2.5px solid var(--linha);background:#fff;color:var(--texto);margin-bottom:12px}',
    '.bb-tres{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.bb-tres label{font-size:14.5px;font-weight:700;color:var(--suave)}',
    '.bb-check{display:flex;align-items:center;gap:10px;background:#fff;border:2.5px solid var(--linha);border-radius:14px;padding:12px 14px;margin-bottom:14px;font-weight:700;font-size:17px}',
    '.bb-check input{width:24px;height:24px}'
  ].join('\n');

  var GRADE = [
    ['PEITO', '🤱', 'Peito'], ['MAMADEIRA', '🍼', 'Mamadeira'], ['FRALDA', '🧷', 'Fralda'],
    ['REMEDIO', '💊', 'Remédio'], ['TEMPERATURA', '🌡️', 'Temperatura'], ['BANHO', '🛁', 'Banho'],
    ['GOLFOU', '🤢', 'Golfou'], ['CHORO', '😭', 'Choro/cólica'], ['ALIMENTACAO', '🥄', 'Alimentação'],
    ['MEDIDAS', '⚖️', 'Peso'], ['ANOTACAO', '📝', 'Anotação']
  ];
  var GRADE_FAMILIA = [['ORDENHA', '🥛', 'Ordenha'], ['VACINA', '💉', 'Vacina'], ['CONSULTA', '🩺', 'Consulta']];

  function durTxt(m) { m = Math.round(m || 0); if (m < 60) return m + ' min'; return Math.floor(m / 60) + 'h' + String(m % 60).padStart(2, '0'); }
  function plural(n, s, p) { return n + ' ' + (n === 1 ? s : p); }
  function resumoTexto(t) {
    var partes = [];
    var mam = plural(t.mamadas, 'mamada', 'mamadas');
    var det = [];
    if (t.peito) det.push(t.peito + ' no peito' + (t.peitoMin ? ' (' + durTxt(t.peitoMin) + ')' : ''));
    if (t.mamadeiras) det.push(plural(t.mamadeiras, 'mamadeira', 'mamadeiras') + ' (' + Math.round(t.ml) + ' ml)');
    partes.push(mam + (det.length ? ': ' + det.join(', ') : ''));
    if (t.alimentacoes) partes.push(plural(t.alimentacoes, 'alimentação', 'alimentações'));
    partes.push(plural(t.fraldas, 'fralda', 'fraldas') + ' (' + t.xixi + ' xixi, ' + t.coco + ' cocô)');
    partes.push('dormiu ' + durTxt(t.sonoMin));
    if (t.remedios) partes.push(plural(t.remedios, 'remédio dado', 'remédios dados'));
    if (t.tempMax !== null && t.tempMax !== undefined) partes.push('temperatura máxima ' + String(t.tempMax.toFixed(1)).replace('.', ',') + ' °C');
    if (t.golfadas) partes.push(plural(t.golfadas, 'golfada', 'golfadas'));
    if (t.choroMin) partes.push('choro/cólica ' + durTxt(t.choroMin));
    if (t.ordenhaMl) partes.push('ordenha ' + Math.round(t.ordenhaMl) + ' ml');
    return partes.join(' · ');
  }

  function criar(o) {
    var h = o.h, estado = null;
    if (!document.getElementById('bb-css')) { var st = document.createElement('style'); st.id = 'bb-css'; st.textContent = CSS; document.head.appendChild(st); }

    function enviar(acao, dados, msgOk) {
      var corpo = Object.assign({}, o.credenciais(), dados);
      return o.chamar(acao, corpo).then(function (r) {
        if (!r.ok) { o.toast(r.erro, 'erro'); return false; }
        estado = r; desenhar(); o.fecharModal();
        var m = msgOk || r.registrado; if (m) { o.toast('✅ ' + m); o.falar(m.replace(':', ' e ')); }
        if (o.aoMudar) o.aoMudar(r);
        return true;
      });
    }

    /* ----- componentes dos formulários ----- */
    function escolha(opcoes, inicial, aoMudar) {
      var valor = inicial; var box = h('div', { class: 'chips' });
      opcoes.forEach(function (op) {
        var b = h('button', { type: 'button', class: 'chip' + (op[0] === inicial ? ' sel' : ''), onclick: function () {
          valor = op[0]; Array.prototype.forEach.call(box.children, function (x) { x.classList.remove('sel'); }); b.classList.add('sel');
          if (aoMudar) aoMudar(valor);
        } }, [op[2] ? h('span', { class: 'e', text: op[2] }) : null, op[1]]);
        box.appendChild(b);
      });
      return { el: box, valor: function () { return valor; } };
    }
    function escolhaVarias(opcoes) {
      var sel = []; var box = h('div', { class: 'chips' });
      opcoes.forEach(function (op) {
        var b = h('button', { type: 'button', class: 'chip', onclick: function () {
          var i = sel.indexOf(op[0]); if (i >= 0) { sel.splice(i, 1); b.classList.remove('sel'); } else { sel.push(op[0]); b.classList.add('sel'); }
        } }, [op[1] ? h('span', { class: 'e', text: op[1] }) : null, op[0]]);
        box.appendChild(b);
      });
      return { el: box, valor: function () { return sel.slice(); } };
    }
    function numeroComAtalhos(atalhos, unidade, placeholder) {
      var inp = h('input', { class: 'bb-inp', type: 'number', inputmode: 'decimal', placeholder: placeholder || 'Outro valor', min: '0' });
      var ch = escolha(atalhos.map(function (n) { return [String(n), n + ' ' + unidade]; }), null, function (v) { inp.value = v; });
      return { el: h('div', null, [ch.el, inp]), valor: function () { return inp.value; } };
    }
    function campoHora() {
      var agora = new Date(); var v = String(agora.getHours()).padStart(2, '0') + ':' + String(agora.getMinutes()).padStart(2, '0');
      var mudou = false;
      var inp = h('input', { type: 'time', value: v, onchange: function () { mudou = true; } });
      return { el: h('div', { class: 'bb-hora' }, ['🕒 Hora:', inp, h('span', { class: 'suave', style: 'font-size:14px;font-weight:500', text: '(mude se foi antes)' })]),
        valor: function () { return mudou ? inp.value : ''; } };
    }
    function campoData() {
      var hoje = new Date(); var v = hoje.getFullYear() + '-' + String(hoje.getMonth() + 1).padStart(2, '0') + '-' + String(hoje.getDate()).padStart(2, '0');
      var inp = h('input', { type: 'date', value: v, class: 'bb-inp' });
      return { el: inp, valor: function () { return inp.value; } };
    }
    function campoTexto(ph, area) {
      var el = h(area ? 'textarea' : 'input', { class: 'entrada-txt', placeholder: ph, maxlength: '500', style: 'margin-bottom:12px' });
      return { el: el, valor: function () { return el.value.trim(); } };
    }
    function campoAvisar() {
      var cb = h('input', { type: 'checkbox' });
      return { el: h('label', { class: 'bb-check' }, [cb, o.familia ? '⚠️ Marcar como importante' : '⚠️ Avisar a mãe (aparece em destaque)']), valor: function () { return cb.checked; } };
    }
    function rotulo(t) { return h('div', { class: 'bb-rot', text: t }); }
    function botaoSalvar(fn) { return h('button', { class: 'botao verde', onclick: fn }, ['✅ Salvar']); }
    function botaoFechar() { return h('button', { class: 'botao branco menor', onclick: o.fecharModal }, ['Fechar']); }
    function janela(titulo, partes, salvar) {
      o.abrirModal([h('h2', { text: titulo })].concat(partes).concat([botaoSalvar(salvar), h('div', { class: 'espaco' }), botaoFechar()]));
    }

    /* ----- formulários ----- */
    var FORMS = {
      PEITO: function () {
        var lado = escolha([['E', 'Esquerdo', '⬅️'], ['D', 'Direito', '➡️'], ['A', 'Os dois', '↔️']], null);
        var min = numeroComAtalhos([5, 10, 15, 20, 30], 'min', 'Minutos'); var hr = campoHora(); var obs = campoTexto('Observação (opcional)');
        janela('🤱 Mamou no peito', [rotulo('Qual lado?'), lado.el, rotulo('Quanto tempo?'), min.el, hr.el, obs.el], function () {
          if (!lado.valor()) return o.toast('Escolha o lado.', 'erro');
          enviar('bebe_registrar', { tipo: 'PEITO', lado: lado.valor(), minutos: min.valor(), hora: hr.valor(), obs: obs.valor() });
        });
      },
      MAMADEIRA: function () {
        var oque = escolha([['Leite materno', 'Leite materno', '🤱'], ['Fórmula', 'Fórmula', '🥫']], 'Leite materno');
        var ml = numeroComAtalhos([30, 60, 90, 120, 150, 180], 'ml', 'ml que ele tomou'); var hr = campoHora(); var obs = campoTexto('Observação (opcional)');
        janela('🍼 Mamadeira', [rotulo('O que tomou?'), oque.el, rotulo('Quanto tomou?'), ml.el, hr.el, obs.el], function () {
          if (!(parseFloat(ml.valor()) > 0)) return o.toast('Informe quantos ml ele tomou.', 'erro');
          enviar('bebe_registrar', { tipo: 'MAMADEIRA', nome: oque.valor(), ml: ml.valor(), hora: hr.valor(), obs: obs.valor() });
        });
      },
      FRALDA: function () {
        var extra = h('div', { hidden: true });
        var tipo = escolha([['X', 'Xixi', '💧'], ['C', 'Cocô', '💩'], ['XC', 'Os dois', '💧💩']], null, function (v) { extra.hidden = v === 'X'; });
        var cor = escolha([['Amarelo', 'Amarelo'], ['Verde', 'Verde'], ['Marrom', 'Marrom'], ['Escuro ou preto', 'Escuro ou preto'], ['Claro ou branco', 'Claro ou branco'], ['Com sangue', 'Com sangue']], null);
        var cons = escolha([['Líquido', 'Líquido'], ['Pastoso', 'Pastoso'], ['Firme', 'Firme']], null);
        extra.appendChild(rotulo('Cor do cocô')); extra.appendChild(cor.el); extra.appendChild(rotulo('Como estava?')); extra.appendChild(cons.el);
        var assadura = escolha([['', 'Sem assadura', '👍'], ['Assadura', 'Tem assadura', '🔴']], '');
        var hr = campoHora(); var obs = campoTexto('Observação (opcional)');
        janela('🧷 Troca de fralda', [rotulo('O que tinha?'), tipo.el, extra, rotulo('Pele'), assadura.el, hr.el, obs.el], function () {
          var t = tipo.valor(); if (!t) return o.toast('Marque xixi, cocô ou os dois.', 'erro');
          var ob = [assadura.valor(), obs.valor()].filter(Boolean).join('. ');
          enviar('bebe_registrar', { tipo: 'FRALDA', xixi: t.indexOf('X') >= 0, coco: t.indexOf('C') >= 0, cor: cor.valor() || '', consistencia: cons.valor() || '', hora: hr.valor(), obs: ob });
        });
      },
      REMEDIO: function () {
        var pend = (estado.remedios || []).filter(function (r) { return !r.dado; });
        var partes = [];
        if (pend.length) {
          partes.push(rotulo('Remédios de hoje'));
          pend.forEach(function (r) {
            partes.push(h('div', { class: 'bb-rem' + (r.atrasado ? ' atr' : '') }, [h('span', { style: 'font-size:26px', text: '💊' }),
              h('div', { class: 't' }, [h('b', { text: r.horario + ' · ' + r.nome }), h('small', { text: (r.dose || '') + (r.obs ? ' · ' + r.obs : '') })]),
              h('button', { onclick: function () { enviar('bebe_registrar', { tipo: 'REMEDIO', programado: r.chave }); } }, ['Dei'])]));
          });
          partes.push(rotulo('Outro remédio'));
        }
        var nome = campoTexto('Nome do remédio'); var dose = campoTexto('Dose (como está na receita)'); var hr = campoHora();
        partes.push(nome.el, dose.el, hr.el);
        janela('💊 Remédio ou vitamina', partes, function () {
          if (!nome.valor()) return o.toast('Escreva o nome do remédio.', 'erro');
          enviar('bebe_registrar', { tipo: 'REMEDIO', nome: nome.valor(), dose: dose.valor(), hora: hr.valor() });
        });
      },
      TEMPERATURA: function () {
        var v = 36.5; var vis = h('div', { class: 'val', text: '36,5 °C' });
        function upd(d) { v = Math.round((v + d) * 10) / 10; v = Math.min(42, Math.max(34, v)); vis.textContent = String(v.toFixed(1)).replace('.', ',') + ' °C'; }
        var hr = campoHora(); var obs = campoTexto('Observação (opcional)');
        janela('🌡️ Temperatura', [h('div', { class: 'bb-num' }, [h('button', { type: 'button', onclick: function () { upd(-0.1); } }, ['−']), vis, h('button', { type: 'button', onclick: function () { upd(0.1); } }, ['+'])]),
          h('p', { class: 'dica', text: 'Use − e + até chegar no número do termômetro.' }), hr.el, obs.el], function () {
          enviar('bebe_registrar', { tipo: 'TEMPERATURA', valor: v, hora: hr.valor(), obs: obs.valor() });
        });
      },
      BANHO: function () {
        var hr = campoHora(); var obs = campoTexto('Observação (opcional)');
        janela('🛁 Banho', [hr.el, obs.el], function () { enviar('bebe_registrar', { tipo: 'BANHO', hora: hr.valor(), obs: obs.valor() }); });
      },
      GOLFOU: function () {
        var niv = escolha([['Pouco', 'Pouco'], ['Muito', 'Muito']], 'Pouco'); var hr = campoHora(); var obs = campoTexto('Observação (opcional)'); var av = campoAvisar();
        janela('🤢 Golfou', [rotulo('Quanto?'), niv.el, hr.el, obs.el, av.el], function () {
          enviar('bebe_registrar', { tipo: 'GOLFOU', nivel: niv.valor(), hora: hr.valor(), obs: obs.valor(), avisar: av.valor() });
        });
      },
      CHORO: function () {
        var min = numeroComAtalhos([5, 10, 20, 30, 60], 'min', 'Minutos'); var obs = campoTexto('O que acalmou? (colo, mamar, banho...)'); var hr = campoHora(); var av = campoAvisar();
        janela('😭 Choro ou cólica', [rotulo('Quanto tempo?'), min.el, obs.el, hr.el, av.el], function () {
          enviar('bebe_registrar', { tipo: 'CHORO', minutos: min.valor(), hora: hr.valor(), obs: obs.valor(), avisar: av.valor() });
        });
      },
      ALIMENTACAO: function () {
        var FRUTAS = [['Banana', '🍌'], ['Maçã', '🍎'], ['Pera', '🍐'], ['Mamão', ''], ['Manga', '🥭'], ['Abacate', '🥑'], ['Melão', '🍈'], ['Melancia', '🍉'],
          ['Laranja', '🍊'], ['Uva', '🍇'], ['Morango', '🍓'], ['Goiaba', ''], ['Kiwi', '🥝'], ['Ameixa', '']];
        var COMIDAS = [['Abóbora', '🎃'], ['Batata', '🥔'], ['Batata-doce', '🍠'], ['Cenoura', '🥕'], ['Mandioquinha', ''], ['Inhame', ''], ['Chuchu', '🥒'],
          ['Brócolis', '🥦'], ['Arroz', '🍚'], ['Feijão', ''], ['Frango', '🍗'], ['Carne', '🥩'], ['Peixe', '🐟'], ['Ovo', '🥚'], ['Macarrão', '🍝']];
        var frutas = escolhaVarias(FRUTAS), comidas = escolhaVarias(COMIDAS);
        var blocoFruta = h('div', { hidden: true }, [rotulo('Quais frutas?'), frutas.el]);
        var blocoComida = h('div', { hidden: true }, [rotulo('O que tinha?'), comidas.el]);
        var outro = campoTexto('Outra coisa (escreva)');
        var cat = escolha([['Fruta', 'Fruta', '🍎'], ['Papinha', 'Papinha', '🥣'], ['Almoço ou jantar', 'Almoço ou jantar', '🍽️'], ['Lanche', 'Lanche', '🧀'], ['Outro', 'Outro', '🥄']], null, function (v) {
          blocoFruta.hidden = v !== 'Fruta'; blocoComida.hidden = v === 'Fruta' || v === 'Lanche' || v === 'Outro';
        });
        var ac = escolha([['Tudo', 'Comeu tudo', '😋'], ['Metade', 'Metade', '🙂'], ['Pouco', 'Pouco', '😐'], ['Recusou', 'Recusou', '🙅']], null);
        var cb = h('input', { type: 'checkbox' });
        var prim = h('label', { class: 'bb-check' }, [cb, '⭐ Primeira vez que ele come isso']);
        var hr = campoHora(); var obs = campoTexto('Como reagiu? Alguma observação?'); var av = campoAvisar();
        janela('🥄 Alimentação', [rotulo('O que foi?'), cat.el, blocoFruta, blocoComida, outro.el, rotulo('Quanto comeu?'), ac.el, prim, hr.el, obs.el, av.el], function () {
          var c = cat.valor(); if (!c) return o.toast('Escolha: fruta, papinha, almoço...', 'erro');
          var itens = (c === 'Fruta' ? frutas.valor() : (c === 'Lanche' || c === 'Outro') ? [] : comidas.valor());
          if (outro.valor()) itens.push(outro.valor());
          if (!itens.length && c !== 'Papinha' && c !== 'Almoço ou jantar') return o.toast('Marque ou escreva o que ele comeu.', 'erro');
          enviar('bebe_registrar', { tipo: 'ALIMENTACAO', categoria: c, nome: itens.join(', '), nivel: ac.valor() || '', primeira: cb.checked, hora: hr.valor(), obs: obs.valor(), avisar: av.valor() });
        });
      },
      MEDIDAS: function () {
        var p = h('input', { class: 'bb-inp', type: 'number', inputmode: 'decimal', step: '0.005', placeholder: 'kg' });
        var a = h('input', { class: 'bb-inp', type: 'number', inputmode: 'decimal', step: '0.1', placeholder: 'cm' });
        var c = h('input', { class: 'bb-inp', type: 'number', inputmode: 'decimal', step: '0.1', placeholder: 'cm' });
        var dt = campoData(); var obs = campoTexto('Onde pesou? (consulta, farmácia...)');
        janela('⚖️ Peso e medidas', [h('div', { class: 'bb-tres' }, [h('label', null, ['Peso (kg)', p]), h('label', null, ['Altura (cm)', a]), h('label', null, ['Cabeça (cm)', c])]),
          rotulo('Data'), dt.el, obs.el], function () {
          if (!p.value && !a.value && !c.value) return o.toast('Informe o peso ou uma medida.', 'erro');
          enviar('bebe_registrar', { tipo: 'MEDIDAS', valor: p.value, valor2: a.value, valor3: c.value, data: dt.valor(), hora: '12:00', obs: obs.valor() });
        });
      },
      ANOTACAO: function () {
        var txt = campoTexto('Escreva o que aconteceu', true); var av = campoAvisar(); var foto = null;
        var prev = h('img', { class: 'previa-foto', hidden: true, alt: 'Foto' });
        var inp = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: function (ev) {
          o.lerFoto(ev.target.files && ev.target.files[0]).then(function (f) { if (f) { foto = f; prev.src = f; prev.hidden = false; } });
        } });
        janela('📝 Anotação', [txt.el, h('p', { class: 'dica', text: '🎤 Dá para falar usando o microfone do teclado.' }), prev,
          h('button', { class: 'botao branco menor', onclick: function () { inp.click(); } }, ['📷 Foto (se quiser)']), inp, h('div', { class: 'espaco' }), av.el], function () {
          if (!txt.valor() && !foto) return o.toast('Escreva a anotação.', 'erro');
          enviar('bebe_registrar', { tipo: 'ANOTACAO', obs: txt.valor(), foto: foto, avisar: av.valor() });
        });
      },
      ORDENHA: function () {
        var lado = escolha([['E', 'Esquerdo'], ['D', 'Direito'], ['A', 'Os dois']], 'A');
        var ml = numeroComAtalhos([30, 60, 90, 120, 150, 200], 'ml', 'ml tirados'); var hr = campoHora();
        janela('🥛 Ordenha', [rotulo('Lado'), lado.el, rotulo('Quanto tirou?'), ml.el, hr.el], function () {
          if (!(parseFloat(ml.valor()) > 0)) return o.toast('Informe quantos ml.', 'erro');
          enviar('bebe_registrar', { tipo: 'ORDENHA', lado: lado.valor(), ml: ml.valor(), hora: hr.valor() });
        });
      },
      VACINA: function () {
        var nome = campoTexto('Qual vacina? (ex.: BCG, Hepatite B)'); var dt = campoData(); var obs = campoTexto('Lote, local, reação... (opcional)');
        janela('💉 Vacina', [nome.el, rotulo('Data'), dt.el, obs.el], function () {
          if (!nome.valor()) return o.toast('Escreva a vacina.', 'erro');
          enviar('bebe_registrar', { tipo: 'VACINA', nome: nome.valor(), data: dt.valor(), hora: '12:00', obs: obs.valor() });
        });
      },
      CONSULTA: function () {
        var nome = campoTexto('Com quem? (ex.: pediatra)'); var dt = campoData(); var obs = campoTexto('O que o médico disse', true);
        janela('🩺 Consulta', [nome.el, rotulo('Data'), dt.el, obs.el], function () {
          enviar('bebe_registrar', { tipo: 'CONSULTA', nome: nome.valor(), data: dt.valor(), hora: '12:00', obs: obs.valor() });
        });
      }
    };

    function sono() {
      var acordar = !!estado.dormindo;
      var hrInp = h('input', { type: 'time' }); var bloco = h('div', { hidden: true }, [h('div', { class: 'bb-hora' }, ['🕒 Hora:', hrInp]),
        h('button', { class: 'botao verde', onclick: function () { if (!hrInp.value) return o.toast('Escolha a hora.', 'erro'); enviar('bebe_registrar', { tipo: acordar ? 'ACORDOU' : 'DORMIU', hora: hrInp.value }); } }, ['✅ Salvar']),
        h('div', { class: 'espaco' })]);
      o.abrirModal([
        h('h2', { text: acordar ? '☀️ Ele acordou?' : '😴 Ele dormiu?' }),
        acordar ? h('p', { class: 'sub', text: 'Dormindo desde ' + estado.dormindo.desde + ' (' + estado.dormindo.ha + ')' }) : null,
        h('button', { class: 'botao verde', onclick: function () { enviar('bebe_registrar', { tipo: acordar ? 'ACORDOU' : 'DORMIU' }); } }, [acordar ? 'Sim, acordou agora' : 'Sim, dormiu agora']),
        h('div', { class: 'espaco' }),
        h('button', { class: 'botao branco menor', onclick: function (ev) { ev.currentTarget.hidden = true; bloco.hidden = false; } }, ['Foi mais cedo']),
        bloco, h('div', { class: 'espaco' }), botaoFechar()
      ]);
    }

    function apagar(ev) {
      o.abrirModal([
        h('h2', { text: 'Apagar este registro?' }),
        h('p', { class: 'sub', text: ev.hora + ' · ' + ev.titulo + (ev.detalhe ? ' (' + ev.detalhe + ')' : '') }),
        h('button', { class: 'botao laranja', onclick: function () { enviar('bebe_apagar', { id: ev.id }); } }, ['Sim, apagar']),
        h('div', { class: 'espaco' }), h('button', { class: 'botao branco', onclick: o.fecharModal }, ['Não'])
      ]);
    }

    /* ----- desenho ----- */
    function desenhar() {
      var c = o.container; while (c.firstChild) c.removeChild(c.firstChild);
      if (!estado) return;
      var e = estado;
      c.appendChild(h('div', { class: 'bb-cab' }, [h('h2', { text: '👶 ' + e.bebe.nome }), e.bebe.idade ? h('span', { text: e.bebe.idade }) : null]));
      e.alertas.forEach(function (a) { c.appendChild(h('div', { class: 'bb-alerta' }, [h('span', { text: a.icone }), h('span', { text: a.texto })])); });
      if (o.familia && e.plantao) c.appendChild(h('div', { class: 'recado' }, [h('span', { class: 'ico', text: '📋' }),
        h('div', { class: 'txt' }, [h('b', { text: 'Passagem de plantão · ' + e.plantao.quem + ' · ' + e.plantao.hora }), e.plantao.texto])]));

      var um = e.ultimaMamada; var t = e.totais;
      var atrasada = um && um.haMin > e.bebe.intervalo * 60;
      var pend = e.remedios.filter(function (r) { return !r.dado; });
      c.appendChild(h('div', { class: 'bb-status' }, [
        h('div', { class: 'bb-st' + (atrasada ? ' atr' : '') }, [h('div', { class: 'r', text: '🍼 Última mamada' }),
          h('div', { class: 'v', text: um ? um.hora : '-' }), h('div', { class: 's', text: um ? 'há ' + um.ha + ' · próxima ~' + um.proxima : 'nenhuma ainda' })]),
        h('div', { class: 'bb-st' }, [h('div', { class: 'r', text: '😴 Sono' }),
          h('div', { class: 'v', text: e.dormindo ? 'Dormindo' : 'Acordado' }), h('div', { class: 's', text: e.dormindo ? 'desde ' + e.dormindo.desde + ' (' + e.dormindo.ha + ')' : 'dormiu ' + durTxt(t.sonoMin) + ' em 24h' })]),
        h('div', { class: 'bb-st' }, [h('div', { class: 'r', text: '🧷 Fraldas 24h' }),
          h('div', { class: 'v', text: String(t.fraldas) }), h('div', { class: 's', text: t.xixi + ' xixi · ' + t.coco + ' cocô' + (e.ultimaFralda ? ' · última ' + e.ultimaFralda.hora : '') })]),
        h('div', { class: 'bb-st' + (e.remedios.some(function (r) { return r.atrasado; }) ? ' atr' : '') }, [h('div', { class: 'r', text: '💊 Remédios hoje' }),
          h('div', { class: 'v', text: e.remedios.length ? (e.remedios.length - pend.length) + ' de ' + e.remedios.length : '-' }),
          h('div', { class: 's', text: pend.length ? 'próximo ' + pend[0].horario + ' ' + pend[0].nome : (e.remedios.length ? 'todos dados ✅' : 'nenhum programado') })])
      ]));
      c.appendChild(h('button', { class: 'botao ' + (e.dormindo ? 'laranja' : 'verde') + ' bb-sono', onclick: sono },
        [h('span', { class: 'ico', text: e.dormindo ? '☀️' : '😴' }), e.dormindo ? 'ACORDOU' : 'DORMIU']));
      var grade = h('div', { class: 'bb-grade' });
      GRADE.concat(o.familia ? GRADE_FAMILIA : []).forEach(function (g) {
        grade.appendChild(h('button', { onclick: function () { FORMS[g[0]](); } }, [h('span', { class: 'e', text: g[1] }), g[2]]));
      });
      c.appendChild(grade);

      if (e.remedios.length) {
        c.appendChild(h('div', { class: 'bb-sec', text: '💊 Remédios de hoje' }));
        e.remedios.forEach(function (r) {
          c.appendChild(h('div', { class: 'bb-rem' + (r.dado ? ' ok' : r.atrasado ? ' atr' : '') }, [
            h('span', { style: 'font-size:24px', text: r.dado ? '✅' : r.atrasado ? '⏰' : '💊' }),
            h('div', { class: 't' }, [h('b', { text: r.horario + ' · ' + r.nome }), h('small', { text: r.dado ? 'Dado às ' + r.horaDado + ' por ' + r.quem : (r.dose || '') + (r.obs ? ' · ' + r.obs : '') })]),
            r.dado ? null : h('button', { onclick: function () { enviar('bebe_registrar', { tipo: 'REMEDIO', programado: r.chave }); } }, ['Dei'])
          ]));
        });
      }

      c.appendChild(h('div', { class: 'bb-sec', text: '🕒 Últimas 24 horas' }));
      c.appendChild(h('div', { class: 'bb-resumo', text: resumoTexto(t) }));
      if (o.familia) c.appendChild(h('button', { class: 'botao branco menor', style: 'margin-bottom:12px', onclick: function () {
        var txt = '👶 ' + e.bebe.nome + (e.bebe.idade ? ' (' + e.bebe.idade + ')' : '') + ', últimas 24h: ' + resumoTexto(t) + '.';
        if (navigator.clipboard) navigator.clipboard.writeText(txt).then(function () { o.toast('Resumo copiado. Cole no WhatsApp.'); }, function () { o.toast(txt); });
        else o.toast(txt);
      } }, ['📋 Copiar resumo para o WhatsApp']));
      if (!e.eventos.length) c.appendChild(h('div', { class: 'vazio', style: 'text-align:center;color:var(--suave);padding:14px', text: 'Nada registrado nas últimas 24 horas.' }));
      e.eventos.forEach(function (ev) {
        c.appendChild(h('div', { class: 'bb-ev' + (ev.alerta ? ' al' : '') }, [
          h('span', { class: 'h', text: ev.hora }), h('span', { class: 'i', text: ev.icone }),
          h('div', { class: 't' }, [h('b', { text: ev.titulo }), ev.detalhe ? h('small', { text: ev.detalhe }) : null, h('small', { text: (ev.data !== e.hoje ? ev.dataBr + ' · ' : '') + ev.quem })]),
          ev.podeApagar ? h('button', { class: 'x', 'aria-label': 'Apagar', onclick: function () { apagar(ev); } }, ['🗑️']) : null
        ]));
      });
    }

    return {
      atualizar: function (e) { estado = e; desenhar(); },
      recarregar: function () { return o.chamar('bebe_estado', o.credenciais()).then(function (r) { if (r.ok) { estado = r; desenhar(); } return r; }); },
      estado: function () { return estado; }
    };
  }

  return { criar: criar, resumoTexto: resumoTexto, durTxt: durTxt };
})();
