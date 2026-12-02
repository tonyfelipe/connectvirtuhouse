(function () {
  var API = 'https://script.google.com/macros/s/AKfycbwjxXCbQfai3k6koI_9MEHKAc3CrQcFVhGqrqnkT50ii9Zwx8DyhCgQKOcsHfuThdo/exec';
  var $ = function (id) { return document.getElementById(id); };
  var id = (new URLSearchParams(location.search).get('pedido') || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  var tentativas = 0;

  if (!id) {
    $('pg-titulo').textContent = 'Pedido não informado';
    $('pg-msg').textContent = 'Abra esta página pelo link de pagamento do seu pedido.';
    return;
  }
  $('pg-ped').textContent = 'Pedido #' + id;

  function checa() {
    $('pg-verificar').hidden = true;
    fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ acao: 'status_pedido', id: id })
    }).then(function (r) { return r.json(); }).then(function (r) {
      if (r && r.status === 'PAGO') {
        $('pg-titulo').textContent = '✅ Pagamento confirmado!';
        $('pg-msg').textContent = 'Obrigado! Seu pedido já foi liberado para um entregador parceiro.';
        return;
      }
      tentativas++;
      if (tentativas < 10) {
        $('pg-titulo').textContent = 'Aguardando a confirmação...';
        $('pg-msg').textContent = 'O Pix pode levar alguns instantes. Esta página confere sozinha.';
        setTimeout(checa, 5000);
      } else {
        $('pg-titulo').textContent = 'Ainda não confirmado';
        $('pg-msg').textContent = 'Se você já pagou, aguarde alguns minutos e toque em "Verificar novamente". A confirmação também é feita automaticamente.';
        $('pg-verificar').hidden = false;
      }
    }).catch(function () {
      $('pg-titulo').textContent = 'Não foi possível conferir agora';
      $('pg-msg').textContent = 'Toque em "Verificar novamente" em alguns instantes.';
      $('pg-verificar').hidden = false;
    });
  }
  $('pg-verificar').addEventListener('click', function () { tentativas = 0; checa(); });
  checa();
})();
