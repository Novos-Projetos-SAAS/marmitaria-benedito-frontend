// Valores monetários são calculados em centavos para evitar erros de precisão.
export const paraCentavos = (valor) => {
  const texto = String(valor ?? '').trim().replace(',', '.');
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(texto)) return null;
  const [inteiro, centavos = ''] = texto.split('.');
  return Number(inteiro) * 100 + Number(centavos.padEnd(2, '0'));
};

// Só uma parcela pode completar o restante. Quando as demais mudam,
// o valor da parcela marcada é atualizado automaticamente.
export const recalcularPagamentoRestante = (pagamentos, totalCentavos) => {
  const indiceAutomatico = pagamentos.findIndex((parcela) => parcela.preencherRestante);
  if (indiceAutomatico === -1) return pagamentos;

  let somaOutros = 0;
  let valoresValidos = true;
  pagamentos.forEach((parcela, indice) => {
    if (indice === indiceAutomatico) return;
    const texto = String(parcela.valor ?? '').trim();
    if (!texto) return;
    const centavos = paraCentavos(texto);
    if (centavos === null) {
      valoresValidos = false;
      return;
    }
    somaOutros += centavos;
  });

  const restante = (totalCentavos ?? 0) - somaOutros;
  const valor = valoresValidos && Number.isSafeInteger(totalCentavos) && restante > 0
    ? (restante / 100).toFixed(2).replace('.', ',')
    : '';

  return pagamentos.map((parcela, indice) => (
    indice === indiceAutomatico ? { ...parcela, valor } : parcela
  ));
};
