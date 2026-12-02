(function () {
  var API = 'https://script.google.com/macros/s/AKfycbxKTCLCy-Je5csfIuh8M5VBtXwMUfrCBje4qCCC9G_X2Le7lzxINnM5HPgapoJzpV-7/exec';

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
  function apagar() {
    try {
      localStorage.removeItem('cx_token');
      localStorage.removeItem('cx_nome');
      localStorage.removeItem('cx_end');
    } catch (e) {}
  }

  function api(corpo) {
    return fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(corpo)
    }).then(function (r) {
      return r.text();
    }).then(function (t) {
      try {
        return JSON.parse(t);
      } catch (e) {
        console.error('Resposta inesperada do script:', t.slice(0, 300));
        throw new Error('RESPOSTA_INVALIDA');
      }
    });
  }

  function erroDeRede(el, err) {
    if (err && err.message === 'RESPOSTA_INVALIDA') {
      msg(el, 'O servidor respondeu algo inesperado. Confira se a URL do script está correta e publicada.', 'error');
    } else {
      msg(el, 'Falha de conexão. Tente novamente.', 'error');
    }
  }

  // Abre a janela do Comércio ao tocar em "Acessar Comércio"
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

  // Máscara do CEP: 00000-000
  $('cx-p-cep').addEventListener('input', function () {
    var n = this.value.replace(/\D/g, '').slice(0, 8);
    this.value = n.length > 5 ? n.slice(0, 5) + '-' + n.slice(5) : n;
  });

  function abrir() {
    modal.showModal();
    if (ler('cx_token')) entrarPainel(); else show('login');
  }

  function entrarPainel() {
    $('cx-nome').textContent = ler('cx_nome');
    $('cx-p-coleta').value = ler('cx_end');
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
      if (!r.token) return msg(m, 'Resposta incompleta do servidor. Confira a versão publicada do script.', 'error');
      guardar('cx_token', r.token);
      guardar('cx_nome', r.nome_loja);
      guardar('cx_end', r.endereco || '');
      $('cx-l-pass').value = '';
      entrarPainel();
    }).catch(function (err) { erroDeRede(m, err); });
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
    msg(m, 'Enviando... pode levar alguns segundos.');
    api(d).then(function (r) {
      if (!r.ok) return msg(m, r.erro || 'Não foi possível cadastrar.', 'error');
      if (!r.id) return msg(m, 'O cadastro não foi gravado. Atualize a página (Ctrl+F5) e tente de novo.', 'error');
      $('cx-cad-form').reset();
      msg(m, 'Cadastro recebido! Assim que for aprovado, você já pode entrar.', 'ok');
    }).catch(function (err) { erroDeRede(m, err); });
  });

  /* ---- PEDIDO ---- */
  $('cx-ped-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var m = $('cx-p-msg'), btn = $('cx-p-btn');
    var d = {
      acao: 'pedido',
      token: ler('cx_token'),
      // se a coleta estiver vazia, usa o endereço da loja
      coleta: $('cx-p-coleta').value.trim() || ler('cx_end'),
      dest_nome: $('cx-p-nome').value.trim(),
      dest_telefone: $('cx-p-tel').value.trim(),
      dest_cep: $('cx-p-cep').value.trim(),
      dest_rua: $('cx-p-rua').value.trim(),
      dest_numero: $('cx-p-num').value.trim(),
      dest_bairro: $('cx-p-bairro').value.trim(),
      dest_cidade: $('cx-p-cidade').value.trim(),
      dest_complemento: $('cx-p-compl').value.trim(),
      observacoes: $('cx-p-obs').value.trim()
    };
    if (!d.dest_nome || !d.dest_cep || !d.dest_rua || !d.dest_numero || !d.dest_cidade)
      return msg(m, 'Preencha nome, CEP, rua, número e cidade da entrega.', 'error');
    if (d.dest_cep.replace(/\D/g, '').length !== 8)
      return msg(m, 'CEP inválido. Use 8 números.', 'error');

    btn.disabled = true;
    msg(m, 'Registrando pedido...');
    api(d).then(function (r) {
      if (r.sessao === false) return sessaoExpirou();
      if (!r.ok) return msg(m, r.erro || 'Não foi possível registrar.', 'error');
      if (!r.id) return msg(m, 'O pedido não foi gravado. Tente de novo.', 'error');
      msg(m, 'Pedido #' + r.id + ' registrado! Aguarde a confirmação.', 'ok');
      ['cx-p-nome', 'cx-p-tel', 'cx-p-cep', 'cx-p-rua', 'cx-p-num',
       'cx-p-bairro', 'cx-p-cidade', 'cx-p-compl', 'cx-p-obs'].forEach(function (id) { $(id).value = ''; });
      carregarPedidos();
    }).catch(function (err) { erroDeRede(m, err); })
      .then(function () { btn.disabled = false; });
  });

  /* ---- HISTÓRICO ---- */
  function carregarPedidos() {
    var ul = $('cx-lista');
    ul.textContent = '';
    api({ acao: 'meus_pedidos', token: ler('cx_token') }).then(function (r) {
      if (r.sessao === false) return sessaoExpirou();
      var lista = r.pedidos || [];
      if (!lista.length) {
        var li0 = document.createElement('li');
        li0.textContent = 'Nenhum pedido ainda.';
        ul.appendChild(li0);
        return;
      }
      lista.forEach(function (p) {
        var li = document.createElement('li');
        var a = document.createElement('strong');
        a.textContent = '#' + p.id + ' · ' + p.status;
        var b = document.createElement('span');
        b.textContent = p.destinatario + ' · ' + p.destino;
        li.appendChild(a);
        li.appendChild(document.createElement('br'));
        li.appendChild(b);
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
