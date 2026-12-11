# 🧮 Calculadora CBS & IBS · Profissionais Liberais (PWA)

Aplicativo Web Progressivo (**PWA instalável e offline-first**) desenvolvido para profissionais liberais calcularem com precisão seus tributos na **Reforma Tributária (LC 214/2025)**, compararem os regimes do **INSS Contribuinte Individual (Cód. 1163 vs 1007)** e descobrirem se compensa **permanecer no CNPJ Técnico (PF)** ou **migrar para ME (Simples Nacional)**.

> **Demo / GitHub Pages:** `https://matheusdochapeu-hub.github.io/Calculadora_CBS_IBS/`  
> **Repositório:** `https://github.com/matheusdochapeu-hub/Calculadora_CBS_IBS`  
> **Memória Central (Obsidian Vault):** `[[Calculadora CBS e IBS]]`

---

## ✨ Funcionalidades

1. **Seleção de Profissão (15 Profissões Oficiais — Base Receita Federal):**
   - **🩺 Saúde Humana — Redução 60% (Anexo III · Art. 130 · `cClassTrib 200029` · 4,20% em 2027–2028):** Fisioterapeuta (`123019200`), Terapeuta Ocupacional (`123019900`), Psicólogo(a) (`123019800`), Médico(a) (`123012200`), Dentista (`123012300`), Fonoaudiólogo(a) (`123019900`), Nutricionista (`123019900`) e Enfermeiro(a) (`123019100`).
   - **📐 Profissões Intelectuais — Redução 30% (Art. 127 · `cClassTrib 200052` · 7,35% em 2027–2028):** Advogado(a) (`113012000`, com **Simples Anexo IV + CPP Patronal 20%**), Engenheiro(a) (`114031000`), Arquiteto(a) (`114021200`), Contador(a) (`113022100`) e Médico(a) Veterinário(a) (`114051200`).
   - **💼 Serviços Gerais / TI — Alíquota Padrão 0% (`CST 000` · `cClassTrib 000001` · 10,50% em 2027–2028):** Desenvolvedor(a)/TI (`115022000`) e Consultor(a)/Prestador Geral (`114011900`).

2. **Faturamento Total ou Notas Destacadas (Nota a Nota):**
   - Simule sobre o faturamento mensal único (com suporte a descontos incondicionais / glosas de planos de saúde — Art. 130, parágrafo único) **ou** lance notas individuais com seleção por checkbox e totalização oficial nota a nota.
   - Aviso legal sobre a **obrigatoriedade de emissão de NFS-e cliente a cliente** (LC 214/2025 Art. 60 + Lei 8.846/1994) e **vedação ao MEI e Nanoempreendedor** para profissionais liberais regulamentados (LC 214/2025 Art. 26, IV c/c LC 123/2006 Art. 18-A, §§ 4º e 4º-B).

3. **Base Interna de Municípios & ISS Municipal:**
   - **Todos os 5.571 municípios brasileiros** (100% do Brasil) com código IBGE oficial extraído diretamente do banco da Receita Federal (`calculadora-rtc-oficial.db`), busca instantânea sem acento (por cidade, UF ou IBGE), 126 capitais/polos com alíquota curada, atalhos rápidos de ISS (`2%`, `2,5%`, `3%`, `3,5%`, `4%`, `5%`), modo **ISS Fixo Autônomo** e suporte a entrada manual.

4. **Cálculo Oficial de CBS e IBS (Já Descontando o ISS):**
   - Reproduz fielmente `NfseService.java` (exclusão do ISS da base de cálculo de 2026 a 2032), `CalculoCbsIbsService.java` e `ArredondamentoUtils.java` (`HALF_EVEN` / ABNT NBR 5891).
   - Cronograma completo **2026 a 2033** e seletor transparente entre:
     - **Padrão Oficial 2027–2028 (Resolução SF nº 61/2026 + Art. 347 LC 214/2025):** CBS `10,40%` (`10,50% − 0,10 p.p.`) + IBS `0,10%` (`0,05% UF + 0,05% Mun`) → com 60% de redução = **CBS 4,16% + IBS 0,04% = 4,20%**.
     - **Modo sem redutor −0,10 p.p.:** CBS `10,50%` → **4,20%** + IBS **0,04%** = **4,24%**.

