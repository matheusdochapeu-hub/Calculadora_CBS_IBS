/**
 * Base interna de municípios brasileiros com código IBGE oficial (extraído da base da Receita Federal)
 * e alíquota de ISS de referência para serviços de saúde (LC 116 itens 4.08 e 4.16).
 * O usuário pode sempre ajustar a alíquota municipal (2% a 5%, ou 0% / ISS Fixo) ou informar outro município.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.CalcMunicipios = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var MUNICIPIOS = [
  {
    "ibge": "3543402",
    "nome": "Ribeirão Preto",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Alíquota reduzida saúde (LC 116 itens 4.08/4.16) · referência 2%"
  },
  {
    "ibge": "3550308",
    "nome": "São Paulo",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Alíquota reduzida para serviços de saúde (Lei 13.701/2003) · geral até 5%"
  },
  {
    "ibge": "3548906",
    "nome": "São Carlos",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Alíquota reduzida saúde · referência 2%"
  },
  {
    "ibge": "3509502",
    "nome": "Campinas",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2% (verificar enquadramento local 2% a 5%)"
  },
  {
    "ibge": "3548500",
    "nome": "Santos",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2% a 3%"
  },
  {
    "ibge": "3549904",
    "nome": "São José dos Campos",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3549805",
    "nome": "São José do Rio Preto",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3552205",
    "nome": "Sorocaba",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2% a 3%"
  },
  {
    "ibge": "3506003",
    "nome": "Bauru",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3538709",
    "nome": "Piracicaba",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2% a 3%"
  },
  {
    "ibge": "3525904",
    "nome": "Jundiaí",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3516200",
    "nome": "Franca",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3503208",
    "nome": "Araraquara",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3551702",
    "nome": "Sertãozinho",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3505500",
    "nome": "Barretos",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3541406",
    "nome": "Presidente Prudente",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3529005",
    "nome": "Marília",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3502804",
    "nome": "Araçatuba",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3526902",
    "nome": "Limeira",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3501608",
    "nome": "Americana",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3518800",
    "nome": "Guarulhos",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2% a 3%"
  },
  {
    "ibge": "3547809",
    "nome": "Santo André",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3548708",
    "nome": "São Bernardo do Campo",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3548807",
    "nome": "São Caetano do Sul",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3534401",
    "nome": "Osasco",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3505708",
    "nome": "Barueri",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3530607",
    "nome": "Mogi das Cruzes",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3554102",
    "nome": "Taubaté",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3520509",
    "nome": "Indaiatuba",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3524303",
    "nome": "Jaboticabal",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3506102",
    "nome": "Bebedouro",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3505906",
    "nome": "Batatais",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3513108",
    "nome": "Cravinhos",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3525102",
    "nome": "Jardinópolis",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3529302",
    "nome": "Matão",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3507506",
    "nome": "Botucatu",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3543907",
    "nome": "Rio Claro",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3549102",
    "nome": "São João da Boa Vista",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3511102",
    "nome": "Catanduva",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3525300",
    "nome": "Jaú",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3534708",
    "nome": "Ourinhos",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3504008",
    "nome": "Assis",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3522307",
    "nome": "Itapetininga",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3504107",
    "nome": "Atibaia",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3507605",
    "nome": "Bragança Paulista",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3523909",
    "nome": "Itu",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3556206",
    "nome": "Valinhos",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3556701",
    "nome": "Vinhedo",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3536505",
    "nome": "Paulínia",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3552403",
    "nome": "Sumaré",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3513801",
    "nome": "Diadema",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3541000",
    "nome": "Praia Grande",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3551009",
    "nome": "São Vicente",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3518701",
    "nome": "Guarujá",
    "uf": "SP",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3304557",
    "nome": "Rio de Janeiro",
    "uf": "RJ",
    "iss": 5.0,
    "obs": "Alíquota padrão 5% (autônomo/clínica pode ter regime especial 2% — ajuste se aplicável)"
  },
  {
    "ibge": "3303302",
    "nome": "Niterói",
    "uf": "RJ",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2% a 3%"
  },
  {
    "ibge": "3303906",
    "nome": "Petrópolis",
    "uf": "RJ",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3%"
  },
  {
    "ibge": "3301009",
    "nome": "Campos dos Goytacazes",
    "uf": "RJ",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3%"
  },
  {
    "ibge": "3306305",
    "nome": "Volta Redonda",
    "uf": "RJ",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3%"
  },
  {
    "ibge": "3301702",
    "nome": "Duque de Caxias",
    "uf": "RJ",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3%"
  },
  {
    "ibge": "3303500",
    "nome": "Nova Iguaçu",
    "uf": "RJ",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3%"
  },
  {
    "ibge": "3106200",
    "nome": "Belo Horizonte",
    "uf": "MG",
    "iss": 2.0,
    "obs": "Alíquota reduzida saúde (2% a 3% conforme enquadramento; geral 5%)"
  },
  {
    "ibge": "3170206",
    "nome": "Uberlândia",
    "uf": "MG",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2% a 3%"
  },
  {
    "ibge": "3170107",
    "nome": "Uberaba",
    "uf": "MG",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3136702",
    "nome": "Juiz de Fora",
    "uf": "MG",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3%"
  },
  {
    "ibge": "3118601",
    "nome": "Contagem",
    "uf": "MG",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2% a 3%"
  },
  {
    "ibge": "3106705",
    "nome": "Betim",
    "uf": "MG",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3143302",
    "nome": "Montes Claros",
    "uf": "MG",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3%"
  },
  {
    "ibge": "3151800",
    "nome": "Poços de Caldas",
    "uf": "MG",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3152501",
    "nome": "Pouso Alegre",
    "uf": "MG",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3131307",
    "nome": "Ipatinga",
    "uf": "MG",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3%"
  },
  {
    "ibge": "3122306",
    "nome": "Divinópolis",
    "uf": "MG",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3%"
  },
  {
    "ibge": "3205309",
    "nome": "Vitória",
    "uf": "ES",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2% (geral até 5%)"
  },
  {
    "ibge": "3205200",
    "nome": "Vila Velha",
    "uf": "ES",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "3205002",
    "nome": "Serra",
    "uf": "ES",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "4106902",
    "nome": "Curitiba",
    "uf": "PR",
    "iss": 5.0,
    "obs": "Alíquota padrão 5% (verificar ISS fixo anual para profissional autônomo)"
  },
  {
    "ibge": "4113700",
    "nome": "Londrina",
    "uf": "PR",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3%"
  },
  {
    "ibge": "4115200",
    "nome": "Maringá",
    "uf": "PR",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3%"
  },
  {
    "ibge": "4119905",
    "nome": "Ponta Grossa",
    "uf": "PR",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3%"
  },
  {
    "ibge": "4104808",
    "nome": "Cascavel",
    "uf": "PR",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3%"
  },
  {
    "ibge": "4125506",
    "nome": "São José dos Pinhais",
    "uf": "PR",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3%"
  },
  {
    "ibge": "4108304",
    "nome": "Foz do Iguaçu",
    "uf": "PR",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3%"
  },
  {
    "ibge": "4205407",
    "nome": "Florianópolis",
    "uf": "SC",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2% a 2,5%"
  },
  {
    "ibge": "4209102",
    "nome": "Joinville",
    "uf": "SC",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "4202404",
    "nome": "Blumenau",
    "uf": "SC",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2% a 3%"
  },
  {
    "ibge": "4216602",
    "nome": "São José",
    "uf": "SC",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "4208203",
    "nome": "Itajaí",
    "uf": "SC",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "4202008",
    "nome": "Balneário Camboriú",
    "uf": "SC",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "4204202",
    "nome": "Chapecó",
    "uf": "SC",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "4204608",
    "nome": "Criciúma",
    "uf": "SC",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "4314902",
    "nome": "Porto Alegre",
    "uf": "RS",
    "iss": 5.0,
    "obs": "Alíquota padrão 5% (autônomo pode optar por ISS fixo anual municipal)"
  },
  {
    "ibge": "4305108",
    "nome": "Caxias do Sul",
    "uf": "RS",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3%"
  },
  {
    "ibge": "4304606",
    "nome": "Canoas",
    "uf": "RS",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3%"
  },
  {
    "ibge": "4314407",
    "nome": "Pelotas",
    "uf": "RS",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3%"
  },
  {
    "ibge": "4316907",
    "nome": "Santa Maria",
    "uf": "RS",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3%"
  },
  {
    "ibge": "4313409",
    "nome": "Novo Hamburgo",
    "uf": "RS",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3%"
  },
  {
    "ibge": "4314100",
    "nome": "Passo Fundo",
    "uf": "RS",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2%"
  },
  {
    "ibge": "5300108",
    "nome": "Brasília",
    "uf": "DF",
    "iss": 5.0,
    "obs": "Alíquota padrão DF 5% (há previsão de 2% para saúde em hipóteses específicas — ajuste se aplicável)"
  },
  {
    "ibge": "5208707",
    "nome": "Goiânia",
    "uf": "GO",
    "iss": 2.0,
    "obs": "Serviços de saúde · referência 2% a 5%"
  },
  {
    "ibge": "5201405",
    "nome": "Aparecida de Goiânia",
    "uf": "GO",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3%"
  },
  {
    "ibge": "5201108",
    "nome": "Anápolis",
    "uf": "GO",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3%"
  },
  {
    "ibge": "5103403",
    "nome": "Cuiabá",
    "uf": "MT",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3% a 5%"
  },
  {
    "ibge": "5108402",
    "nome": "Várzea Grande",
    "uf": "MT",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3%"
  },
  {
    "ibge": "5002704",
    "nome": "Campo Grande",
    "uf": "MS",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3% a 5%"
  },
  {
    "ibge": "5003702",
    "nome": "Dourados",
    "uf": "MS",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3%"
  },
  {
    "ibge": "2927408",
    "nome": "Salvador",
    "uf": "BA",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3% (geral 5%)"
  },
  {
    "ibge": "2910800",
    "nome": "Feira de Santana",
    "uf": "BA",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3%"
  },
  {
    "ibge": "2933307",
    "nome": "Vitória da Conquista",
    "uf": "BA",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3%"
  },
  {
    "ibge": "2611606",
    "nome": "Recife",
    "uf": "PE",
    "iss": 4.0,
    "obs": "Serviços de saúde · referência 4% (geral 5%; verificar redução saúde local)"
  },
  {
    "ibge": "2609600",
    "nome": "Olinda",
    "uf": "PE",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3%"
  },
  {
    "ibge": "2607901",
    "nome": "Jaboatão dos Guararapes",
    "uf": "PE",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3%"
  },
  {
    "ibge": "2604106",
    "nome": "Caruaru",
    "uf": "PE",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3%"
  },
  {
    "ibge": "2304400",
    "nome": "Fortaleza",
    "uf": "CE",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3% (geral 5%)"
  },
  {
    "ibge": "2408102",
    "nome": "Natal",
    "uf": "RN",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3% a 5%"
  },
  {
    "ibge": "2507507",
    "nome": "João Pessoa",
    "uf": "PB",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3% a 5%"
  },
  {
    "ibge": "2704302",
    "nome": "Maceió",
    "uf": "AL",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3% a 5%"
  },
  {
    "ibge": "2800308",
    "nome": "Aracaju",
    "uf": "SE",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3% a 5%"
  },
  {
    "ibge": "2111300",
    "nome": "São Luís",
    "uf": "MA",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3% a 5%"
  },
  {
    "ibge": "2211001",
    "nome": "Teresina",
    "uf": "PI",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3% a 5%"
  },
  {
    "ibge": "1302603",
    "nome": "Manaus",
    "uf": "AM",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3% a 5%"
  },
  {
    "ibge": "1501402",
    "nome": "Belém",
    "uf": "PA",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3% a 5%"
  },
  {
    "ibge": "1721000",
    "nome": "Palmas",
    "uf": "TO",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3% a 5%"
  },
  {
    "ibge": "1100205",
    "nome": "Porto Velho",
    "uf": "RO",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3% a 5%"
  },
  {
    "ibge": "1200401",
    "nome": "Rio Branco",
    "uf": "AC",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3% a 5%"
  },
  {
    "ibge": "1600303",
    "nome": "Macapá",
    "uf": "AP",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3% a 5%"
  },
  {
    "ibge": "1400100",
    "nome": "Boa Vista",
    "uf": "RR",
    "iss": 3.0,
    "obs": "Serviços de saúde · referência 3% a 5%"
  }
];

  var POPULAR_IBGE = ['3543402', '3550308', '3509502', '3548906', '3304557', '3106200', '4106902', '4314902', '5300108'];

  function normalizeText(str) {
    return String(str || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  function getByIbge(ibge) {
    var code = String(ibge || '');
    for (var i = 0; i < MUNICIPIOS.length; i++) {
      if (MUNICIPIOS[i].ibge === code) return MUNICIPIOS[i];
    }
    return null;
  }

  function search(query, limit) {
    var q = normalizeText(query);
    var max = limit || 12;
    if (!q) {
      return POPULAR_IBGE.map(getByIbge).filter(Boolean);
    }
    var exact = [];
    var starts = [];
    var contains = [];
    for (var i = 0; i < MUNICIPIOS.length; i++) {
      var m = MUNICIPIOS[i];
      var nNome = normalizeText(m.nome);
      var nFull = nNome + ' ' + normalizeText(m.uf) + ' ' + m.ibge;
      if (nNome === q || m.ibge === q) {
        exact.push(m);
      } else if (nNome.indexOf(q) === 0 || normalizeText(m.uf) === q) {
        starts.push(m);
      } else if (nFull.indexOf(q) !== -1) {
        contains.push(m);
      }
    }
    return exact.concat(starts, contains).slice(0, max);
  }

  return {
    MUNICIPIOS: MUNICIPIOS,
    POPULAR_IBGE: POPULAR_IBGE,
    normalizeText: normalizeText,
    getByIbge: getByIbge,
    search: search
  };
});
