/**
 * Exportação em PDF Executivo da Calculadora CBS & IBS (via jsPDF + fallback window.print).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.CalcPdfExport = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function fmtMoney(v) {
    return (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  function fmtPct(v, dec) {
    return (Number(v) || 0).toLocaleString('pt-BR', {
      minimumFractionDigits: dec === undefined ? 2 : dec,
      maximumFractionDigits: dec === undefined ? 2 : dec
    }) + '%';
  }

  function exportReportPdf(ctx) {
    var jsPDFCtor = (typeof window !== 'undefined' && window.jspdf && window.jspdf.jsPDF)
      ? window.jspdf.jsPDF
      : null;

    if (!jsPDFCtor) {
      if (typeof window !== 'undefined' && typeof window.print === 'function') {
        window.print();
        return { mode: 'print' };
      }
      return { mode: 'unavailable' };
    }

    var doc = new jsPDFCtor({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    var pageW = 210;
    var margin = 14;
    var contentW = pageW - margin * 2;
    var y = 14;

    function ensureSpace(need) {
      if (y + need > 282) {
        doc.addPage();
        y = 16;
      }
    }

    function drawSectionTitle(title) {
      ensureSpace(14);
      doc.setFillColor(247, 226, 212);
      doc.roundedRect(margin, y, contentW, 8, 2, 2, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(143, 63, 32);
      doc.text(title, margin + 3, y + 5.6);
      y += 11;
    }

    function drawRow(label, value, opts) {
      var o = opts || {};
      ensureSpace(7);
      if (o.bg) {
        doc.setFillColor(o.bg[0], o.bg[1], o.bg[2]);
        doc.rect(margin, y - 4, contentW, 6.5, 'F');
      }
      doc.setFont('helvetica', o.bold ? 'bold' : 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(o.color ? o.color[0] : 58, o.color ? o.color[1] : 42, o.color ? o.color[2] : 32);
      doc.text(String(label), margin + 2, y);
      doc.text(String(value), pageW - margin - 2, y, { align: 'right' });
      doc.setDrawColor(234, 217, 201);
      doc.line(margin, y + 2, pageW - margin, y + 2);
      y += 6.5;
    }

    // Cabeçalho Institucional (Paleta Terracota)
    doc.setFillColor(181, 84, 46);
    doc.roundedRect(margin, y, contentW, 24, 3, 3, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.text('Calculadora CBS & IBS · Relatório Tributário', margin + 5, y + 9);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    var nowStr = new Date().toLocaleString('pt-BR');
    doc.text('Profissional Liberal · Reforma Tributária (LC 214/2025 & Resolução SF 61/2026)', margin + 5, y + 15);
    doc.text('Gerado em: ' + nowStr + (ctx.simName ? '  |  Simulação: ' + ctx.simName : ''), margin + 5, y + 20.5);
    y += 29;

    // 1. Parâmetros da Operação e Enquadramento Oficial Receita Federal
    var prof = ctx.profession;
    var mun = ctx.municipioLabel;
    var rates = ctx.noteTotals.rates;

    drawSectionTitle('1. Enquadramento Oficial (Base Receita Federal RTC · LC 214/2025)');
    drawRow('Profissão selecionada', prof.nome + ' (' + prof.conselho + ')', { bold: true });
    drawRow('Códigos NFS-e Nacional', 'LC 116: ' + prof.lc116 + '  |  NBS: ' + prof.nbs + '  |  CST: ' + prof.cst + '  |  cClassTrib: ' + prof.cClassTrib);
    drawRow('Enquadramento LC 214/2025', prof.categoriaLabel + ' · Redução de ' + prof.reducaoCbsPct + '% CBS / ' + prof.reducaoIbsPct + '% IBS');
    drawRow('Município / ISS aplicado', mun + ' · ISS ' + (ctx.issModo === 'fixo' ? ('Fixo ' + fmtMoney(ctx.issFixoMensal) + '/mês') : fmtPct(rates.issEfetivoPct)));
    drawRow('Ano de apuração / Regra CBS', String(rates.ano) + ' · CBS ' + fmtPct(rates.cbsNominal) + ' -> Efetiva ' + fmtPct(rates.cbsAliqEfetiva) + ' | IBS ' + fmtPct(rates.ibsNominalTotal) + ' -> Efetivo ' + fmtPct(rates.ibsAliqEfetiva));
    y += 2;

    // 2. Apuração ISS, CBS e IBS (Já descontando ISS da Base de Cálculo)
    var nt = ctx.noteTotals;
    drawSectionTitle('2. Cálculo de ISS, CBS e IBS (Com Exclusão do ISS da Base · NfseService)');
    drawRow('Faturamento / Valor bruto dos serviços', fmtMoney(nt.valorBruto), { bold: true });
    if (nt.descontoIncondicional > 0) {
      drawRow('(-) Descontos incondicionais / Glosas', '- ' + fmtMoney(nt.descontoIncondicional));
    }
    drawRow('(-) ISS Municipal (' + (ctx.issModo === 'fixo' ? 'Regime Fixo' : fmtPct(rates.issEfetivoPct)) + ')', '- ' + fmtMoney(nt.issValor), { color: [185, 28, 28] });
    drawRow('(=) Base de Cálculo CBS/IBS (vBC pós-ISS)', fmtMoney(nt.baseCalculo), { bold: true, bg: [251, 243, 236] });
    drawRow('(-) CBS (' + fmtPct(rates.cbsAliqEfetiva) + ' sobre vBC)', '- ' + fmtMoney(nt.cbsValor), { color: [168, 64, 47] });
    drawRow('(-) IBS Total (' + fmtPct(rates.ibsAliqEfetiva) + ' = UF ' + fmtPct(rates.ibsUfAliqEfetiva) + ' + Mun ' + fmtPct(rates.ibsMunAliqEfetiva) + ')', '- ' + fmtMoney(nt.ibsValor), { color: [168, 64, 47] });
    drawRow('Subtotal Tributos sobre Notas (ISS + CBS + IBS)', fmtMoney(nt.totalImpostosNota) + ' (' + fmtPct(nt.cargaEfetivaNotaPct) + ')', { bold: true, bg: [247, 226, 212] });
    drawRow('Economia gerada pela redução setorial (' + prof.reducaoCbsPct + '%)', fmtMoney(nt.economiaReducaoSetorial), { color: [63, 87, 48] });
    drawRow('Economia gerada pela exclusão do ISS da base CBS/IBS', fmtMoney(nt.economiaExclusaoIss), { color: [63, 87, 48] });
    y += 2;

    // 2B. Detalhamento nota a nota (quando modo notas destacadas)
    if (ctx.inputMode === 'notas' && ctx.notesRows && ctx.notesRows.length > 0) {
      drawSectionTitle('2.1. Notas Destacadas (' + ctx.notesRows.length + ' lançamento(s))');
      ctx.notesRows.forEach(function (r, idx) {
        var tag = r.incluida ? '' : ' [FORA]';
        var lineLbl = (idx + 1) + '. ' + r.descricao + tag + ' · Bruto ' + fmtMoney(r.calc.valorBruto);
        var lineVal = 'ISS ' + fmtMoney(r.calc.issValor) + ' | CBS ' + fmtMoney(r.calc.cbsValor) + ' | IBS ' + fmtMoney(r.calc.ibsValor) + ' | Líq. ' + fmtMoney(r.calc.liquidoNota);
        drawRow(lineLbl, lineVal);
      });
      y += 2;
    }

    // 3. INSS Contribuinte Individual
    var inss = ctx.inssCalc;
    drawSectionTitle('3. INSS Contribuinte Individual (Cód. 1163 vs Cód. 1007)');
    drawRow('Regime escolhido', 'Código ' + inss.selecionado.codigo + ' · ' + inss.selecionado.nome + ' (' + inss.selecionado.aliquotaPct + '%)', { bold: true });
    drawRow('Base de contribuição', fmtMoney(inss.selecionado.base) + ' (Salário Mínimo ref.: ' + fmtMoney(inss.salarioMinimo) + ' · Teto: ' + fmtMoney(inss.tetoInss) + ')');
    drawRow('Valor mensal do INSS escolhido', fmtMoney(inss.selecionado.valorMensal) + ' / mês  (' + fmtMoney(inss.selecionado.valorAnual) + ' / ano)', { bold: true, color: [185, 28, 28] });
    drawRow('Comparativo: Cód. 1163 (11% SM) vs Cód. 1007 (20%)', fmtMoney(inss.plano1163.valorMensal) + ' vs ' + fmtMoney(inss.plano1007.valorMensal) + ' (dif. ' + fmtMoney(inss.diferencaMensal) + '/mês)');
    y += 2;

    // 4. Consolidado & Comparativo CNPJ Técnico vs ME
    var cmp = ctx.comparison;
    drawSectionTitle('4. Comparativo Completo: CNPJ Técnico (PF) vs ME (Simples Nacional)');
    drawRow('CNPJ Técnico (PF) — ISS + CBS + IBS', fmtMoney(cmp.cnpjTecnico.iss + cmp.cnpjTecnico.totalCbsIbs));
    drawRow('CNPJ Técnico (PF) — INSS (Cód. ' + cmp.cnpjTecnico.inssCodigo + ')', fmtMoney(cmp.cnpjTecnico.inss));
    drawRow('CNPJ Técnico (PF) — IRPF / Carnê-Leão ' + (cmp.incluirIrpf ? '(Lei 15.270/2025)' : '(não incluído)'), fmtMoney(cmp.cnpjTecnico.irpf));
    if (cmp.cnpjTecnico.custosExtras > 0) {
      drawRow('CNPJ Técnico (PF) — Custos extras PF', fmtMoney(cmp.cnpjTecnico.custosExtras));
    }
    drawRow('TOTAL CUSTO MENSAL · CNPJ TÉCNICO (PF)', fmtMoney(cmp.cnpjTecnico.custoTotalMensal) + ' (' + fmtPct(cmp.cnpjTecnico.cargaTotalPct) + ') · Líquido: ' + fmtMoney(cmp.cnpjTecnico.liquidoMensal), { bold: true, bg: [244, 246, 244] });

    drawRow('ME Simples Nacional — DAS (Anexo ' + cmp.me.anexo + ' · ' + fmtPct(cmp.me.simplesInfo.aliqEfetivaPct) + ')', fmtMoney(cmp.me.dasMensal));
    drawRow('ME — INSS s/ Pró-labore (11% de ' + fmtMoney(cmp.me.proLabore) + ')' + (cmp.me.cppPatronalAnexoIV > 0 ? ' + CPP 20% (Anexo IV)' : '') + ' + IRRF', fmtMoney(cmp.me.inssProLabore + (cmp.me.cppPatronalAnexoIV || 0) + cmp.me.irrfProLabore));
    drawRow('ME — Contador (' + fmtMoney(cmp.me.custosFixos.contadorMensal) + ') + e-CNPJ + Taxas + Conselho PJ', fmtMoney(cmp.me.custosFixos.total));
    drawRow('ME — Retirada: Pró-labore ' + fmtMoney(cmp.me.proLabore) + ' + Dividendos isentos', fmtMoney(cmp.me.lucroDistribuivel));
    drawRow('TOTAL CUSTO MENSAL · ME (SIMPLES NACIONAL)', fmtMoney(cmp.me.custoTotalMeMensal) + ' (' + fmtPct(cmp.me.cargaTotalMePct) + ') · Líquido: ' + fmtMoney(cmp.me.liquidoMeMensal), { bold: true, bg: [235, 242, 255] });

    var verdictText = cmp.vencedor === 'me'
      ? 'MIGRAR PARA ME COMPENSA MAIS · Economia de ' + fmtMoney(cmp.economiaMensal) + '/mês (' + fmtMoney(cmp.economiaAnual) + '/ano)'
      : cmp.vencedor === 'cnpj_tecnico'
        ? 'MANTER CNPJ TÉCNICO (PF) COMPENSA MAIS · Economia de ' + fmtMoney(cmp.economiaMensal) + '/mês (' + fmtMoney(cmp.economiaAnual) + '/ano)'
        : 'EMPATE TÉCNICO entre CNPJ Técnico e ME nesta faixa de faturamento';

    ensureSpace(16);
    doc.setFillColor(cmp.vencedor === 'me' ? 94 : 181, cmp.vencedor === 'me' ? 123 : 84, cmp.vencedor === 'me' ? 71 : 46);
    doc.roundedRect(margin, y, contentW, 13, 2.5, 2.5, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('VEREDITO: ' + verdictText, margin + 4, y + 5.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    var beText = ctx.breakEven && ctx.breakEven.breakEvenMonthly
      ? 'Ponto de equilíbrio (ME passa a vencer): a partir de ' + fmtMoney(ctx.breakEven.breakEvenMonthly) + '/mês.'
      : 'No cenário informado, o CNPJ Técnico permanece mais econômico nas faixas simuladas.';
    doc.text(beText, margin + 4, y + 10.5);
    y += 17;

    // Rodapé de transparência legal
    ensureSpace(14);
    doc.setFontSize(7.8);
    doc.setTextColor(100, 115, 108);
    var disclaimer = 'Nota Técnica: Simulação baseada na LC 214/2025, Resolução SF nº 61/2026, LC 123/2006, Lei 15.270/2025 e motores oficiais da Receita Federal (Arredondamento HALF_EVEN ABNT NBR 5891 e exclusão do ISS conforme NfseService.java). Consulte um contador antes de alterar seu regime tributário.';
    var split = doc.splitTextToSize(disclaimer, contentW);
    doc.text(split, margin, y);

    var safeSlug = String(prof.id || 'simulacao') + '_' + String(rates.ano) + '_' + new Date().toISOString().slice(0, 10);
    doc.save('calculadora-cbs-ibs-' + safeSlug + '.pdf');
    return { mode: 'jspdf' };
  }

  return {
    exportReportPdf: exportReportPdf
  };
});