5. **Aba Dedicada de INSS (Cód. 1163 vs Cód. 1007):**
   - Comparativo completo entre **Plano Simplificado (Cód. 1163 · 11% s/ Salário Mínimo)** e **Plano Normal / Geral (Cód. 1007 · 20% sobre salário de contribuição entre SM e Teto)**, com tabela explicando aposentadoria por idade vs tempo de contribuição, CTC, auxílio-doença e dedução no IRPF.
   - Busca ao vivo do Salário Mínimo via API oficial do **Banco Central (SGS 1619)** com fallback **IPEA Data** e edição manual.

6. **Painel Consolidado + IRPF (Lei 15.270/2025) + Espelho NFS-e:**
   - Reúne ISS, CBS, IBS, INSS e IRPF/Carnê-Leão (com a nova isenção até R$ 5.000/mês e redutor gradual até R$ 7.350/mês + Livro-Caixa editável), gráfico visual de composição e espelho técnico dos campos da NFS-e Nacional.

7. **Comparativo Completo: CNPJ Técnico (PF) vs ME (Simples Nacional):**
   - Considera **todos os custos da ME** com valores médios sugeridos e editáveis: **DAS** (tabelas oficiais LC 123/2006 Anexos III e V + Fator R), **Pró-labore**, **INSS 11%**, **IRRF**, **Contador** (média R$ 350, com atalhos Online/Médio/Tradicional), **e-CNPJ A1**, **Alvará/Taxas Municipais**, **Anuidade Conselho PJ** e extras.
   - Calcula **Veredito Automático**, economia mensal/anual e **Curva de Ponto de Equilíbrio (Break-Even)**.

8. **Salvar Simulações, Exportar PDF e Compartilhar:**
   - Histórico salvo localmente no navegador (`localStorage`), exportação em **PDF Executivo** (`jsPDF` + fallback impressão), compartilhamento via **Link com parâmetros** e **Resumo pronto para WhatsApp**.

---

## 🧪 Validação e Testes

Para validar a sintaxe e executar a suíte de testes unitários do motor fiscal:

```bash
npm run check
npm test
```

## 📂 Estrutura do Projeto

```text
calculadora-cbs-ibs/
├── index.html              # Interface PWA (5 abas + modais)
├── manifest.json           # Manifesto PWA instalável
├── sw.js                   # Service Worker (cache offline-first)
├── css/styles.css          # Design system responsivo e estilos de impressão
├── js/
│   ├── data-professions.js # Catálogo oficial de profissões (LC 116, NBS, cClassTrib)
│   ├── data-municipios.js  # 126 municípios IBGE + alíquotas ISS de referência
│   ├── tax-engine.js       # Motor fiscal (CBS, IBS, ISS, INSS, IRPF, Simples, Break-Even)
│   ├── pdf-export.js       # Exportação de relatório PDF executivo
│   └── app.js              # Estado, UI, persistência, BCB/IPEA e compartilhamento
├── icons/                  # Ícones SVG e PNG (192, 512, maskable)
└── test/tax-engine.test.js # Testes automatizados contra regras oficiais da RFB
```

---

## ⚖️ Aviso Legal

Esta calculadora tem caráter educacional e de planejamento tributário, baseada na **LC 214/2025**, **Resolução SF nº 61/2026**, **LC 123/2006**, **Lei nº 15.270/2025** e nos repositórios públicos da **Receita Federal (Calculadora RTC)**. Antes de formalizar ou alterar seu enquadramento fiscal, consulte um contador habilitado.
