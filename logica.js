/*
 * Sistema da Casa - lógica central
 * O mesmo código roda no Google Apps Script (servidor) e no modo demonstração (navegador).
 * Não usa nada específico do Google nem do navegador: recebe "env" com o banco e as fotos.
 *
 * env = {
 *   db:    { all(tabela), insert(tabela, obj), update(tabela, id, patch), remove(tabela, id) },
 *   fotos: { salvar(dataURL, nome) -> id, ler(id) -> dataURL },
 *   agora: function () { return new Date(); },
 *   senhaPainel: 'texto'
 * }
 */
var Logica = (function () {
  'use strict';

  var TABELAS = {
    Equipe: ['id', 'nome', 'cpf', 'funcao', 'dias', 'entrada', 'saida', 'intervalo', 'pernoite', 'checklist', 'ativa', 'bebe', 'nome_completo'],
    Tarefas: ['id', 'funcionaria', 'quando', 'titulo', 'detalhe', 'emoji', 'ordem', 'ativa'],
    Checklist: ['id', 'data', 'funcionaria', 'tarefa', 'titulo', 'detalhe', 'emoji', 'origem', 'feito', 'hora_feito', 'transferida'],
    Ponto: ['id', 'data', 'funcionaria', 'tipo', 'hora', 'momento', 'foto', 'lat', 'lng', 'precisao', 'distancia_m', 'pernoite', 'pendentes', 'manual', 'obs', 'registrado_em', 'justificativa', 'aprovacao'],
    Recados: ['id', 'data', 'para', 'texto', 'criado_em'],
    Compras: ['id', 'item', 'pedido_por', 'data', 'hora', 'status'],
    Ocorrencias: ['id', 'data', 'hora', 'funcionaria', 'tipo', 'texto', 'foto', 'status'],
    Ausencias: ['id', 'funcionaria', 'tipo', 'inicio', 'fim', 'obs'],
    Config: ['chave', 'valor'],
    Bebe: ['id', 'data', 'hora', 'momento', 'tipo', 'lado', 'ml', 'minutos', 'fim', 'xixi', 'coco', 'cor', 'consistencia',
      'valor', 'valor2', 'valor3', 'nome', 'dose', 'nivel', 'programado', 'avisar', 'obs', 'foto', 'quem', 'registrado_em', 'categoria', 'primeira'],
    RemediosBebe: ['id', 'nome', 'dose', 'horarios', 'inicio', 'fim', 'ativo', 'obs']
  };

  var DIAS_NOME = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
  var OFFSET_MIN = -180; // Recife: UTC-3, sem horário de verão
  var TURNO_PERNOITE_MIN = 40 * 60; // dia de pernoite: a saída é batida no dia seguinte
  var TURNO_MAX_MIN = 20 * 60; // entrada sem saída há mais de 20h: considera esquecida

  /* ---------------- utilidades de data e hora (hora local fixa) ---------------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function loc(d) { return new Date(d.getTime() + OFFSET_MIN * 60000); }
  function fmtData(d) { var l = loc(d); return l.getUTCFullYear() + '-' + pad(l.getUTCMonth() + 1) + '-' + pad(l.getUTCDate()); }
  function fmtHora(d) { var l = loc(d); return pad(l.getUTCHours()) + ':' + pad(l.getUTCMinutes()); }
  function fmtCompleto(d) { return fmtData(d) + ' ' + fmtHora(d) + ':' + pad(loc(d).getUTCSeconds()); }
  function partesData(s) { var p = String(s).split('-'); return [+p[0], +p[1], +p[2]]; }
  function diaSemana(s) { var p = partesData(s); return new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay(); }
  function somaDias(s, n) {
    var p = partesData(s); var d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n));
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  }
  function hhmm(s) {
    if (s === null || s === undefined || s === '') return null;
    var m = String(s).trim().match(/^(\d{1,2})\s*(?:[:hH]\s*(\d{2})?)?/); if (!m || +m[1] > 23) return null;
    return (+m[1]) * 60 + (+(m[2] || 0));
  }
  function minHhmm(m) {
    if (m === null || m === undefined) return '';
    var neg = m < 0; m = Math.abs(Math.round(m));
    return (neg ? '-' : '') + pad(Math.floor(m / 60)) + ':' + pad(m % 60);
  }
  // minutos absolutos (relógio local) a partir de "yyyy-MM-dd HH:mm"
  function minAbs(momento) {
    var m = String(momento).match(/(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})/);
    if (!m) return null;
    return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) / 60000;
  }
  function dataBr(s) { var p = partesData(s); return pad(p[2]) + '/' + pad(p[1]); }
  function ultimoDiaMes(mes) { var p = mes.split('-'); return new Date(Date.UTC(+p[0], +p[1], 0)).getUTCDate(); }

  function soDigitos(s) { return String(s || '').replace(/\D/g, ''); }
  function sim(v) { return String(v).toUpperCase() === 'SIM' || v === true || String(v).toUpperCase() === 'TRUE'; }
  function lista(s) { return String(s || '').split(',').map(function (x) { return x.trim(); }).filter(function (x) { return x !== ''; }); }
  function novoId(prefixo) { return (prefixo || '') + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function erro(msg) { var e = new Error(msg); e.amigavel = true; return e; }

  function distanciaM(lat1, lng1, lat2, lng2) {
    var R = 6371000, rad = Math.PI / 180;
    var dLat = (lat2 - lat1) * rad, dLng = (lng2 - lng1) * rad;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  }

  /* ---------------- leitura de dados ---------------- */
  function config(env) {
    var c = { raio_m: '150', tolerancia_min: '10', casa_lat: '', casa_lng: '', empregador: '', endereco: '', inicio: '', pernoite_ate: '10:00',
      bebe_nome: 'Fernandinho', bebe_nascimento: '', intervalo_mamada_h: '3', febre_c: '37.8' };
    env.db.all('Config').forEach(function (r) { if (r.chave) c[r.chave] = r.valor; });
    return c;
  }
  function pessoaPorCpf(env, cpf) {
    var d = soDigitos(cpf);
    if (d.length < 11) throw erro('CPF incompleto. Confira os números.');
    var p = env.db.all('Equipe').filter(function (r) { return soDigitos(r.cpf) === d && d !== ''; })[0];
    if (!p) throw erro('CPF não encontrado. Peça para a Gabi ou o Carlos cadastrar.');
    if (!sim(p.ativa)) throw erro('Seu cadastro está desativado. Fale com a Gabi ou o Carlos.');
    return p;
  }
  function pessoaPorId(env, id) {
    var p = env.db.all('Equipe').filter(function (r) { return r.id === id; })[0];
    if (!p) throw erro('Funcionária não encontrada.');
    return p;
  }
  function pontosDe(env, pessoaId) {
    return env.db.all('Ponto').filter(function (r) { return r.funcionaria === pessoaId; })
      .sort(function (a, b) { return a.momento < b.momento ? -1 : a.momento > b.momento ? 1 : 0; });
  }
  // Turno aberto = última batida é ENTRADA há menos de 20h
  function turnoAberto(env, pessoaId) {
    var ps = pontosDe(env, pessoaId); var ult = ps[ps.length - 1];
    if (!ult || ult.tipo !== 'ENTRADA') return null;
    var agoraMin = minAbs(fmtCompleto(env.agora()));
    var dona = env.db.all('Equipe').filter(function (r) { return r.id === pessoaId; })[0];
    var maximo = dona && lista(dona.pernoite).indexOf(String(diaSemana(ult.data))) >= 0 ? TURNO_PERNOITE_MIN : TURNO_MAX_MIN;
    if (agoraMin - minAbs(ult.momento) > maximo) return null;
    return ult;
  }

  /* ---------------- regras de tarefas ---------------- */
  // quando: TODO_DIA | DIAS:1,4 | MENSAL:1:3 (1ª quarta) / MENSAL:U:3 (última quarta) | DATA:2026-12-20
  function tarefaVale(t, pessoa, data) {
    if (!sim(t.ativa)) return false;
    var q = String(t.quando || '').toUpperCase(); var ds = diaSemana(data);
    if (q === 'TODO_DIA') return lista(pessoa.dias).indexOf(String(ds)) >= 0;
    if (q.indexOf('DIAS:') === 0) return lista(q.slice(5)).indexOf(String(ds)) >= 0;
    if (q.indexOf('DATA:') === 0) return q.slice(5) === data;
    if (q.indexOf('MENSAL:') === 0) {
      var p = q.split(':'); var semana = p[1]; var dia = +p[2];
      if (ds !== dia) return false;
      var d = partesData(data)[2];
      if (semana === 'U') return d + 7 > ultimoDiaMes(data.slice(0, 7));
      return Math.ceil(d / 7) === +semana;
    }
    return false;
  }
  function descreverQuando(q) {
    q = String(q || '').toUpperCase();
    var curtos = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
    if (q === 'TODO_DIA') return 'Todo dia de trabalho';
    if (q.indexOf('DIAS:') === 0) return lista(q.slice(5)).map(function (x) { return curtos[+x]; }).join(', ');
    if (q.indexOf('DATA:') === 0) return 'Só em ' + dataBr(q.slice(5));
    if (q.indexOf('MENSAL:') === 0) {
      var p = q.split(':');
      return (p[1] === 'U' ? 'Última ' : p[1] + 'ª ') + DIAS_NOME[+p[2]].toLowerCase().replace('-feira', '') + ' do mês';
    }
    return q;
  }

  // Tarefa cujo título começa com "Jantar" vira o cartão "Jantar de hoje" e nunca passa para o dia seguinte
  function ehJantar(titulo) { return /^\s*jantar\b/i.test(String(titulo || '')); }

  function rotinaDoDia(env, pessoa, data) {
    return env.db.all('Tarefas').filter(function (t) { return t.funcionaria === pessoa.id && tarefaVale(t, pessoa, data); })
      .sort(function (a, b) { return (+a.ordem || 0) - (+b.ordem || 0); });
  }

  // Monta a lista do dia. Com persistir=true grava no Checklist (só quando o turno está aberto).
  function montarLista(env, pessoa, data, persistir) {
    if (!sim(pessoa.checklist)) return [];
    var todas = env.db.all('Checklist');
    var doDia = todas.filter(function (r) { return r.funcionaria === pessoa.id && r.data === data; });
    var rotina = rotinaDoDia(env, pessoa, data);
    var idsRotina = rotina.map(function (t) { return t.id; });
    var pendentes = todas.filter(function (r) {
      return r.funcionaria === pessoa.id && r.data < data && !sim(r.feito) && !r.transferida;
    });
    var novas = [];
    pendentes.forEach(function (r) {
      var origemData = String(r.origem).indexOf('PENDENTE:') === 0 ? r.origem.slice(9) : r.data;
      var repete = idsRotina.indexOf(r.tarefa) >= 0 && String(r.origem).indexOf('AVULSA') !== 0;
      var jaExiste = doDia.some(function (x) { return x.tarefa === r.tarefa && String(x.origem).indexOf('PENDENTE:') === 0; });
      if (!repete && !jaExiste && !ehJantar(r.titulo)) {
        novas.push({ id: novoId('c'), data: data, funcionaria: pessoa.id, tarefa: r.tarefa, titulo: r.titulo, detalhe: r.detalhe,
          emoji: r.emoji, origem: 'PENDENTE:' + origemData, feito: '', hora_feito: '', transferida: '' });
      }
      if (persistir) env.db.update('Checklist', r.id, { transferida: data });
    });
    rotina.forEach(function (t) {
      var existe = doDia.some(function (x) { return x.tarefa === t.id && String(x.origem).indexOf('PENDENTE:') !== 0; });
      if (!existe) {
        novas.push({ id: novoId('c'), data: data, funcionaria: pessoa.id, tarefa: t.id, titulo: t.titulo, detalhe: t.detalhe,
          emoji: t.emoji, origem: String(t.quando).toUpperCase().indexOf('DATA:') === 0 ? 'AVULSA' : 'ROTINA', feito: '', hora_feito: '', transferida: '' });
      }
    });
    if (persistir) novas.forEach(function (n) { env.db.insert('Checklist', n); });
    var resultado = doDia.concat(novas);
    var ordemRotina = {}; rotina.forEach(function (t, i) { ordemRotina[t.id] = i; });
    resultado.sort(function (a, b) {
      var pa = String(a.origem).indexOf('PENDENTE:') === 0 ? 0 : 1, pb = String(b.origem).indexOf('PENDENTE:') === 0 ? 0 : 1;
      if (pa !== pb) return pa - pb;
      var oa = ordemRotina[a.tarefa] === undefined ? 999 : ordemRotina[a.tarefa];
      var ob = ordemRotina[b.tarefa] === undefined ? 999 : ordemRotina[b.tarefa];
      return oa - ob;
    });
    return resultado.map(formatarItem);
  }
  function formatarItem(r) {
    var pend = String(r.origem).indexOf('PENDENTE:') === 0;
    return { id: r.id, titulo: r.titulo, detalhe: r.detalhe || '', emoji: r.emoji || '✅', feito: sim(r.feito),
      hora_feito: r.hora_feito || '', pendenteDe: pend ? dataBr(r.origem.slice(9)) : '', avulsa: r.origem === 'AVULSA', jantar: !pend && ehJantar(r.titulo) };
  }

  /* ---------------- tela da funcionária ---------------- */
  function estadoFuncionaria(env, pessoa) {
    var agora = env.agora(); var hoje = fmtData(agora);
    var aberto = turnoAberto(env, pessoa.id);
    var dataTurno = aberto ? aberto.data : hoje;
    var ps = pontosDe(env, pessoa.id);
    var saidaHoje = null;
    if (!aberto) {
      var ult = ps[ps.length - 1];
      if (ult && ult.tipo === 'SAIDA' && ult.data === hoje) saidaHoje = ult.hora;
    }
    var entradaHoje = null;
    ps.forEach(function (p) { if (p.tipo === 'ENTRADA' && p.data === dataTurno && !entradaHoje) entradaHoje = p.hora; });
    var tarefas = montarLista(env, pessoa, dataTurno, !!aberto);
    var recados = env.db.all('Recados').filter(function (r) {
      return r.data === hoje && (r.para === 'TODAS' || r.para === pessoa.id);
    }).map(function (r) { return r.texto; });
    var ds = diaSemana(dataTurno); var diaPernoite = lista(pessoa.pernoite).indexOf(String(ds)) >= 0;
    var ausencia = env.db.all('Ausencias').filter(function (a) {
      return a.funcionaria === pessoa.id && a.inicio <= hoje && (a.fim || a.inicio) >= hoje;
    })[0];
    var bebe = sim(pessoa.bebe) ? bebeEstado(env, { id: pessoa.id, nome: pessoa.nome, familia: false }) : null;
    return {
      ok: true, bebe: bebe,
      pessoa: { id: pessoa.id, nome: pessoa.nome, funcao: pessoa.funcao, checklist: sim(pessoa.checklist), bebe: sim(pessoa.bebe) },
      hoje: hoje, dataTurno: dataTurno, diaNome: DIAS_NOME[ds], dataBr: dataBr(dataTurno), horaServidor: fmtHora(agora),
      turnoAberto: !!aberto, entrada: aberto ? aberto.hora : entradaHoje, saida: saidaHoje,
      // no dia do pernoite (ou de madrugada) pergunta se vai dormir; de manhã, a saída já conta como pernoite
      perguntarPernoite: diaPernoite && (hoje === dataTurno || hhmm(fmtHora(agora)) < 300),
      hojePernoite: diaPernoite && hoje === dataTurno, dormiuAqui: diaPernoite && !!aberto && hoje > dataTurno && hhmm(fmtHora(agora)) >= 300,
      pernoiteAte: config(env).pernoite_ate,
      diaDeTrabalho: lista(pessoa.dias).indexOf(String(diaSemana(hoje))) >= 0,
      ausencia: ausencia ? ausencia.tipo : '',
      tarefas: tarefas, recados: recados
    };
  }

  function baterPonto(env, d) {
    var pessoa = pessoaPorCpf(env, d.cpf);
    var tipo = d.tipo === 'SAIDA' ? 'SAIDA' : 'ENTRADA';
    var aberto = turnoAberto(env, pessoa.id);
    if (tipo === 'ENTRADA' && aberto) throw erro('Você já bateu a entrada às ' + aberto.hora + '.');
    if (tipo === 'SAIDA' && !aberto) throw erro('Não achei sua entrada de hoje. Bata a entrada primeiro ou avise a Gabi.');
    if (!d.foto) throw erro('Falta a selfie. Tire a foto para bater o ponto.');
    var agora = env.agora(); var hora = fmtHora(agora);
    var data = tipo === 'ENTRADA' ? fmtData(agora) : aberto.data;
    // fora do local (ou sem localização): não bloqueia, mas pede justificativa e fica para a família aprovar
    var cfg = config(env); var dist = '', motivoLocal = '', justificativa = '';
    if (cfg.casa_lat && cfg.casa_lng) {
      if (d.lat && d.lng) {
        dist = String(distanciaM(+d.lat, +d.lng, +cfg.casa_lat, +cfg.casa_lng));
        if (+dist > (+cfg.raio_m || 150)) motivoLocal = 'FORA';
      } else motivoLocal = 'SEM_LOCAL';
    }
    if (motivoLocal) {
      justificativa = String(d.justificativa || '').trim().slice(0, 300);
      if (justificativa.length < 3) return { ok: false, precisaJustificar: motivoLocal, distancia: dist === '' ? null : +dist, erro: 'Escreva o motivo de bater o ponto fora de casa.' };
    }
    var fotoId = env.fotos.salvar(d.foto, data + '_' + hora.replace(':', 'h') + '_' + pessoa.nome + '_' + tipo);
    var pendentes = '';
    if (tipo === 'SAIDA' && sim(pessoa.checklist)) {
      pendentes = String(env.db.all('Checklist').filter(function (r) {
        return r.funcionaria === pessoa.id && r.data === data && !sim(r.feito);
      }).length);
    }
    var momento = fmtData(agora) + ' ' + hora;
    env.db.insert('Ponto', {
      id: novoId('p'), data: data, funcionaria: pessoa.id, tipo: tipo, hora: hora, momento: momento, foto: fotoId,
      lat: d.lat ? String(d.lat) : '', lng: d.lng ? String(d.lng) : '', precisao: d.precisao ? String(Math.round(d.precisao)) : '',
      distancia_m: dist, pernoite: tipo === 'SAIDA' && (d.pernoite || (fmtData(agora) > data && hhmm(hora) >= 300 && lista(pessoa.pernoite).indexOf(String(diaSemana(data))) >= 0)) ? 'SIM' : '', pendentes: pendentes, manual: '', obs: '',
      registrado_em: fmtCompleto(agora), justificativa: justificativa, aprovacao: motivoLocal ? 'PENDENTE' : ''
    });
    var estado = estadoFuncionaria(env, pessoa);
    estado.batida = { tipo: tipo, hora: hora, pendentes: +pendentes || 0, aguardaAprovacao: !!motivoLocal };
    return estado;
  }

  function marcarTarefa(env, d) {
    var pessoa = pessoaPorCpf(env, d.cpf);
    var aberto = turnoAberto(env, pessoa.id);
    if (!aberto) throw erro('Bata o ponto de entrada para marcar as tarefas.');
    var item = env.db.all('Checklist').filter(function (r) { return r.id === d.id && r.funcionaria === pessoa.id; })[0];
    if (!item) throw erro('Tarefa não encontrada. Feche e abra de novo.');
    if (item.data !== aberto.data) throw erro('Essa tarefa é de outro dia.');
    var hora = d.feito ? fmtHora(env.agora()) : '';
    env.db.update('Checklist', item.id, { feito: d.feito ? 'SIM' : '', hora_feito: hora });
    return { ok: true, id: item.id, feito: !!d.feito, hora_feito: hora };
  }

  function avisarAcabou(env, d) {
    var pessoa = pessoaPorCpf(env, d.cpf);
    var agora = env.agora();
    var abertos = env.db.all('Compras').filter(function (c) { return c.status !== 'COMPRADO'; })
      .map(function (c) { return String(c.item).trim().toLowerCase(); });
    var itens = (d.itens || []).map(function (x) { return String(x).trim(); }).filter(function (x) { return x; });
    if (!itens.length) throw erro('Escolha ou escreva o que acabou.');
    var novos = 0;
    itens.forEach(function (it) {
      if (abertos.indexOf(it.toLowerCase()) >= 0) return;
      env.db.insert('Compras', { id: novoId('m'), item: it, pedido_por: pessoa.id, data: fmtData(agora), hora: fmtHora(agora), status: 'PEDIDO' });
      abertos.push(it.toLowerCase()); novos++;
    });
    return { ok: true, novos: novos, repetidos: itens.length - novos };
  }

  function avisarProblema(env, d) {
    var pessoa = pessoaPorCpf(env, d.cpf);
    if (!d.texto && !d.foto) throw erro('Escreva o que aconteceu ou tire uma foto.');
    var agora = env.agora();
    var fotoId = d.foto ? env.fotos.salvar(d.foto, fmtData(agora) + '_problema_' + pessoa.nome) : '';
    env.db.insert('Ocorrencias', { id: novoId('o'), data: fmtData(agora), hora: fmtHora(agora), funcionaria: pessoa.id,
      tipo: d.tipo || 'Outro', texto: d.texto || '', foto: fotoId, status: 'NOVA' });
    return { ok: true };
  }

  /* ---------------- painel da família ---------------- */
  function paresDoDia(pontos) {
    // Junta ENTRADA + SAIDA em pares, agrupados pela data do turno
    var pares = []; var aberto = null;
    pontos.forEach(function (p) {
      if (p.tipo === 'ENTRADA') { if (aberto) pares.push({ data: aberto.data, e: aberto, s: null }); aberto = p; }
      else if (p.tipo === 'SAIDA') {
        if (aberto) { pares.push({ data: aberto.data, e: aberto, s: p }); aberto = null; }
        else pares.push({ data: p.data, e: null, s: p });
      }
    });
    if (aberto) pares.push({ data: aberto.data, e: aberto, s: null });
    return pares;
  }
  function infoBatida(p, cfg) {
    if (!p) return null;
    var dist = p.distancia_m === '' || p.distancia_m === undefined ? null : +p.distancia_m;
    var local = 'sem';
    if (dist !== null) local = dist <= (+cfg.raio_m || 150) ? 'casa' : 'fora';
    else if (p.lat) local = 'sem_casa';
    return { id: p.id, hora: p.hora, diaSeguinte: String(p.momento).slice(0, 10) > p.data ? ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'][diaSemana(String(p.momento).slice(0, 10))] : '', foto: p.foto || '', local: local, distancia: dist, manual: sim(p.manual), obs: p.obs || '',
      lat: p.lat || '', lng: p.lng || '', precisao: p.precisao || '', registrado: p.registrado_em || '', justificativa: p.justificativa || '', aprovacao: p.aprovacao || '',
      pernoite: sim(p.pernoite), pendentes: p.pendentes === '' ? null : +p.pendentes };
  }

  function calcularDia(pessoa, data, pares, ausencia, cfg, hoje, aberto) {
    var tol = +cfg.tolerancia_min || 0;
    var ds = diaSemana(data);
    var programado = lista(pessoa.dias).indexOf(String(ds)) >= 0;
    var eP = hhmm(pessoa.entrada), sP = hhmm(pessoa.saida), intervalo = +pessoa.intervalo || 0;
    var previsto = null;
    if (programado && eP !== null && sP !== null) {
      var bruto = sP - eP; if (bruto < 0) bruto += 1440;
      previsto = bruto > 360 ? bruto - intervalo : bruto;
    }
    var brutoTrab = 0, completo = true, extraPernoite = 0;
    pares.forEach(function (p) {
      if (p.e && p.s && sim(p.s.pernoite) && sP !== null && String(p.s.momento).slice(0, 10) > data) {
        // pernoite: o dia vale até a saída combinada; a noite não conta como hora; depois do limite do dia seguinte é extra
        var ini = minAbs(p.e.momento), fimDia = minAbs(data + ' ' + minHhmm(sP));
        var limite = minAbs(somaDias(data, 1) + ' ' + minHhmm(hhmm(cfg.pernoite_ate) === null ? 600 : hhmm(cfg.pernoite_ate)));
        brutoTrab += Math.max(0, fimDia - ini);
        extraPernoite += Math.max(0, minAbs(p.s.momento) - limite);
      } else if (p.e && p.s) brutoTrab += minAbs(p.s.momento) - minAbs(p.e.momento);
      else completo = false;
    });
    var interv = brutoTrab > 360 ? intervalo : 0;
    var trabalhado = pares.length ? Math.max(0, brutoTrab - interv) + extraPernoite : null;
    var primeira = pares.filter(function (p) { return p.e; })[0];
    var atraso = 0;
    if (programado && eP !== null && primeira) {
      var diff = hhmm(primeira.e.hora) - eP;
      if (diff > tol) atraso = diff;
    }
    var saldo = null, extra = 0, menos = 0;
    var emAndamento = aberto && pares.some(function (p) { return p.e && !p.s && p.e.id === aberto.id; });
    if (pares.length && completo && !emAndamento) {
      if (!programado) saldo = trabalhado; // dia fora da escala: tudo conta como extra
      else if (previsto !== null) saldo = trabalhado - previsto;
      if (saldo !== null) { if (saldo > tol) extra = saldo; else if (saldo < -tol) menos = -saldo; }
    }
    var status;
    if (ausencia) status = ausencia.tipo;
    else if (pares.length) status = emAndamento ? 'TRABALHANDO' : (completo ? 'TRABALHOU' : 'SEM_SAIDA');
    else if (programado && data < hoje) status = 'FALTA';
    else if (programado && data === hoje) status = 'AGUARDANDO';
    else status = 'FOLGA';
    var batidas = pares.map(function (p) { return { entrada: infoBatida(p.e, cfg), saida: infoBatida(p.s, cfg) }; });
    return {
      data: data, dataBr: dataBr(data), diaSemana: ds, diaCurto: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'][ds],
      programado: programado, status: status, batidas: batidas,
      trabalhado: trabalhado, previsto: previsto, intervalo: interv, atraso: atraso, extra: extra, menos: menos,
      pernoite: pares.some(function (p) { return p.s && sim(p.s.pernoite); }),
      aguardaAprovacao: batidas.some(function (b) { return (b.entrada && b.entrada.aprovacao === 'PENDENTE') || (b.saida && b.saida.aprovacao === 'PENDENTE'); }),
      foraDeCasa: batidas.some(function (b) { return (b.entrada && b.entrada.local === 'fora') || (b.saida && b.saida.local === 'fora'); }),
      ausenciaObs: ausencia ? (ausencia.obs || '') : ''
    };
  }

  function folhaDoMes(env, pessoaId, mes) {
    var pessoa = pessoaPorId(env, pessoaId);
    var cfg = config(env); var hoje = fmtData(env.agora());
    if (!/^\d{4}-\d{2}$/.test(mes)) mes = hoje.slice(0, 7);
    var pontos = pontosDe(env, pessoa.id);
    var pares = paresDoDia(pontos).filter(function (p) { return p.data.slice(0, 7) === mes; });
    var aberto = turnoAberto(env, pessoa.id);
    var aus = env.db.all('Ausencias').filter(function (a) { return a.funcionaria === pessoa.id; });
    var check = env.db.all('Checklist').filter(function (r) { return r.funcionaria === pessoa.id && r.data.slice(0, 7) === mes; });
    var n = ultimoDiaMes(mes); var dias = [];
    var tot = { trabalhado: 0, previsto: 0, atraso: 0, extra: 0, menos: 0, diasTrab: 0, faltas: 0, pernoites: 0, atrasos: 0, semSaida: 0, fora: 0, aprovar: 0, tarefasFeitas: 0, tarefasTotal: 0 };
    for (var i = 1; i <= n; i++) {
      var data = mes + '-' + pad(i);
      if (data > hoje) break;
      if (cfg.inicio && data < cfg.inicio) continue; // antes do sistema começar
      var ausencia = aus.filter(function (a) { return a.inicio <= data && (a.fim || a.inicio) >= data; })[0];
      var dia = calcularDia(pessoa, data, pares.filter(function (p) { return p.data === data; }), ausencia, cfg, hoje, aberto);
      var tarefas = check.filter(function (r) { return r.data === data; }).map(formatarItem);
      dia.tarefas = tarefas;
      dia.tarefasFeitas = tarefas.filter(function (t) { return t.feito; }).length;
      if (dia.trabalhado !== null && dia.status !== 'TRABALHANDO') { tot.trabalhado += dia.trabalhado; tot.diasTrab++; }
      if (dia.previsto && !ausencia && dia.status !== 'TRABALHANDO' && dia.status !== 'AGUARDANDO') tot.previsto += dia.previsto;
      tot.atraso += dia.atraso; if (dia.atraso) tot.atrasos++;
      tot.extra += dia.extra; tot.menos += dia.menos;
      if (dia.status === 'FALTA') tot.faltas++;
      if (dia.status === 'SEM_SAIDA') tot.semSaida++;
      if (dia.pernoite) tot.pernoites++;
      if (dia.foraDeCasa) tot.fora++;
      if (dia.aguardaAprovacao) tot.aprovar++;
      tot.tarefasFeitas += dia.tarefasFeitas; tot.tarefasTotal += tarefas.length;
      dias.push(dia);
    }
    return { ok: true, pessoa: semCpf(pessoa, true), mes: mes, dias: dias, totais: tot, config: cfg };
  }

  function semCpf(p, manter) {
    var o = {}; Object.keys(p).forEach(function (k) { o[k] = p[k]; });
    if (!manter) delete o.cpf;
    return o;
  }

  function resumoHoje(env) {
    var cfg = config(env); var agora = env.agora(); var hoje = fmtData(agora);
    var equipe = env.db.all('Equipe');
    var aus = env.db.all('Ausencias');
    var pessoas = equipe.filter(function (p) { return sim(p.ativa); }).map(function (p) {
      var pontos = pontosDe(env, p.id);
      var aberto = turnoAberto(env, p.id);
      var data = aberto ? aberto.data : hoje;
      var pares = paresDoDia(pontos).filter(function (x) { return x.data === data; });
      var ausencia = aus.filter(function (a) { return a.funcionaria === p.id && a.inicio <= data && (a.fim || a.inicio) >= data; })[0];
      var dia = calcularDia(p, data, pares, ausencia, cfg, hoje, aberto);
      var tarefas = env.db.all('Checklist').filter(function (r) { return r.funcionaria === p.id && r.data === data; }).map(formatarItem);
      if (!tarefas.length && sim(p.checklist)) {
        tarefas = montarLista(env, p, data, false); dia.previa = true;
      }
      dia.tarefas = tarefas;
      dia.tarefasFeitas = tarefas.filter(function (t) { return t.feito; }).length;
      var eP = hhmm(p.entrada);
      dia.atrasadaAgora = dia.status === 'AGUARDANDO' && eP !== null && hhmm(fmtHora(agora)) > eP + (+cfg.tolerancia_min || 0);
      dia.pessoa = { id: p.id, nome: p.nome, funcao: p.funcao, entrada: p.entrada, saida: p.saida, checklist: sim(p.checklist) };
      return dia;
    });
    return { hoje: hoje, dataBr: dataBr(hoje), diaNome: DIAS_NOME[diaSemana(hoje)], hora: fmtHora(agora), pessoas: pessoas };
  }

  function adminResumo(env) {
    var hoje = fmtData(env.agora());
    var limite = somaDias(hoje, -30);
    var bebe = null;
    if (env.db.all('Equipe').some(function (p) { return sim(p.bebe) && sim(p.ativa); }) || env.db.all('Bebe').length) bebe = bebeEstado(env, { id: 'FAM:Família', nome: 'Família', familia: true });
    return {
      ok: true, bebe: bebe,
      resumo: resumoHoje(env),
      aprovacoes: env.db.all('Ponto').filter(function (p) { return p.aprovacao === 'PENDENTE'; }).map(function (p) {
        var o = infoBatida(p, config(env)); o.tipo = p.tipo; o.funcionaria = p.funcionaria; o.dataBr = dataBr(p.data); return o;
      }),
      equipe: env.db.all('Equipe'),
      tarefas: env.db.all('Tarefas').map(function (t) { var o = semCpf(t, true); o.quandoTexto = descreverQuando(t.quando); return o; }),
      config: config(env),
      recados: env.db.all('Recados').filter(function (r) { return r.data >= somaDias(hoje, -7); })
        .sort(function (a, b) { return a.data < b.data ? 1 : -1; }),
      compras: env.db.all('Compras').filter(function (c) { return c.status !== 'COMPRADO' || c.data >= somaDias(hoje, -7); })
        .sort(function (a, b) { return (a.data + a.hora) < (b.data + b.hora) ? 1 : -1; }),
      ocorrencias: env.db.all('Ocorrencias').filter(function (o) { return o.status !== 'RESOLVIDA' || o.data >= limite; })
        .sort(function (a, b) { return (a.data + a.hora) < (b.data + b.hora) ? 1 : -1; }),
      ausencias: env.db.all('Ausencias').filter(function (a) { return (a.fim || a.inicio) >= somaDias(hoje, -60); })
        .sort(function (a, b) { return a.inicio < b.inicio ? 1 : -1; })
    };
  }

  var EDITAVEIS = ['Equipe', 'Tarefas', 'Recados', 'Ausencias', 'Config', 'Compras', 'Ocorrencias', 'Ponto', 'Checklist', 'RemediosBebe', 'Bebe'];

  function adminSalvar(env, d) {
    var tabela = d.tabela; var reg = d.registro || {};
    if (EDITAVEIS.indexOf(tabela) < 0) throw erro('Tabela não permitida.');
    var cols = TABELAS[tabela]; var chave = cols[0];
    var limpo = {}; cols.forEach(function (c) { if (reg[c] !== undefined && reg[c] !== null) limpo[c] = String(reg[c]); });
    if (tabela === 'Equipe' && limpo.cpf !== undefined) {
      limpo.cpf = soDigitos(limpo.cpf);
      if (limpo.cpf && limpo.cpf.length !== 11) throw erro('O CPF precisa ter 11 números.');
      var dup = env.db.all('Equipe').filter(function (p) { return limpo.cpf && soDigitos(p.cpf) === limpo.cpf && p.id !== limpo.id; })[0];
      if (dup) throw erro('Esse CPF já está cadastrado para ' + dup.nome + '.');
    }
    if (tabela === 'Recados' && !limpo.criado_em) limpo.criado_em = fmtCompleto(env.agora());
    if (tabela === 'RemediosBebe' && limpo.horarios !== undefined) {
      limpo.horarios = lista(limpo.horarios.replace(/[;\s]+/g, ',')).map(function (x) { var m = hhmm(x); return m === null ? null : minHhmm(m); })
        .filter(function (x) { return x; }).sort().join(',');
      if (!limpo.horarios && !limpo.id) throw erro('Informe pelo menos um horário (ex.: 09:00).');
    }
    var existe = limpo[chave] && env.db.all(tabela).some(function (r) { return r[chave] === limpo[chave]; });
    if (existe) {
      var patch = {}; Object.keys(limpo).forEach(function (k) { if (k !== chave) patch[k] = limpo[k]; });
      env.db.update(tabela, limpo[chave], patch);
    } else {
      if (!limpo[chave]) limpo[chave] = novoId(tabela.charAt(0).toLowerCase());
      cols.forEach(function (c) { if (limpo[c] === undefined) limpo[c] = ''; });
      env.db.insert(tabela, limpo);
    }
    // tarefa nova ou alterada entra na lista de quem já está trabalhando
    if (tabela === 'Tarefas') {
      var t = env.db.all('Tarefas').filter(function (x) { return x.id === limpo[chave]; })[0];
      if (t) {
        var pessoa = env.db.all('Equipe').filter(function (p) { return p.id === t.funcionaria; })[0];
        var ab = pessoa && turnoAberto(env, pessoa.id);
        if (ab) montarLista(env, pessoa, ab.data, true);
      }
    }
    return { ok: true, id: limpo[chave] };
  }

  function adminApagar(env, d) {
    if (['Recados', 'Ausencias', 'Tarefas', 'Compras', 'Ocorrencias', 'Ponto', 'Checklist', 'RemediosBebe', 'Bebe'].indexOf(d.tabela) < 0) throw erro('Não é possível apagar aqui.');
    env.db.remove(d.tabela, d.id);
    return { ok: true };
  }

  function adminPontoManual(env, d) {
    var pessoa = pessoaPorId(env, d.funcionaria);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.data || '')) throw erro('Informe a data.');
    var h = hhmm(d.hora); if (h === null) throw erro('Informe a hora (ex.: 07:30).');
    var hora = minHhmm(h);
    var tipo = d.tipo === 'SAIDA' ? 'SAIDA' : 'ENTRADA';
    var dataMomento = d.data;
    if (tipo === 'SAIDA') {
      var ent = pontosDe(env, pessoa.id).filter(function (p) { return p.tipo === 'ENTRADA' && p.data === d.data; }).pop();
      if (ent && hhmm(ent.hora) > h) dataMomento = somaDias(d.data, 1); // saída depois da meia-noite
    }
    env.db.insert('Ponto', { id: novoId('p'), data: d.data, funcionaria: pessoa.id, tipo: tipo, hora: hora, momento: dataMomento + ' ' + hora,
      foto: '', lat: '', lng: '', precisao: '', distancia_m: '', pernoite: d.pernoite ? 'SIM' : '', pendentes: '', manual: 'SIM',
      obs: d.obs || 'Lançado no painel', registrado_em: fmtCompleto(env.agora()) });
    return { ok: true };
  }

  /* ---------------- diário do bebê ---------------- */
  var TIPOS_BEBE = {
    PEITO: ['🤱', 'Peito'], MAMADEIRA: ['🍼', 'Mamadeira'], ALIMENTACAO: ['🥄', 'Alimentação'], PAPINHA: ['🥄', 'Alimentação'], ORDENHA: ['🥛', 'Ordenha'],
    FRALDA: ['🧷', 'Fralda'], SONO: ['😴', 'Sono'], BANHO: ['🛁', 'Banho'], REMEDIO: ['💊', 'Remédio'],
    TEMPERATURA: ['🌡️', 'Temperatura'], GOLFOU: ['🤢', 'Golfou'], CHORO: ['😭', 'Choro ou cólica'],
    MEDIDAS: ['⚖️', 'Peso e medidas'], VACINA: ['💉', 'Vacina'], CONSULTA: ['🩺', 'Consulta'],
    ANOTACAO: ['📝', 'Anotação'], PLANTAO: ['📋', 'Passagem de plantão']
  };
  var CORES_ATENCAO = ['Claro ou branco', 'Com sangue'];
  var LADOS = { E: 'Esquerdo', D: 'Direito', A: 'Os dois' };

  function num(v) { if (v === null || v === undefined || v === '') return null; var n = parseFloat(String(v).replace(',', '.')); return isNaN(n) ? null : n; }
  function numBr(n, casas) { return n === null ? '' : (casas ? n.toFixed(casas) : String(Math.round(n))).replace('.', ','); }
  function durTxt(m) { m = Math.round(m || 0); if (m < 60) return m + ' min'; return Math.floor(m / 60) + 'h' + pad(m % 60); }

  function autorBebe(env, d) {
    if (d.senha !== undefined && d.senha !== null && d.senha !== '') {
      if (d.senha !== env.senhaPainel) { var e = erro('Senha do painel incorreta.'); e.senhaErrada = true; throw e; }
      var nome = String(d.quem || 'Família').trim().slice(0, 30) || 'Família';
      return { id: 'FAM:' + nome, nome: nome, familia: true };
    }
    var p = pessoaPorCpf(env, d.cpf);
    if (!sim(p.bebe)) throw erro('Seu cadastro não tem acesso ao registro do bebê.');
    return { id: p.id, nome: p.nome, familia: false };
  }
  function nomeQuem(env, id, cacheEquipe) {
    if (String(id).indexOf('FAM:') === 0) return id.slice(4);
    var p = (cacheEquipe || env.db.all('Equipe')).filter(function (x) { return x.id === id; })[0];
    return p ? p.nome : '';
  }
  function cfgBebe(cfg) {
    return { nome: cfg.bebe_nome || 'Bebê', nascimento: cfg.bebe_nascimento || '', intervalo: num(cfg.intervalo_mamada_h) || 3, febre: num(cfg.febre_c) || 37.8 };
  }
  function idadeTexto(nasc, hoje) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(nasc || '')) return '';
    var a = partesData(nasc), b = partesData(hoje);
    var dias = Math.round((Date.UTC(b[0], b[1] - 1, b[2]) - Date.UTC(a[0], a[1] - 1, a[2])) / 86400000);
    if (dias < 0) return 'ainda vai nascer';
    if (dias === 0) return 'nasceu hoje';
    if (dias < 60) return dias + (dias === 1 ? ' dia' : ' dias');
    var meses = (b[0] - a[0]) * 12 + (b[1] - a[1]); var resto;
    if (b[2] < a[2]) { meses--; resto = Math.round((Date.UTC(b[0], b[1] - 1, b[2]) - Date.UTC(b[0], b[1] - 2, a[2])) / 86400000); }
    else resto = b[2] - a[2];
    return meses + (meses === 1 ? ' mês' : ' meses') + (resto ? ' e ' + resto + (resto === 1 ? ' dia' : ' dias') : '');
  }
  // data/hora do registro: a hora informada; se for mais tarde que agora, é de ontem
  function momentoBebe(d, agora) {
    var hoje = fmtData(agora), agoraH = fmtHora(agora);
    var data = /^\d{4}-\d{2}-\d{2}$/.test(d.data || '') ? d.data : hoje;
    var h = hhmm(d.hora); var hora = h === null ? agoraH : minHhmm(h);
    if (!d.data && h !== null && h > hhmm(agoraH) + 5) data = somaDias(hoje, -1);
    return { data: data, hora: hora, momento: data + ' ' + hora };
  }
  function eventosBebe(env) {
    return env.db.all('Bebe').sort(function (a, b) { return a.momento < b.momento ? 1 : a.momento > b.momento ? -1 : (a.registrado_em < b.registrado_em ? 1 : -1); });
  }
  function sonoAberto(eventos) { return eventos.filter(function (e) { return e.tipo === 'SONO' && !e.fim; })[0] || null; }
  function fecharSono(env, ev, fimMomento, obs) {
    var min = Math.max(0, minAbs(fimMomento) - minAbs(ev.momento));
    var patch = { fim: fimMomento, minutos: String(min) };
    if (obs) patch.obs = obs;
    env.db.update('Bebe', ev.id, patch);
  }

  function agregar(eventos, ini, fim, agoraMin) {
    var t = { mamadas: 0, peito: 0, peitoMin: 0, mamadeiras: 0, ml: 0, alimentacoes: 0, fraldas: 0, xixi: 0, coco: 0, sonoMin: 0,
      banhos: 0, remedios: 0, tempMax: null, golfadas: 0, choroMin: 0, ordenhaMl: 0, anotacoes: 0 };
    eventos.forEach(function (e) {
      var m = minAbs(e.momento); if (m === null) return;
      if (e.tipo === 'SONO') {
        var f = e.fim ? minAbs(e.fim) : agoraMin;
        t.sonoMin += Math.max(0, Math.min(f, fim) - Math.max(m, ini));
        return;
      }
      if (m < ini || m >= fim) return;
      switch (e.tipo) {
        case 'PEITO': t.mamadas++; t.peito++; t.peitoMin += num(e.minutos) || 0; break;
        case 'MAMADEIRA': t.mamadas++; t.mamadeiras++; t.ml += num(e.ml) || 0; break;
        case 'PAPINHA': case 'ALIMENTACAO': t.alimentacoes++; break;
        case 'ORDENHA': t.ordenhaMl += num(e.ml) || 0; break;
        case 'FRALDA': t.fraldas++; if (sim(e.xixi)) t.xixi++; if (sim(e.coco)) t.coco++; break;
        case 'BANHO': t.banhos++; break;
        case 'REMEDIO': t.remedios++; break;
        case 'TEMPERATURA': var v = num(e.valor); if (v !== null && (t.tempMax === null || v > t.tempMax)) t.tempMax = v; break;
        case 'GOLFOU': t.golfadas++; break;
        case 'CHORO': t.choroMin += num(e.minutos) || 0; break;
        case 'ANOTACAO': case 'PLANTAO': t.anotacoes++; break;
      }
    });
    return t;
  }

  function descreverEvento(env, e, autor, agoraMin, equipe) {
    var t = TIPOS_BEBE[e.tipo] || ['•', e.tipo]; var det = []; var titulo = t[1];
    switch (e.tipo) {
      case 'PEITO': det.push(LADOS[e.lado] || e.lado); if (num(e.minutos)) det.push(num(e.minutos) + ' min'); break;
      case 'MAMADEIRA': det.push((num(e.ml) || 0) + ' ml'); if (e.nome) det.push(e.nome); break;
      case 'PAPINHA': case 'ALIMENTACAO':
        if (e.categoria) titulo = 'Alimentação: ' + e.categoria.toLowerCase();
        if (e.nome) det.push(e.nome); if (e.nivel) det.push('comeu: ' + e.nivel.toLowerCase()); if (sim(e.primeira)) det.push('⭐ primeira vez');
        break;
      case 'ORDENHA': det.push((num(e.ml) || 0) + ' ml'); if (e.lado) det.push(LADOS[e.lado] || e.lado); break;
      case 'FRALDA':
        titulo = sim(e.xixi) && sim(e.coco) ? 'Fralda: xixi e cocô' : sim(e.coco) ? 'Fralda: cocô' : 'Fralda: xixi';
        if (e.cor) det.push(e.cor); if (e.consistencia) det.push(e.consistencia); break;
      case 'SONO':
        titulo = e.fim ? 'Dormiu' : 'Dormindo';
        if (e.fim) { det.push(e.hora + ' às ' + e.fim.slice(11, 16)); det.push(durTxt(num(e.minutos))); }
        else { det.push('desde ' + e.hora); det.push('há ' + durTxt(agoraMin - minAbs(e.momento))); }
        break;
      case 'REMEDIO': titulo = e.nome || 'Remédio'; if (e.dose) det.push(e.dose); break;
      case 'TEMPERATURA': det.push(numBr(num(e.valor), 1) + ' °C'); break;
      case 'GOLFOU': if (e.nivel) det.push(e.nivel); break;
      case 'CHORO': if (num(e.minutos)) det.push(num(e.minutos) + ' min'); break;
      case 'MEDIDAS':
        if (num(e.valor)) det.push(numBr(num(e.valor), 3) + ' kg');
        if (num(e.valor2)) det.push(numBr(num(e.valor2), 1) + ' cm');
        if (num(e.valor3)) det.push('cabeça ' + numBr(num(e.valor3), 1) + ' cm');
        break;
      case 'VACINA': case 'CONSULTA': if (e.nome) det.push(e.nome); break;
    }
    if (e.obs) det.push(e.obs);
    var reg = minAbs(e.registrado_em);
    return {
      id: e.id, data: e.data, hora: e.hora, dataBr: dataBr(e.data), tipo: e.tipo, icone: t[0], titulo: titulo, detalhe: det.join(' · '),
      quem: nomeQuem(env, e.quem, equipe), alerta: sim(e.avisar), foto: e.foto || '', momento: e.momento,
      podeApagar: autor ? (autor.familia || (e.quem === autor.id && reg !== null && agoraMin - reg < 360)) : false
    };
  }

  function remediosDoDia(env, data, eventos, agoraMin) {
    var out = [];
    env.db.all('RemediosBebe').filter(function (r) {
      return sim(r.ativo) && (!r.inicio || r.inicio <= data) && (!r.fim || r.fim >= data);
    }).forEach(function (r) {
      lista(r.horarios).forEach(function (h) {
        var chave = r.id + '@' + h;
        var ev = eventos.filter(function (e) { return e.tipo === 'REMEDIO' && e.programado === chave && e.data === data; })[0];
        out.push({ chave: chave, nome: r.nome, dose: r.dose, obs: r.obs || '', horario: h, dado: !!ev, horaDado: ev ? ev.hora : '',
          quem: ev ? nomeQuem(env, ev.quem) : '', atrasado: !ev && agoraMin > minAbs(data + ' ' + h) + 30 });
      });
    });
    return out.sort(function (a, b) { return a.horario < b.horario ? -1 : 1; });
  }

  function bebeEstado(env, autor) {
    var cfg = config(env); var cb = cfgBebe(cfg);
    var agora = env.agora(); var hoje = fmtData(agora); var agoraMin = minAbs(fmtCompleto(agora));
    var ini = agoraMin - 1440;
    var eventos = eventosBebe(env); var equipe = env.db.all('Equipe');
    var recentes = eventos.filter(function (e) {
      var m = minAbs(e.momento);
      if (e.tipo === 'SONO') return !e.fim || minAbs(e.fim) >= ini;
      return m >= ini;
    });
    var totais = agregar(eventos, ini, agoraMin + 1, agoraMin);
    var ultMam = eventos.filter(function (e) { return e.tipo === 'PEITO' || e.tipo === 'MAMADEIRA'; })[0];
    var ultFralda = eventos.filter(function (e) { return e.tipo === 'FRALDA'; })[0];
    var dormindo = sonoAberto(eventos);
    var remedios = remediosDoDia(env, hoje, eventos, agoraMin);
    var alertas = [];
    recentes.forEach(function (e) {
      if (e.tipo === 'TEMPERATURA' && num(e.valor) >= cb.febre) alertas.push({ icone: '🌡️', texto: 'Temperatura de ' + numBr(num(e.valor), 1) + ' °C às ' + e.hora + ' (' + nomeQuem(env, e.quem, equipe) + ')' });
      else if (e.tipo === 'FRALDA' && CORES_ATENCAO.indexOf(e.cor) >= 0) alertas.push({ icone: '🧷', texto: 'Cocô "' + e.cor.toLowerCase() + '" às ' + e.hora + ' (' + nomeQuem(env, e.quem, equipe) + ')' });
      else if (sim(e.avisar) && e.tipo !== 'PLANTAO') alertas.push({ icone: '⚠️', texto: (TIPOS_BEBE[e.tipo] || ['', ''])[1] + ' às ' + e.hora + ': ' + (e.obs || e.nome || '') + ' (' + nomeQuem(env, e.quem, equipe) + ')' });
    });
    remedios.forEach(function (r) { if (r.atrasado) alertas.push({ icone: '💊', texto: r.nome + ' das ' + r.horario + ' ainda não foi dado' }); });
    var ultMamMin = ultMam ? agoraMin - minAbs(ultMam.momento) : null;
    var plantao = recentes.filter(function (e) { return e.tipo === 'PLANTAO'; })[0];
    var resumoTurno = null;
    if (!autor.familia) {
      var ab = turnoAberto(env, autor.id);
      if (ab) resumoTurno = agregar(eventos, minAbs(ab.momento), agoraMin + 1, agoraMin);
    }
    if (ultMam && ultMamMin > cb.intervalo * 60 + 30) alertas.push({ icone: '🍼', texto: 'Última mamada há ' + durTxt(ultMamMin) });
    return {
      ok: true, autor: { nome: autor.nome, familia: autor.familia },
      bebe: { nome: cb.nome, idade: idadeTexto(cb.nascimento, hoje), nascimento: cb.nascimento, intervalo: cb.intervalo, febre: cb.febre },
      agora: fmtHora(agora), hoje: hoje,
      ultimaMamada: ultMam ? { hora: ultMam.hora, ha: durTxt(ultMamMin), haMin: ultMamMin, tipo: ultMam.tipo, detalhe: descreverEvento(env, ultMam, null, agoraMin, equipe).detalhe,
        proxima: minHhmm((minAbs(ultMam.momento) + Math.round(cb.intervalo * 60)) % 1440) } : null,
      ultimaFralda: ultFralda ? { hora: ultFralda.hora, ha: durTxt(agoraMin - minAbs(ultFralda.momento)) } : null,
      dormindo: dormindo ? { desde: dormindo.hora, ha: durTxt(agoraMin - minAbs(dormindo.momento)) } : null,
      totais: totais, remedios: remedios, alertas: alertas, resumoTurno: resumoTurno,
      plantao: plantao ? { hora: plantao.hora, dataBr: dataBr(plantao.data), texto: plantao.obs, quem: nomeQuem(env, plantao.quem, equipe) } : null,
      eventos: recentes.map(function (e) { return descreverEvento(env, e, autor, agoraMin, equipe); })
    };
  }

  function bebeRegistrar(env, d) {
    var autor = autorBebe(env, d);
    var agora = env.agora(); var tipo = String(d.tipo || '').toUpperCase();
    var m = momentoBebe(d, agora);
    var eventos = eventosBebe(env);
    var aberto = sonoAberto(eventos);
    var base = { id: novoId('b'), data: m.data, hora: m.hora, momento: m.momento, quem: autor.id, registrado_em: fmtCompleto(agora) };
    if (tipo === 'ACORDOU') {
      if (!aberto) throw erro('Não encontrei o "dormiu". Registre quando ele dormir.');
      if (minAbs(m.momento) < minAbs(aberto.momento)) throw erro('A hora de acordar é antes da hora em que dormiu.');
      fecharSono(env, aberto, m.momento);
      return Object.assign(bebeEstado(env, autor), { registrado: 'Acordou às ' + m.hora });
    }
    if (tipo === 'DORMIU') {
      if (aberto) fecharSono(env, aberto, m.momento, 'Hora de acordar não registrada');
      env.db.insert('Bebe', Object.assign(base, { tipo: 'SONO' }));
      return Object.assign(bebeEstado(env, autor), { registrado: 'Dormiu às ' + m.hora });
    }
    if (!TIPOS_BEBE[tipo] || tipo === 'SONO') throw erro('Tipo de registro desconhecido.');
    if (tipo === 'ORDENHA' || tipo === 'VACINA' || tipo === 'CONSULTA') { /* qualquer pessoa pode, mas a tela da enfermeira não mostra */ }
    var r = { tipo: tipo };
    var cb = cfgBebe(config(env));
    switch (tipo) {
      case 'PEITO': r.lado = LADOS[d.lado] ? d.lado : 'A'; r.minutos = num(d.minutos) !== null ? String(num(d.minutos)) : ''; break;
      case 'MAMADEIRA': case 'ORDENHA':
        if (!(num(d.ml) > 0)) throw erro('Informe quantos ml.');
        r.ml = String(num(d.ml)); r.nome = d.nome || ''; r.lado = d.lado || ''; break;
      case 'PAPINHA': case 'ALIMENTACAO':
        r.tipo = 'ALIMENTACAO'; r.categoria = String(d.categoria || '').slice(0, 40); r.nome = String(d.nome || '').trim().slice(0, 200);
        if (!r.nome && !r.categoria) throw erro('Diga o que ele comeu.');
        r.nivel = d.nivel || ''; r.primeira = d.primeira ? 'SIM' : '';
        break;
      case 'FRALDA':
        if (!d.xixi && !d.coco) throw erro('Marque xixi, cocô ou os dois.');
        r.xixi = d.xixi ? 'SIM' : ''; r.coco = d.coco ? 'SIM' : ''; r.cor = d.coco ? (d.cor || '') : ''; r.consistencia = d.coco ? (d.consistencia || '') : '';
        if (CORES_ATENCAO.indexOf(r.cor) >= 0) r.avisar = 'SIM';
        break;
      case 'REMEDIO':
        if (d.programado) {
          var prog = env.db.all('RemediosBebe').filter(function (x) { return x.id === String(d.programado).split('@')[0]; })[0];
          if (!prog) throw erro('Remédio não encontrado.');
          r.programado = d.programado; r.nome = prog.nome; r.dose = prog.dose;
          var ja = eventos.some(function (e) { return e.tipo === 'REMEDIO' && e.programado === d.programado && e.data === m.data; });
          if (ja) throw erro('Esse horário já foi marcado como dado.');
        } else {
          if (!String(d.nome || '').trim()) throw erro('Escreva o nome do remédio.');
          r.nome = String(d.nome).trim(); r.dose = d.dose || '';
        }
        break;
      case 'TEMPERATURA':
        var tv = num(d.valor); if (tv === null || tv < 30 || tv > 45) throw erro('Temperatura inválida.');
        r.valor = String(tv); if (tv >= cb.febre) r.avisar = 'SIM'; break;
      case 'GOLFOU': r.nivel = d.nivel || ''; break;
      case 'CHORO': r.minutos = num(d.minutos) !== null ? String(num(d.minutos)) : ''; break;
      case 'MEDIDAS':
        if (num(d.valor) === null && num(d.valor2) === null && num(d.valor3) === null) throw erro('Informe o peso ou uma medida.');
        r.valor = num(d.valor) !== null ? String(num(d.valor)) : ''; r.valor2 = num(d.valor2) !== null ? String(num(d.valor2)) : '';
        r.valor3 = num(d.valor3) !== null ? String(num(d.valor3)) : ''; break;
      case 'VACINA': case 'CONSULTA':
        if (!String(d.nome || '').trim() && !String(d.obs || '').trim()) throw erro('Escreva o nome ou uma observação.');
        r.nome = String(d.nome || '').trim(); break;
      case 'ANOTACAO': case 'PLANTAO':
        if (!String(d.obs || '').trim() && !d.foto) throw erro('Escreva a anotação.');
        break;
    }
    r.obs = String(d.obs || '').trim().slice(0, 500);
    if (d.avisar) r.avisar = 'SIM';
    if (d.foto) r.foto = env.fotos.salvar(d.foto, m.data + '_' + m.hora.replace(':', 'h') + '_bebe_' + tipo.toLowerCase());
    // mamou ou tomou banho enquanto "dormindo": o sono termina nessa hora
    if (aberto && ['PEITO', 'MAMADEIRA', 'PAPINHA', 'ALIMENTACAO', 'BANHO'].indexOf(tipo) >= 0 && minAbs(m.momento) >= minAbs(aberto.momento)) fecharSono(env, aberto, m.momento);
    env.db.insert('Bebe', Object.assign(base, r));
    var titulo = (TIPOS_BEBE[tipo] || ['', tipo])[1];
    return Object.assign(bebeEstado(env, autor), { registrado: (tipo === 'REMEDIO' ? r.nome : titulo) + ' às ' + m.hora });
  }

  function bebeApagar(env, d) {
    var autor = autorBebe(env, d);
    var ev = env.db.all('Bebe').filter(function (e) { return e.id === d.id; })[0];
    if (!ev) throw erro('Registro não encontrado.');
    var agoraMin = minAbs(fmtCompleto(env.agora()));
    var podeApagar = autor.familia || (ev.quem === autor.id && agoraMin - minAbs(ev.registrado_em) < 360);
    if (!podeApagar) throw erro('Só dá para apagar os seus registros das últimas 6 horas. Peça para a Gabi corrigir.');
    env.db.remove('Bebe', ev.id);
    return Object.assign(bebeEstado(env, autor), { registrado: 'Registro apagado' });
  }

  function bebeHistorico(env, d) {
    var cfg = config(env); var cb = cfgBebe(cfg);
    var agora = env.agora(); var hoje = fmtData(agora); var agoraMin = minAbs(fmtCompleto(agora));
    var n = Math.min(60, Math.max(1, +d.dias || 14));
    var eventos = eventosBebe(env); var equipe = env.db.all('Equipe');
    var dias = [];
    for (var i = 0; i < n; i++) {
      var data = somaDias(hoje, -i); var ini = minAbs(data + ' 00:00');
      var t = agregar(eventos, ini, ini + 1440, agoraMin);
      t.data = data; t.dataBr = dataBr(data); t.diaCurto = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'][diaSemana(data)];
      dias.push(t);
    }
    var medidas = eventos.filter(function (e) { return e.tipo === 'MEDIDAS'; }).slice().reverse().map(function (e) {
      return { data: e.data, dataBr: dataBr(e.data), peso: num(e.valor), altura: num(e.valor2), cabeca: num(e.valor3), quem: nomeQuem(env, e.quem, equipe) };
    });
    var saude = eventos.filter(function (e) { return e.tipo === 'VACINA' || e.tipo === 'CONSULTA'; })
      .map(function (e) { return descreverEvento(env, e, { familia: true }, agoraMin, equipe); });
    var alimentos = {};
    eventos.slice().reverse().forEach(function (e) {
      if (e.tipo !== 'ALIMENTACAO' && e.tipo !== 'PAPINHA') return;
      lista(String(e.nome || '').replace(/ e /g, ',')).forEach(function (it) {
        var k = it.toLowerCase();
        if (!alimentos[k]) alimentos[k] = { nome: it.charAt(0).toUpperCase() + it.slice(1), categoria: e.categoria || '', desde: e.data, desdeBr: dataBr(e.data), vezes: 0, ultimaAceitacao: '' };
        alimentos[k].vezes++; if (e.nivel) alimentos[k].ultimaAceitacao = e.nivel;
      });
    });
    var dataSel = /^\d{4}-\d{2}-\d{2}$/.test(d.data || '') ? d.data : null;
    var doDia = dataSel ? eventos.filter(function (e) { return e.data === dataSel; }).map(function (e) { return descreverEvento(env, e, { familia: true }, agoraMin, equipe); }) : [];
    return { ok: true, bebe: { nome: cb.nome, idade: idadeTexto(cb.nascimento, hoje), nascimento: cb.nascimento, intervalo: cb.intervalo, febre: cb.febre },
      dias: dias, medidas: medidas, saude: saude, eventosDoDia: doDia, remedios: env.db.all('RemediosBebe'),
      alimentos: Object.keys(alimentos).map(function (k) { return alimentos[k]; }).sort(function (a, b) { return a.desde < b.desde ? -1 : 1; }) };
  }

  /* ---------------- cardápio do jantar (editável no painel, aba Rotina) ---------------- */
  // Detalhe: a 1ª linha é o resumo; as outras são o passo a passo.
  function jantaresIniciais() {
    function j(dia, titulo, linhas) {
      return { id: 'jantar-' + dia, funcionaria: 'p-belinha', quando: 'DIAS:' + dia, titulo: 'Jantar: ' + titulo, detalhe: linhas.join('\n'), emoji: '🍽️', ordem: '1', ativa: 'SIM' };
    }
    return [
      j(1, 'tapioca com frango e queijo', [
        'Deixar 3 potes tampados na geladeira: massa, frango e queijo.',
        'Massa: 100 g de goma de tapioca, peneirada.',
        'Frango: 100 g já cozido, temperado e bem desfiado (150 g de peito cru).',
        'Queijo Minas: 60 g ralado no ralo grosso.'
      ]),
      j(3, 'sopa de feijão com carne', [
        'Deixar a sopa pronta na panela, tampada, na geladeira.',
        'Separar: feijão de molho, 400 g de acém em cubos, 2 cenouras, 1 batata, 1 cebola, 2 dentes de alho, extrato de tomate, louro e 50 g de macarrão pequeno.',
        'Dourar bem a carne com 1 colher de azeite na panela de pressão. Juntar cebola, alho e 1 colher de extrato de tomate.',
        'Pôr 1 litro e meio de água e o louro. Cozinhar 20 minutos na pressão.',
        'Esperar a pressão sair toda. Juntar o feijão escorrido, a cenoura e a batata, sem passar de 2/3 da panela. Mais 25 minutos na pressão.',
        'Esperar a pressão sair toda. Tirar o louro e separar a carne.',
        'Deixar amornar e bater o feijão, os legumes e o caldo até ficar liso.',
        'Cortar a carne em pedacinhos de 1 cm, bem macios.',
        'Congelar metade do caldo e metade da carne, sem macarrão.',
        'Na outra metade, pôr sal aos poucos, provando. Ferver, cozinhar o macarrão até ficar macio e voltar a carne.',
        'Deixar esfriar um pouco e guardar na geladeira.',
        'Antes de sair: se as coxas de frango estiverem congeladas, passar para a geladeira.'
      ]),
      j(4, 'coxas de frango com macarrão', [
        'Deixar o frango e o macarrão prontos, em potes separados, na geladeira.',
        'Temperar 4 coxas com alho, limão e pouco sal. Deixar 30 minutos na geladeira.',
        'Assar a 200 graus por uns 45 minutos, virando na metade, até dourar.',
        'Conferir perto do osso: não pode ter nenhuma parte rosada.',
        'Cozinhar 120 g de macarrão curto até ficar macio.',
        'Misturar o macarrão com molho de tomate simples, para não ressecar.',
        'Deixar esfriar um pouco e guardar na geladeira.'
      ]),
      j(2, 'cuscuz com ovo mexido e queijo', [
        'Deixar na geladeira: a cuscuzeira montada, os ovos e o queijo.',
        'Cuscuz: misturar 100 g de flocão, 1 pitada de sal e 120 ml de água. Descansar 10 minutos.',
        'Pôr o cuscuz na cuscuzeira, tampar e guardar na geladeira.',
        'Ovos: quebrar 2 ovos hoje mesmo, em um potinho tampado, na geladeira.',
        'Queijo Minas: 60 g ralado no ralo grosso, em pote na geladeira.',
        'Antes de sair: pôr 250 g de feijão de molho em bastante água, na geladeira, para a sopa de quarta.'
      ])
    ];
  }

  /* ---------------- dados iniciais ---------------- */
  function dadosIniciais(demo, inicio) {
    var equipe = [
      { id: 'p-belinha', nome: 'Belinha', cpf: demo ? '11111111111' : '', funcao: 'Doméstica e babá', dias: '1,2,3,4,5', entrada: '06:30', saida: '15:54', intervalo: '60', pernoite: '5', checklist: 'SIM', ativa: 'SIM', bebe: 'NAO' },
      { id: 'p-duda', nome: 'Duda', cpf: demo ? '22222222222' : '', funcao: 'Babá de fim de semana', dias: '6,0', entrada: demo ? '08:00' : '', saida: demo ? '20:00' : '', intervalo: '120', pernoite: '6,0', checklist: 'NAO', ativa: 'SIM', bebe: 'NAO' },
      { id: 'p-solange', nome: 'Solange', cpf: demo ? '33333333333' : '', funcao: 'Cozinha', dias: '2,5,0', entrada: demo ? '08:00' : '', saida: demo ? '14:00' : '', intervalo: '0', pernoite: '', checklist: 'NAO', ativa: 'SIM', bebe: 'NAO' },
      { id: 'p-enfermeira', nome: 'Enfermeira', cpf: demo ? '44444444444' : '', funcao: 'Enfermeira do Fernandinho', dias: '1,2,3,4,5', entrada: demo ? '07:00' : '', saida: demo ? '19:00' : '', intervalo: '60', pernoite: '', checklist: 'SIM', ativa: demo ? 'SIM' : 'NAO', bebe: 'SIM' }
    ];
    var b = 'p-belinha'; var o = 0;
    function t(quando, emoji, titulo, detalhe, pessoa) {
      o += 10;
      return { id: 't' + o, funcionaria: pessoa || b, quando: quando, titulo: titulo, detalhe: detalhe || '', emoji: emoji, ordem: String(o), ativa: 'SIM' };
    }
    var tarefas = [
      t('TODO_DIA', '☕', 'Café da manhã do Carlos', 'Preparar e deixar pronto na mesa.'),
      t('TODO_DIA', '🥪', 'Lancheira e lanches das crianças', 'Seguir o cardápio da Gabi. Almoço do Guga já vem pronto do dia anterior.'),
      t('TODO_DIA', '🍱', 'Marmita do almoço do Carlos', 'Montar a marmita do almoço e deixar pronta para ele levar.'),
      t('TODO_DIA', '🛁', 'Banho e café da manhã das crianças', ''),
      t('TODO_DIA', '🛏️', 'Forrar as camas', 'Todas as camas da casa.'),
      t('TODO_DIA', '🧹', 'Varrer a casa', ''),
      t('TODO_DIA', '🧽', 'Passar pano no chão', ''),
      t('TODO_DIA', '📦', 'Cada coisa no seu lugar', 'Recolher o que ficou fora do lugar (tesoura, brinquedos, papéis) e guardar onde mora.'),
      t('TODO_DIA', '👟', 'Olhar os sapatos', 'Ver os sapatos mais usados (tênis da escola e do esporte). Limpar os sujos, deixar secar e guardar.'),
      t('DIAS:1,4', '👕', 'Lavar roupa (lavagem principal)', 'Recolher, lavar e estender, para ter roupa seca para passar no dia seguinte.'),
      t('DIAS:1', '🛋️', 'Sala caprichada', 'Móveis, estantes, enfeites, mesas, aparadores, portas e rodapés.'),
      t('DIAS:2', '🚿', 'Lavar os banheiros e o lavabo', 'Banheiro do casal, banheiro das crianças e lavabo.'),
      t('DIAS:2', '🛏️', 'Trocar lençóis e toalhas', ''),
      t('DIAS:2,5', '👔', 'Passar roupa e guardar', 'Passar e guardar nas gavetas e guarda-roupas.'),
      t('DIAS:3', '🛏️', 'Quarto do casal caprichado', 'Móveis, cabeceira, criados, espelhos, portas e rodapés.'),
      t('DIAS:3', '🧸', 'Quarto das crianças caprichado', 'Móveis, cabeceiras, criados, espelhos, portas e rodapés.'),
      t('DIAS:4', '🍳', 'Cozinha caprichada', 'Armários por fora, eletrodomésticos e bancadas.'),
      t('DIAS:4', '🥫', 'Organizar a despensa', 'Ver validade, arrumar, limpar prateleiras. O que acabou, avisar no botão "Acabou algo".'),
      t('DIAS:4', '🧩', 'Brinquedoteca', 'Prateleiras e brinquedos.'),
      t('DIAS:5', '✨', 'Casa pronta para o fim de semana', 'Conferir se está tudo arrumado e abastecido.'),
      t('MENSAL:1:3', '🧼', 'Faxina caprichada da brinquedoteca', 'Limpeza do mês: tirar tudo das prateleiras, limpar e arrumar de novo.'),
      t('MENSAL:1:3', '🚽', 'Limpar o banheiro da brinquedoteca', 'Limpeza do mês (é pouco usado).'),
      t('TODO_DIA', '🍼', 'Quarto do Fernandinho', 'Arrumar e limpar o quarto do bebê.', 'p-enfermeira'),
      t('TODO_DIA', '🚿', 'Banheiro do Fernandinho', 'Limpar o banheiro do bebê.', 'p-enfermeira')
    ];
    var cfg = [
      { chave: 'raio_m', valor: '150' }, { chave: 'tolerancia_min', valor: '10' },
      { chave: 'casa_lat', valor: '' }, { chave: 'casa_lng', valor: '' },
      { chave: 'empregador', valor: 'Família Lobo Coutinho' }, { chave: 'endereco', valor: '' },
      { chave: 'inicio', valor: inicio || '' }, { chave: 'pernoite_ate', valor: '10:00' },
      { chave: 'bebe_nome', valor: 'Fernandinho' }, { chave: 'bebe_nascimento', valor: '' },
      { chave: 'intervalo_mamada_h', valor: '3' }, { chave: 'febre_c', valor: '37.8' }
    ];
    return { Equipe: equipe, Tarefas: tarefas.concat(jantaresIniciais()), Config: cfg, RemediosBebe: [] };
  }

  /* ---------------- roteador ---------------- */
  var ACOES = {
    entrar: function (env, d) { return estadoFuncionaria(env, pessoaPorCpf(env, d.cpf)); },
    ponto: baterPonto,
    marcar: marcarTarefa,
    acabou: avisarAcabou,
    problema: avisarProblema,
    bebe_estado: function (env, d) { return bebeEstado(env, autorBebe(env, d)); },
    bebe_registrar: bebeRegistrar,
    bebe_apagar: bebeApagar
  };
  var ACOES_ADMIN = {
    admin_login: function () { return { ok: true }; },
    admin_resumo: adminResumo,
    admin_mes: function (env, d) { return folhaDoMes(env, d.funcionaria, d.mes); },
    admin_salvar: adminSalvar,
    admin_apagar: adminApagar,
    admin_ponto: adminPontoManual,
    admin_foto: function (env, d) { return { ok: true, foto: d.id ? env.fotos.ler(d.id) : '' }; },
    admin_bebe_hist: bebeHistorico
  };

  function tratar(acao, dados, env) {
    dados = dados || {};
    try {
      if (ACOES[acao]) return ACOES[acao](env, dados);
      if (ACOES_ADMIN[acao]) {
        if (!dados.senha || dados.senha !== env.senhaPainel) return { ok: false, erro: 'Senha do painel incorreta.', senhaErrada: true };
        return ACOES_ADMIN[acao](env, dados);
      }
      return { ok: false, erro: 'Ação desconhecida: ' + acao };
    } catch (e) {
      return { ok: false, senhaErrada: !!(e && e.senhaErrada), erro: e.amigavel ? e.message : 'Erro no sistema: ' + (e && e.message ? e.message : e) };
    }
  }

  return {
    jantaresIniciais: jantaresIniciais, TABELAS: TABELAS, tratar: tratar, dadosIniciais: dadosIniciais,
    TIPOS_BEBE: TIPOS_BEBE,
    util: { fmtData: fmtData, fmtHora: fmtHora, fmtCompleto: fmtCompleto, somaDias: somaDias, diaSemana: diaSemana, minHhmm: minHhmm, hhmm: hhmm, novoId: novoId, descreverQuando: descreverQuando, DIAS_NOME: DIAS_NOME }
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Logica;
