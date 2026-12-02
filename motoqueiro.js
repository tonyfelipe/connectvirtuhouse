(function () {
  var API = 'https://script.google.com/macros/s/AKfycbwjxXCbQfai3k6koI_9MEHKAc3CrQcFVhGqrqnkT50ii9Zwx8DyhCgQKOcsHfuThdo/exec';

  var $ = function (id) { return document.getElementById(id); };
  var modal = $('mq-modal');
  var views = { login: $('mq-login'), cad: $('mq-cad'), painel: $('mq-painel') };

  function show(nome) {
    Object.keys(views).forEach(function (k) { views[k].hidden = (k !== nome); });
  }
  function msg(el, texto, tipo) {
    el.textContent = texto;
    el.className = 'cad-feedback' + (tipo ? ' is-' + tipo : '');
  }
  function guardar(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function ler(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function apagar() { try { localStorage.removeItem('mq_token'); localStorage.removeItem('mq_nome'); } catch (e) {} }

  function api(corpo) {
    return fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(corpo)
    }).then(function (r) { return r.text(); }).then(function (t) {
      try { return JSON.parse(t); }
      catch (e) { console.error('Resposta inesperada:', t.slice(0, 300)); throw new Error('RESPOSTA_INVALIDA'); }
    });
  }
  function erroDeRede(el, err) {
    if (err && err.message === 'RESPOSTA_INVALIDA')
      msg(el, 'O servidor respondeu algo inesperado. Confira se a URL do script está correta e publicada.', 'error');
    else msg(el, 'Falha de conexão. Tente novamente.', 'error');
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-role="motoqueiro"]');
    if (!b) return;
    e.stopPropagation();
    e.preventDefault();
    modal.showModal();
    if (ler('mq_token')) entrarPainel(); else show('login');
  }, true);

  $('mq-close').addEventListener('click', function () { modal.close(); });
  $('mq-go-cad').addEventListener('click', function () { show('cad'); });
  $('mq-go-login').addEventListener('click', function () { show('login'); });

  function entrarPainel() {
    $('mq-nome').textContent = ler('mq_nome');
    msg($('mq-msg'), '');
    show('painel');
    carregar();
  }
  function sessaoExpirou() {
    apagar();
    msg($('mq-l-msg'), 'Sessão expirada. Entre novamente.', 'error');
    show('login');
  }

  /* ---- LOGIN ---- */
  $('mq-login-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var m = $('mq-l-msg');
    var id = $('mq-l-id').value.trim(), senha = $('mq-l-pass').value;
    if (!id || !senha) return msg(m, 'Preencha telefone/e-mail e senha.', 'error');
    msg(m, 'Entrando... pode levar alguns segundos.');
    api({ acao: 'login_moto', identificador: id, senha: senha }).then(function (r) {
      if (!r.ok) return msg(m, r.erro || 'Não foi possível entrar.', 'error');
      if (!r.token) return msg(m, 'Resposta incompleta do servidor. Confira a versão publicada do script.', 'error');
      guardar('mq_token', r.token); guardar('mq_nome', r.nome || '');
      $('mq-l-pass').value = '';
      entrarPainel();
    }).catch(function (err) { erroDeRede(m, err); });
  });

  /* ---- CADASTRO ---- */
  $('mq-cad-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var m = $('mq-c-msg');
    var d = {
      acao: 'cadastro_moto',
      nome: $('mq-c-nome').value.trim(),
      cpf: $('mq-c-cpf').value.trim(),
      telefone: $('mq-c-tel').value.trim(),
      email: $('mq-c-email').value.trim(),
      cnh: $('mq-c-cnh').value.trim(),
      placa: $('mq-c-placa').value.trim(),
      modelo: $('mq-c-modelo').value.trim(),
      cidade: $('mq-c-cidade').value.trim(),
      pix: $('mq-c-pix').value.trim(),
      senha: $('mq-c-pass').value,
      website: $('mq-c-hp').value,
      aceite_lgpd: $('mq-c-lgpd').checked
    };
    for (var k in d) {
      if (k !== 'website' && k !== 'aceite_lgpd' && k !== 'acao' && !d[k])
        return msg(m, 'Preencha todos os campos.', 'error');
    }
    if (d.senha.length < 8) return msg(m, 'A senha precisa ter no mínimo 8 caracteres.', 'error');
    if (!d.aceite_lgpd) return msg(m, 'Marque a caixa de aceite para continuar.', 'error');
    msg(m, 'Enviando... pode levar alguns segundos.');
    api(d).then(function (r) {
      if (!r.ok) return msg(m, r.erro || 'Não foi possível cadastrar.', 'error');
      if (!r.id) return msg(m, 'O cadastro não foi gravado. Atualize a página (Ctrl+F5) e tente de novo.', 'error');
      $('mq-cad-form').reset();
      msg(m, 'Cadastro recebido! Assim que for aprovado, você já pode entrar.', 'ok');
    }).catch(function (err) { erroDeRede(m, err); });
  });

  /* ---- CORRIDAS ---- */
  function linha(ul, tag, texto) {
    var s = document.createElement(tag);
    s.textContent = texto;
    ul.appendChild(s);
    ul.appendChild(document.createElement('br'));
  }
  function botao(texto, ok, fn) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'mini-btn' + (ok ? ' ok' : '');
    b.textContent = texto; b.addEventListener('click', fn);
    return b;
  }
  function acao(nome, id) {
    api({ acao: nome, token: ler('mq_token'), id: id }).then(function (r) {
      if (r.sessao === false) return sessaoExpirou();
      msg($('mq-msg'), r.ok ? 'Pronto!' : (r.erro || 'Não foi possível concluir.'), r.ok ? 'ok' : 'error');
      carregar();
    }).catch(function (err) { erroDeRede($('mq-msg'), err); });
  }
  function carregar() {
    var disp = $('mq-disp'), minhas = $('mq-minhas');
    api({ acao: 'corridas', token: ler('mq_token') }).then(function (r) {
      if (r.sessao === false) return sessaoExpirou();
      disp.textContent = ''; minhas.textContent = '';

      if (!(r.minhas || []).length) { var a = document.createElement('li'); a.textContent = 'Nenhuma corrida em andamento.'; minhas.appendChild(a); }
      (r.minhas || []).forEach(function (c) {
        var li = document.createElement('li');
        linha(li, 'strong', '#' + c.id + ' · ' + c.loja + (c.loja_tel ? ' · ' + c.loja_tel : ''));
        linha(li, 'span', 'Coleta: ' + c.coleta);
        linha(li, 'span', 'Entregar para: ' + c.dest_nome + (c.dest_tel ? ' · ' + c.dest_tel : ''));
        linha(li, 'span', c.endereco);
        if (c.ref) linha(li, 'span', 'Ref.: ' + c.ref);
        if (c.desc) linha(li, 'span', 'Conteúdo: ' + c.desc);
        if (c.obs) linha(li, 'span', 'Obs.: ' + c.obs);
        li.appendChild(botao('Marcar entregue', true, function () { acao('entregue', c.id); }));
        minhas.appendChild(li);
      });

      if (!(r.disponiveis || []).length) { var b = document.createElement('li'); b.textContent = 'Nenhuma corrida disponível agora.'; disp.appendChild(b); }
      (r.disponiveis || []).forEach(function (c) {
        var li = document.createElement('li');
        linha(li, 'strong', '#' + c.id + ' · ' + c.loja);
        linha(li, 'span', 'Coleta: ' + c.coleta);
        linha(li, 'span', 'Destino: ' + c.destino);
        if (c.desc) linha(li, 'span', 'Conteúdo: ' + c.desc);
        li.appendChild(botao('Aceitar corrida', true, function () { acao('aceitar', c.id); }));
        disp.appendChild(li);
      });
    }).catch(function (err) { erroDeRede($('mq-msg'), err); });
  }
  $('mq-atualizar').addEventListener('click', carregar);

  /* ---- SAIR ---- */
  $('mq-sair').addEventListener('click', function () {
    var t = ler('mq_token');
    apagar();
    if (t) api({ acao: 'sair', token: t }).catch(function () {});
    show('login');
  });
})();
