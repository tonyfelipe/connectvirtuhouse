(function () {
  var API = 'https://script.google.com/macros/s/AKfycbwjxXCbQfai3k6koI_9MEHKAc3CrQcFVhGqrqnkT50ii9Zwx8DyhCgQKOcsHfuThdo/exec';
  var WHATS = '5511943658504'; // SEU número: 55 + DDD + número

  var $ = function (id) { return document.getElementById(id); }; 
  var modal = $('cx-modal');
  var views = { login: $('cx-login'), cad: $('cx-cad'), painel: $('cx-painel') };

  function show(nome) {
    Object.keys(views).forEach(function (k) { views[k].hidden = (k !== nome); });
  }
  function msg(el, texto, tipo) {
    el.textContent = texto;
    el.className = 'cad-feedback' + (tipo ? ' is-' + tipo : '');
  }
  function guardar(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function ler(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function apagar() { try { localStorage.removeItem('cx_token'); localStorage.removeItem('cx_nome'); localStorage.removeItem('cx_end'); } catch (e) {} }

  function api(corpo) {
    return fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(corpo)
    }).then(function (r) { return r.json(); });
  }

  // Abre o modal ao tocar em "Acessar Comércio" (antes do script.js antigo)
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-role="comercio"]');
    if (!b) return;
    e.stopPropagation();
    e.preventDefault();
    abrir();
  }, true);

  $('cx-close').addEventListener('click', function () { modal.close(); });
  $('cx-go-cad').addEventListener('click', function () { show('cad'); });
  $('cx-go-login').addEventListener('click', function () { show('login'); });

  function abrir() {
    modal.showModal();
    if (ler('cx_token')) entrarPainel(); else show('login');
  }

  function entrarPainel() {
    $('cx-nome').textContent = ler('cx_nome');
    $('cx-p-coleta').value = ler('cx_end');
    $('cx-whats').hidden = true;
    $('cx-whats-help').hidden = true;
    msg($('cx-p-msg'), '');
    show('painel');
    carregarPedidos();
  }

  function sessaoExpirou() {
    apagar();
    msg($('cx-l-msg'), 'Sessão expirada. Entre novamente.', 'error');
    show('login');
  }

  /* ---- LOGIN ---- */
  $('cx-login-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var m = $('cx-l-msg');
    var id = $('cx-l-id').value.trim(), senha = $('cx-l-pass').value;
    if (!id || !senha) return msg(m, 'Preencha telefone/e-mail e senha.', 'error');
    msg(m, 'Entrando... pode levar alguns segundos.');
    api({ acao: 'login', identificador: id, senha: senha }).then(function (r) {
      if (!r.ok) return msg(m, r.erro || 'Não foi possível entrar.', 'error');
      guardar('cx_token', r.token); guardar('cx_nome', r.nome_loja); guardar('cx_end', r.endereco || '');
      $('cx-l-pass').value = '';
      entrarPainel();
    }).catch(function () { msg(m, 'Falha de conexão. Tente novamente.', 'error'); });
  });

  /* ---- CADASTRO ---- */
  $('cx-cad-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var m = $('cx-c-msg');
    var d = {
      acao: 'cadastro',
      nome_loja: $('cx-c-loja').value.trim(),
      responsavel: $('cx-c-resp').value.trim(),
      telefone: $('cx-c-tel').value.trim(),
      email: $('cx-c-email').value.trim(),
      endereco: $('cx-c-end').value.trim(),
      senha: $('cx-c-pass').value,
      website: $('cx-c-hp').value,
      aceite_lgpd: $('cx-c-lgpd').checked
    };
    if (!d.nome_loja || !d.responsavel || !d.telefone || !d.email || !d.endereco || !d.senha)
      return msg(m, 'Preencha todos os campos.', 'error');
    if (d.senha.length < 8) return msg(m, 'A senha precisa ter no mínimo 8 caracteres.', 'error');
    if (!d.aceite_lgpd) return msg(m, 'Marque a caixa de aceite para continuar.', 'error');
    msg(m, 'Enviando...');
    api(d).then(function (r) {
      if (!r.ok) return msg(m, r.erro || 'Não foi possível cadastrar.', 'error');
      $('cx-cad-form').reset();
      msg(m, 'Cadastro recebido! Assim que for aprovado, você já pode entrar.', 'ok');
    }).catch(function () { msg(m, 'Falha de conexão. Tente novamente.', 'error'); });
  });

  /* ---- PEDIDO ---- */
  $('cx-ped-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var m = $('cx-p-msg'), btn = $('cx-p-btn');
    var coleta = $('cx-p-coleta').value.trim(), entrega = $('cx-p-entrega').value.trim();
    if (!coleta || !entrega) return msg(m, 'Informe coleta e entrega.', 'error');
    btn.disabled = true;
    msg(m, 'Registrando pedido...');
    api({ acao: 'pedido', token: ler('cx_token'), coleta: coleta, entrega: entrega,
          observacoes: $('cx-p-obs').value.trim() }).then(function (r) {
      if (r.sessao === false) return sessaoExpirou();
      if (!r.ok) return msg(m, r.erro || 'Não foi possível registrar.', 'error');
      msg(m, 'Pedido #' + r.id + ' registrado!', 'ok');
      var texto = 'Olá! Pedido #' + r.id + '\nLoja: ' + r.nome_loja +
        '\nColeta: ' + r.coleta + '\nEntrega: ' + r.entrega +
        (r.observacoes ? '\nObs: ' + r.observacoes : '') +
        '\nValor: R$ 17,90';
      $('cx-whats').href = 'https://wa.me/' + WHATS + '?text=' + encodeURIComponent(texto);
      $('cx-whats').hidden = false;
      $('cx-whats-help').hidden = false;
      $('cx-p-entrega').value = ''; $('cx-p-obs').value = '';
      carregarPedidos();
    }).catch(function () { msg(m, 'Falha de conexão. Tente novamente.', 'error'); })
      .then(function () { btn.disabled = false; });
  });

  /* ---- HISTÓRICO ---- */
  function carregarPedidos() {
    var ul = $('cx-lista');
    ul.textContent = '';
    api({ acao: 'meus_pedidos', token: ler('cx_token') }).then(function (r) {
      if (r.sessao === false) return sessaoExpirou();
      var lista = r.pedidos || [];
      if (!lista.length) { var li0 = document.createElement('li'); li0.textContent = 'Nenhum pedido ainda.'; ul.appendChild(li0); return; }
      lista.forEach(function (p) {
        var li = document.createElement('li');
        var a = document.createElement('strong'); a.textContent = '#' + p.id + ' · ' + p.status;
        var b = document.createElement('span'); b.textContent = p.coleta + ' → ' + p.entrega;
        li.appendChild(a); li.appendChild(document.createElement('br')); li.appendChild(b);
        ul.appendChild(li);
      });
    }).catch(function () {});
  }

  /* ---- SAIR ---- */
  $('cx-sair').addEventListener('click', function () {
    var t = ler('cx_token');
    apagar();
    if (t) api({ acao: 'sair', token: t }).catch(function () {});
    show('login');
  });
})();
