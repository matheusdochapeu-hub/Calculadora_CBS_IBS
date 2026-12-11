/**
 * Suíte de Testes Automatizados — Calculadora CBS & IBS
 * Valida todas as fórmulas contra:
 *  - Repositório oficial Receita Federal: calculadora-rtc-regime-regular (NfseService.java, CalculoCbsIbsService.java, ArredondamentoUtils.java)
 *  - Resolução do Senado Federal nº 61/2026 + Art. 347 LC 214/2025
 *  - App Fisio (aba CNPJ Técnico)
 *  - INSS Contribuinte Individual (Cód. 1163 vs Cód. 1007)
 *  - IRPF 2026/2027 (Lei nº 15.270/2025)
 *  - Simples Nacional (LC 123/2006 Anexos III e V + Fator R) e Break-Even PF vs ME
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const TE = require('../js/tax-engine.js');
const PROFS = require('../js/data-professions.js');
const MUNIS = require('../js/data-municipios.js');
const ROOT = path.resolve(__dirname, '..');

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    console.error(`  [FAIL] ${name}`);
    console.error('        ', err.message);
    process.exitCode = 1;
  }
}

console.log('\n=== TESTES DO MOTOR FISCAL — CALCULADORA CBS & IBS ===\n');

test('1. Arredondamento ABNT NBR 5891 (HALF_EVEN) idêntico a ArredondamentoUtils.java', () => {
  assert.strictEqual(TE.roundHalfEven(2.345, 2), 2.34); // 4 é par
  assert.strictEqual(TE.roundHalfEven(2.355, 2), 2.36); // 6 é par
  assert.strictEqual(TE.roundHalfEven(10.005, 2), 10.00); // 0 é par
  assert.strictEqual(TE.roundHalfEven(10.015, 2), 10.02); // 2 é par
  assert.strictEqual(TE.roundHalfEven(4.16, 4), 4.16);
});

test('2. Profissões iniciais possuem códigos oficiais RFB (LC 116, NBS, CST 200, cClassTrib 200029, redução 60%)', () => {
  const fisio = PROFS.getById('fisioterapeuta');
  const to = PROFS.getById('terapeuta_ocupacional');
  const psico = PROFS.getById('psicologo');

  assert.strictEqual(fisio.lc116, '4.08');
  assert.strictEqual(fisio.nbs, '123019200');
  assert.strictEqual(fisio.cClassTrib, '200029');
  assert.strictEqual(fisio.reducaoCbsPct, 60);

  assert.strictEqual(to.lc116, '4.08');
  assert.strictEqual(to.nbs, '123019900');
  assert.strictEqual(to.cClassTrib, '200029');
  assert.strictEqual(to.simplesNacional.sujeitoFatorR, true);

  assert.strictEqual(psico.lc116, '4.16');
  assert.strictEqual(psico.nbs, '123019800');
  assert.strictEqual(psico.cClassTrib, '200029');
  assert.strictEqual(psico.simplesNacional.sujeitoFatorR, true);
});

test('3. Base interna de municípios contém todos os 5.571 municípios brasileiros (IBGE oficial RFB) com busca instantânea', () => {
  assert.ok(MUNIS.MUNICIPIOS.length >= 5570, `Esperado >= 5570, obtido ${MUNIS.MUNICIPIOS.length}`);
  assert.strictEqual(MUNIS.TOTAL_COUNT, MUNIS.MUNICIPIOS.length);
  const rp = MUNIS.getByIbge('3543402');
  assert.ok(rp);
  assert.strictEqual(rp.nome, 'Ribeirão Preto');
  assert.strictEqual(rp.uf, 'SP');
  assert.strictEqual(rp.iss, 2.0);
  const resSearch = MUNIS.search('ribeirao preto');
  assert.strictEqual(resSearch[0].ibge, '3543402');
  const resPartial = MUNIS.search('ribeirao');
  assert.ok(resPartial.some(m => m.ibge === '3543402') && resPartial.some(m => m.ibge === '2611804'));
  // Testa municípios pequenos do interior do Brasil
  const brodowski = MUNIS.search('brodowski');
  assert.ok(brodowski.length > 0 && brodowski[0].nome === 'Brodowski' && brodowski[0].uf === 'SP');
  const bora = MUNIS.search('bora sp');
  assert.ok(bora.some(m => m.nome === 'Borá' && m.uf === 'SP'));
  const serra = MUNIS.search('serra da saudade');
  assert.ok(serra.length > 0 && serra[0].uf === 'MG');
});

test('4. Cálculo Oficial 2027 (Resolução SF 61/2026 + Art. 347 LC 214/2025): CBS 4,16% + IBS 0,04% sobre base pós-ISS', () => {
  // Nota R$ 1.000,00 em Ribeirão Preto (ISS 2%)
  // ISS = R$ 20,00 -> Base pós-ISS (NfseService.java) = R$ 980,00
  // CBS efetiva = 10,40% * 40% = 4,16% -> 980 * 4,16% = R$ 40,77 (40,768 -> 40,77)
  // IBS UF efetiva = 0,05% * 40% = 0,02% -> 980 * 0,02% = R$ 0,20 (0,196 -> 0,20)
  // IBS Mun efetiva = 0,05% * 40% = 0,02% -> 980 * 0,02% = R$ 0,20 (0,196 -> 0,20)
  // IBS Total = R$ 0,40 | Total Impostos Nota = 20,00 + 40,77 + 0,40 = R$ 61,17
  const c = TE.calculateNoteTaxes({
    ano: 2027,
    modoRegraCbs: 'oficial_sf61',
    reducaoCbsPct: 60,
    reducaoIbsPct: 60,
    issAliquotaPct: 2.0,
    valorBruto: 1000.00
  });
  assert.strictEqual(c.issValor, 20.00);
  assert.strictEqual(c.baseCalculo, 980.00);
  assert.strictEqual(c.rates.cbsAliqEfetiva, 4.16);
  assert.strictEqual(c.rates.ibsAliqEfetiva, 0.04);
  assert.strictEqual(c.cbsValor, 40.77);
  assert.strictEqual(c.ibsUfValor, 0.20);
  assert.strictEqual(c.ibsMunValor, 0.20);
  assert.strictEqual(c.ibsValor, 0.40);
  assert.strictEqual(c.totalImpostosNota, 61.17);
  assert.strictEqual(c.liquidoNota, 938.83);
  assert.ok(c.economiaReducaoSetorial > 60);
  assert.ok(c.economiaExclusaoIss > 0.80);
});

test('5. Modo comparativo App Fisio (CBS 10,50% sem redutor -0,1 p.p. -> 4,20% + 0,04% IBS)', () => {
  const c = TE.calculateNoteTaxes({
    ano: 2027,
    modoRegraCbs: 'cheia_105',
    reducaoCbsPct: 60,
    reducaoIbsPct: 60,
    issAliquotaPct: 2.0,
    valorBruto: 1000.00
  });
  assert.strictEqual(c.rates.cbsAliqEfetiva, 4.20);
  assert.strictEqual(c.cbsValor, 41.16); // 980 * 4.2%
  assert.strictEqual(c.ibsValor, 0.40);
});

test('6. Ano-Teste 2026 (tabela oficial ALIQUOTA_REFERENCIA RFB: CBS 0,90% + IBS UF 0,10% + IBS Mun 0,00%)', () => {
  const c = TE.calculateNoteTaxes({
    ano: 2026,
    reducaoCbsPct: 60,
    reducaoIbsPct: 60,
    issAliquotaPct: 2.0,
    valorBruto: 1000.00
  });
  assert.strictEqual(c.rates.cbsAliqEfetiva, 0.36);
  assert.strictEqual(c.rates.ibsUfAliqEfetiva, 0.04);
  assert.strictEqual(c.rates.ibsMunAliqEfetiva, 0.00);
  assert.strictEqual(c.cbsValor, 3.53); // 980 * 0.0036 = 3.528 -> 3.53
  assert.strictEqual(c.ibsValor, 0.39); // 980 * 0.0004 = 0.392 -> 0.39
});

test('7. Vigência plena 2033: ISS extinto (0%), base de cálculo integral', () => {
  const c = TE.calculateNoteTaxes({
    ano: 2033,
    reducaoCbsPct: 60,
    reducaoIbsPct: 60,
    issAliquotaPct: 5.0,
    valorBruto: 1000.00
  });
  assert.strictEqual(c.issValor, 0);
  assert.strictEqual(c.baseCalculo, 1000.00);
  assert.strictEqual(c.rates.cbsAliqEfetiva, 4.20);
  assert.strictEqual(c.rates.ibsAliqEfetiva, 7.08); // 40% de 17,70%
});

test('8. Notas Destacadas: consolida apenas notas marcadas (soma valores publicados nota a nota)', () => {
  const coll = TE.calculateNotesCollection([
    { id: '1', descricao: 'P1', valor: 1000, incluida: true },
    { id: '2', descricao: 'P2', valor: 500, incluida: false },
    { id: '3', descricao: 'P3', valor: 2000, incluida: true }
  ], { ano: 2027, issAliquotaPct: 2.0, reducaoCbsPct: 60, reducaoIbsPct: 60 });

  assert.strictEqual(coll.totals.quantidadeTotal, 3);
  assert.strictEqual(coll.totals.quantidadeSelecionada, 2);
  assert.strictEqual(coll.totals.valorBruto, 3000.00);
  assert.strictEqual(coll.totals.issValor, 60.00);
  assert.strictEqual(coll.totals.baseCalculo, 2940.00);
});

test('9. INSS Contribuinte Individual: Cód. 1163 (11% SM) vs Cód. 1007 (20% até Teto) + vencimento fim de semana', () => {
  const inss11 = TE.calculateInss({ ano: 2027, salarioMinimo: 1744.00, tetoInss: 8930.00, codigo: '1163', baseContribuicao20: 4000.00 });
  assert.strictEqual(inss11.plano1163.valorMensal, 191.84);
  assert.strictEqual(inss11.plano1007.valorMensal, 800.00);
  assert.strictEqual(inss11.selecionado.codigo, '1163');

  // Testa limite do teto no 1007
  const inssTeto = TE.calculateInss({ ano: 2027, salarioMinimo: 1744.00, tetoInss: 8930.00, codigo: '1007', baseContribuicao20: 15000.00 });
  assert.strictEqual(inssTeto.plano1007.base, 8930.00);
  assert.strictEqual(inssTeto.plano1007.valorMensal, 1786.00);

  // Vencimento: Maio/2027 -> 15/05/2027 é sábado -> prorroga para 17/05/2027
  const due = TE.getInssDueDate(2027, 4);
  assert.strictEqual(due.isWeekendShift, true);
  assert.strictEqual(due.effectiveBr, '17/05/2027');
});

test('10. IRPF Lei 15.270/2025: isenção até R$ 5.000, transição até R$ 7.350 e tabela cheia acima', () => {
  const irIsento = TE.calculateIrpfMensal({ rendimentoBruto: 5000.00, inssDedutivel: 191.84 });
  assert.strictEqual(irIsento.impostoDevido, 0);

  const irTrans = TE.calculateIrpfMensal({ rendimentoBruto: 6000.00, inssDedutivel: 191.84 });
  assert.ok(irTrans.redutorLei15270 > 170 && irTrans.redutorLei15270 < 185);
  assert.ok(irTrans.impostoDevido > 0 && irTrans.impostoDevido < irTrans.impostoTabela);

  const irAlto = TE.calculateIrpfMensal({ rendimentoBruto: 12000.00, inssDedutivel: 191.84 });
  assert.strictEqual(irAlto.redutorLei15270, 0);
  assert.ok(irAlto.impostoDevido > 2000);
});

test('11. Comparativo CNPJ Técnico vs ME + Break-Even (faturamento baixo favorece PF; alto favorece ME)', () => {
  const base = {
    ano: 2027,
    issAliquotaPct: 2.0,
    reducaoCbsPct: 60,
    reducaoIbsPct: 60,
    salarioMinimo: 1744.00,
    tetoInss: 8930.00,
    inssCodigo: '1163',
    incluirIrpf: true,
    livroCaixaMensal: 0.00,
    sujeitoFatorR: true,
    modoProLabore: 'fator_r_auto',
    contadorMensal: 350.00,
    certificadoDigitalMensal: 20.00,
    taxasPrefeituraMensal: 25.00,
    conselhoPjMensal: 55.00
  };

  // Faturamento baixo (R$ 3.500/mês): contador + taxas PJ tornam PF mais vantajosa
  const cmpBaixo = TE.compareRegimes(Object.assign({}, base, { faturamentoMensal: 3500.00 }));
  assert.strictEqual(cmpBaixo.vencedor, 'cnpj_tecnico');

  // Faturamento alto (R$ 12.000/mês): IRPF PF de 27,5% torna ME (Anexo III 6%) muito mais vantajosa
  const cmpAlto = TE.compareRegimes(Object.assign({}, base, { faturamentoMensal: 12000.00 }));
  assert.strictEqual(cmpAlto.vencedor, 'me');
  assert.ok(cmpAlto.economiaMensal > 1000);

  const be = TE.findBreakEvenAndCurve(base);
  assert.ok(be.breakEvenMonthly >= 4500 && be.breakEvenMonthly <= 9000, `Break-even inesperado: ${be.breakEvenMonthly}`);
  console.log(`        -> Break-even calculado (Fisioterapia · RP 2% · Contador R$ 350): R$ ${be.breakEvenMonthly}/mês`);
});

test('12. Integridade PWA: todos os IDs DOM, assets do Service Worker e ícones do manifest.json existem', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const app = fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8');
  const defined = new Set([...(html + app).matchAll(/id=['"]([^'"]+)['"]/g)].map(m => m[1]));
  const used = new Set([...app.matchAll(/getElementById\(['"]([^'"]+)['"]\)/g)].map(m => m[1]));
  const missingIds = [...used].filter(id => !defined.has(id));
  assert.deepStrictEqual(missingIds, [], `IDs ausentes: ${missingIds.join(', ')}`);

  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const assets = [...sw.matchAll(/'\.\/([^']+)'/g)].map(m => m[1]);
  const missingAssets = assets.filter(a => !fs.existsSync(path.join(ROOT, a)));
  assert.deepStrictEqual(missingAssets, [], `Assets ausentes no SW: ${missingAssets.join(', ')}`);

  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
  const missingIcons = manifest.icons.map(i => i.src.replace('./', '')).filter(p => !fs.existsSync(path.join(ROOT, p)));
  assert.deepStrictEqual(missingIcons, [], `Ícones ausentes no manifest: ${missingIcons.join(', ')}`);
});

test('13. Catálogo expandido (15 profissões): Saúde -60% (8), Intelectuais -30% (5) e Padrão 0% (2)', () => {
  assert.strictEqual(PROFS.PROFESSIONS.length, 15);
  assert.strictEqual(PROFS.filterByCategory('saude_60').length, 8);
  assert.strictEqual(PROFS.filterByCategory('intelectual_30').length, 5);
  assert.strictEqual(PROFS.filterByCategory('padrao_0').length, 2);

  // Profissão Intelectual (Art. 127 - 30%): Advogado (LC 116 17.14, NBS 113012000, cClassTrib 200052)
  const adv = PROFS.getById('advogado');
  assert.strictEqual(adv.cClassTrib, '200052');
  assert.strictEqual(adv.reducaoCbsPct, 30);
  const cAdv = TE.calculateNoteTaxes({
    ano: 2027,
    reducaoCbsPct: adv.reducaoCbsPct,
    reducaoIbsPct: adv.reducaoIbsPct,
    issAliquotaPct: 2.0,
    valorBruto: 1000.00
  });
  // CBS 10,40% * 70% = 7,28% | IBS 0,10% * 70% = 0,07% -> Total IVA = 7,35%
  assert.strictEqual(cAdv.rates.cbsAliqEfetiva, 7.28);
  assert.strictEqual(cAdv.rates.ibsAliqEfetiva, 0.07);
  assert.strictEqual(cAdv.rates.ivaAliqEfetivaTotal, 7.35);

  // Desenvolvedor TI (0% - cClassTrib 000001): CBS 10,40% + IBS 0,10% = 10,50%
  const dev = PROFS.getById('desenvolvedor_ti');
  assert.strictEqual(dev.cClassTrib, '000001');
  const cDev = TE.calculateNoteTaxes({
    ano: 2027,
    reducaoCbsPct: dev.reducaoCbsPct,
    reducaoIbsPct: dev.reducaoIbsPct,
    issAliquotaPct: 2.0,
    valorBruto: 1000.00
  });
  assert.strictEqual(cDev.rates.cbsAliqEfetiva, 10.40);
  assert.strictEqual(cDev.rates.ibsAliqEfetiva, 0.10);
  assert.strictEqual(cDev.rates.ivaAliqEfetivaTotal, 10.50);
});

test('14. Advocacia no Simples Nacional usa Anexo IV (4,5%) + CPP Patronal 20% fora do DAS sobre o Pró-labore', () => {
  const adv = PROFS.getById('advogado');
  const meAdv = TE.calculateMeSimples({
    ano: 2027,
    faturamentoMensal: 10000.00,
    salarioMinimo: 1744.00,
    tetoInss: 8930.00,
    sujeitoFatorR: adv.simplesNacional.sujeitoFatorR,
    anexoFixo: adv.simplesNacional.anexoFixo,
    modoProLabore: 'fator_r_auto',
    contadorMensal: 350.00,
    certificadoDigitalMensal: 20.00,
    taxasPrefeituraMensal: 25.00,
    conselhoPjMensal: 95.00
  });
  assert.strictEqual(meAdv.anexo, 'IV');
  assert.strictEqual(meAdv.simplesInfo.aliqEfetivaPct, 4.5);
  assert.strictEqual(meAdv.dasMensal, 450.00);
  assert.strictEqual(meAdv.proLabore, 1744.00);
  assert.strictEqual(meAdv.inssProLabore, 191.84);
  assert.strictEqual(meAdv.cppPatronalAnexoIV, 348.80); // 20% de 1744
});

test('15. ME: Fator R sobre saldo disponível, pró-labore manual (R$ 5.500), mesma base INSS PF e todo saldo', () => {
  // Caso validado: Faturamento R$ 7.000, Pró-labore R$ 5.500 -> Fator R 78,57% -> Anexo III (6%)
  // DAS R$ 420,00 | INSS 11% R$ 605,00 | IRRF Lei 15.270/2025 R$ 190,47
  const meManual = TE.calculateMeSimples({
    ano: 2027,
    faturamentoMensal: 7000.00,
    salarioMinimo: 1744.00,
    tetoInss: 8930.00,
    sujeitoFatorR: true,
    modoProLabore: 'custom',
    proLaboreCustom: 5500.00,
    contadorMensal: 250.00,
    certificadoDigitalMensal: 20.00,
    taxasPrefeituraMensal: 25.00,
    conselhoPjMensal: 55.00
  });
  assert.strictEqual(meManual.anexo, 'III');
  assert.strictEqual(meManual.fatorRPct, 78.57);
  assert.strictEqual(meManual.dasMensal, 420.00);
  assert.strictEqual(meManual.saldoAntesRetirada, 6230.00); // 7000 - 420 - 350
  assert.strictEqual(meManual.proLabore, 5500.00);
  assert.strictEqual(meManual.inssProLabore, 605.00);
  assert.strictEqual(meManual.irrfProLabore, 190.47);
  assert.strictEqual(meManual.lucroDistribuivel, 730.00); // 6230 - 5500
  assert.strictEqual(TE.round2(meManual.proLaboreLiquido + meManual.lucroDistribuivel), meManual.liquidoMeMensal);

  // Sem passar modoProLabore, o padrão deve ser 'todo_saldo' ("Mais INSS": 100% do saldo pós-DAS como pró-labore)
  const mePadrao = TE.calculateMeSimples({
    ano: 2027,
    faturamentoMensal: 7000.00,
    salarioMinimo: 1744.00,
    tetoInss: 8930.00,
    sujeitoFatorR: true,
    contadorMensal: 250.00,
    certificadoDigitalMensal: 20.00,
    taxasPrefeituraMensal: 25.00,
    conselhoPjMensal: 55.00
  });
  assert.strictEqual(mePadrao.modoProLabore, 'todo_saldo');
  assert.strictEqual(mePadrao.proLabore, 6230.00);
  assert.strictEqual(mePadrao.lucroDistribuivel, 0);

  // Modo "todo_saldo" explícito: 100% do saldo pós-DAS e custos fixos vira pró-labore (lucro distribuível = 0)
  const meTodo = TE.calculateMeSimples({
    ano: 2027,
    faturamentoMensal: 7000.00,
    salarioMinimo: 1744.00,
    tetoInss: 8930.00,
    sujeitoFatorR: true,
    modoProLabore: 'todo_saldo',
    contadorMensal: 250.00,
    certificadoDigitalMensal: 20.00,
    taxasPrefeituraMensal: 25.00,
    conselhoPjMensal: 55.00
  });
  assert.strictEqual(meTodo.proLabore, 6230.00);
  assert.strictEqual(meTodo.lucroDistribuivel, 0);
  assert.strictEqual(meTodo.inssProLabore, 685.30); // 11% de 6230
  assert.ok(meTodo.irrfProLabore > 400);

  // Modo "mesma_base_inss": usa exatamente a base escolhida no INSS PF (ex.: R$ 3.600)
  const meIgualInss = TE.calculateMeSimples({
    ano: 2027,
    faturamentoMensal: 7000.00,
    salarioMinimo: 1744.00,
    tetoInss: 8930.00,
    inssBasePf: 3600.00,
    sujeitoFatorR: true,
    modoProLabore: 'mesma_base_inss',
    contadorMensal: 250.00,
    certificadoDigitalMensal: 20.00,
    taxasPrefeituraMensal: 25.00,
    conselhoPjMensal: 55.00
  });
  assert.strictEqual(meIgualInss.proLabore, 3600.00);
  assert.strictEqual(meIgualInss.inssProLabore, 396.00); // 11% de 3600
  assert.strictEqual(meIgualInss.irrfProLabore, 0); // isento até R$ 5.000
  assert.strictEqual(meIgualInss.anexo, 'III'); // 3600/7000 = 51,43% >= 28%

  // "mesma_base_inss" com base PF de 1 SM (Cód. 1163) respeita o piso do Fator R (28% de 7000 = 1960)
  const meIgualPiso = TE.calculateMeSimples({
    ano: 2027,
    faturamentoMensal: 7000.00,
    salarioMinimo: 1744.00,
    tetoInss: 8930.00,
    inssBasePf: 1744.00,
    sujeitoFatorR: true,
    modoProLabore: 'mesma_base_inss',
    contadorMensal: 250.00,
    certificadoDigitalMensal: 20.00,
    taxasPrefeituraMensal: 25.00,
    conselhoPjMensal: 55.00
  });
  assert.strictEqual(meIgualPiso.proLabore, 1960.00);
  assert.strictEqual(meIgualPiso.anexo, 'III');
});

test('16. Sincronização Faturamento Total <-> Lista de Notas preserva proporção e fecha centavos', () => {
  const baseNotes = [
    { id: 'n1', descricao: 'P1', valor: 1200.00, desconto: 0, incluida: true },
    { id: 'n2', descricao: 'P2', valor: 1800.00, desconto: 0, incluida: true },
    { id: 'n3', descricao: 'P3', valor: 3000.00, desconto: 0, incluida: true }
  ];
  assert.strictEqual(TE.sumIncludedNotes(baseNotes), 6000.00);

  // Dobrou o faturamento para R$ 12.000 -> notas dobram na proporção exata (20%, 30%, 50%)
  const dobrado = TE.redistributeNotesToTotal(baseNotes, 12000.00);
  assert.strictEqual(dobrado[0].valor, 2400.00);
  assert.strictEqual(dobrado[1].valor, 3600.00);
  assert.strictEqual(dobrado[2].valor, 6000.00);
  assert.strictEqual(TE.sumIncludedNotes(dobrado), 12000.00);

  // Valor não divisível com sobra de centavos -> soma fecha exata na maior nota
  const iguais = [
    { id: 'a', valor: 2000.00, incluida: true },
    { id: 'b', valor: 2000.00, incluida: true },
    { id: 'c', valor: 2000.00, incluida: true }
  ];
  const div = TE.redistributeNotesToTotal(iguais, 10000.00);
  assert.strictEqual(TE.sumIncludedNotes(div), 10000.00);

  // Nota marcada como fora do cálculo não altera valor, e nova nota somada atualiza total
  const comFora = [
    { id: 'n1', valor: 1200.00, incluida: false },
    { id: 'n2', valor: 1800.00, incluida: true },
    { id: 'n3', valor: 3000.00, incluida: true }
  ];
  const ajustado = TE.redistributeNotesToTotal(comFora, 9600.00);
  assert.strictEqual(ajustado[0].valor, 1200.00);
  assert.strictEqual(ajustado[0].incluida, false);
  assert.strictEqual(ajustado[1].valor, 3600.00);
  assert.strictEqual(ajustado[2].valor, 6000.00);
  assert.strictEqual(TE.sumIncludedNotes(ajustado), 9600.00);
});

console.log(`\nResumo: ${passed} teste(s) aprovado(s).\n`);
