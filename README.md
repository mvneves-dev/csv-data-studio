# CSV Data Studio

> **Aplicação online:** [https://mvneves-dev.github.io/csv-data-studio/](https://mvneves-dev.github.io/csv-data-studio/)

![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white) ![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?logo=typescript&logoColor=white) ![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white) ![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?logo=tailwindcss&logoColor=white) ![Recharts](https://img.shields.io/badge/Recharts-2.15-22A699) ![Lucide](https://img.shields.io/badge/Lucide_React-0.468-F56565)

**CSV Data Studio** é um workspace local-first para investigar, limpar e converter dados tabulares sem depender de backend. Importe CSV/JSON, entenda a qualidade dos campos, aplique transformações reversíveis e exporte o resultado em formatos prontos para outras etapas do trabalho.

## O problema e a solução

Pequenas tarefas de inspeção e limpeza frequentemente exigem abrir ferramentas pesadas ou escrever scripts descartáveis. O CSV Data Studio oferece um fluxo visual compacto para conferir conteúdo, localizar nulos e duplicatas, corrigir valores e gerar uma saída reproduzível, mantendo os dados no navegador.

## Arquitetura e decisões técnicas

- **Local-first:** workspace, undo/redo, histórico e configurações ficam em `localStorage` sob `app:csv-data-studio:workspace`, sincronizados entre abas via `StorageEvent`.
- **Parsing próprio:** parser CSV sem dependência pesada, com detecção de vírgula/ponto e vírgula, aspas escapadas e quebras de linha dentro de campos. JSON tabular usa o mesmo modelo interno.
- **Transformações imutáveis:** operações puras retornam um novo dataset; a pilha de snapshots permite desfazer e refazer alterações.
- **Profiling derivado:** inferência de tipo, completude, nulos, valores únicos e estatísticas numéricas são recalculados a partir dos dados atuais.
- **Domínio separado:** parsing, transformações, profiling, exportação e demos ficam em `src/lib/`.
- **Privacidade por padrão:** o fluxo normal não chama serviços externos. A IA opcional envia somente esquema, estatísticas e até cinco registros de amostra.

```mermaid
flowchart LR
  Input[Arquivo CSV/JSON ou texto] --> Parser[Parser local]
  Demo[Datasets de demonstração] --> Model[Modelo tabular]
  Parser --> Model
  Model --> Grid[Grade editável]
  Model --> Profile[Profiling e qualidade]
  Model --> Chart[Visualização Recharts]
  Grid --> Transform[Pipeline imutável]
  Transform --> History[Undo/Redo e log]
  History --> Model
  Model --> Export[CSV, JSON e SQL INSERT]
  Model --> Storage[(localStorage)]
  Storage <-->|StorageEvent| Tabs[Outras abas]
  Model -. metadados e amostra, opcional .-> AI[API OpenAI-compatible]
```

## Funcionalidades e fluxos

| Área | Recursos |
|---|---|
| Ingestão | Upload ou drag & drop CSV/JSON, colagem de CSV e três datasets com duplicatas, espaços extras e valores nulos. |
| Parsing | Delimitador automático `,` ou `;`, campos entre aspas, aspas escapadas e quebras de linha dentro dos campos. |
| Qualidade | Tipo inferido (texto, número, data, booleano ou e-mail), preenchimento, nulos, únicos, mínimo, máximo e média. |
| Limpeza | Deduplicar, remover linhas incompletas, trim, preencher nulos com média ou padrão, capitalização e edição de célula. |
| Histórico | Undo/redo com até 40 snapshots e registro local das ações recentes. |
| Grade | Busca global, ordenação, paginação, marcação de `null` e edição inline. |
| Visualização | Barras, linhas e área, com categoria, métrica e agregação configuráveis em tema discreto. |
| Exportação | Download CSV/JSON e preview editável de SQL `INSERT INTO` antes do download. |
| Assistente opcional | Diagnóstico em português a partir de metadados, estatísticas e amostra do dataset. |

## Stack tecnológica

| Tecnologia | Papel | Motivo |
|---|---|---|
| React 18 | Interface | Componentização e estado reativo. |
| TypeScript 5.6 estrito | Domínio e UI | Contratos explícitos para dados e transformações. |
| Vite 6 | Dev server e build | Desenvolvimento rápido e saída estática. |
| Tailwind CSS 3.4 | Base utilitária | Preparado para evolução dos componentes. |
| Recharts 2.15 | Gráficos | Gráficos React configuráveis. |
| Lucide React | Ícones | Sistema vetorial consistente. |
| Web APIs | Arquivos e persistência | File API, Blob downloads e localStorage. |

## Estrutura do projeto

```text
src/
├── components/       # Componentes reutilizáveis
├── lib/
│   ├── csv.ts        # Parser CSV/JSON
│   ├── demos.ts      # Datasets de demonstração
│   ├── export.ts     # Exportadores CSV, JSON e SQL
│   ├── profile.ts    # Inferência e estatísticas por coluna
│   ├── transform.ts  # Operações puras de limpeza
│   └── types.ts      # Tipos e modelo de domínio
├── telas/
│   └── App.tsx       # Workspace, grade, perfil e visualizações
├── main.tsx          # Inicialização e assinatura de autoria
└── style.css         # Design system dark minimalista
```

## Como executar localmente

```bash
git clone <URL_DO_REPOSITORIO>
cd csv-data-studio
npm install
npm run dev
```

Para usar o assistente, copie `.env.example` para `.env.local` e configure as variáveis da API compatível com OpenAI ou salve a chave na interface. O restante do aplicativo funciona sem credenciais.

```bash
npm run build
```

## Roadmap técnico

1. Web Workers para parsing e profiling de arquivos maiores.
2. Mapeamento de schema e conversão de datas com locale configurável.
3. Receitas de transformação reutilizáveis entre cargas.
4. Exportação opcional para formatos colunares como Parquet.

## Autor

**Marcus V. Neves • NVX** — [github.com/mvneves-dev](https://github.com/mvneves-dev)
