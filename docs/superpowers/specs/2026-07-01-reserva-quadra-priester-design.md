# Priester House — Reserva de Quadra (Site + PWA)

**Data:** 2026-07-01
**Status:** Aprovado pelo cliente, pronto para plano de implementação

## 1. Visão geral

Site e PWA (instalável no iPhone) para os clientes da lanchonete **Priester House**
("Casa do Padre", em alemão) reservarem e pagarem a quadra coberta online. Estética
alemã rústica de cervejaria: madeira escura queimada, luz âmbar de lâmpadas pendentes,
vermelho/laranja da marca Croceta. Agenda em tempo real (sem reserva dupla), pagamento
Pix automático via Mercado Pago, sem login obrigatório para o cliente.

## 2. Regras de negócio

- **1 quadra coberta** (recurso único, sem seletor de quadra).
- **Slots de 1 hora**, preço **fixo R$ 50,00/hora**.
- **Horário de funcionamento:**
  - Segunda a sexta: 17h–22h (slots 17, 18, 19, 20, 21).
  - Sábado e domingo: 11h–22h (slots 11 a 21).
- Fuso horário: **America/Sao_Paulo** (Brasília). Toda lógica de data/hora usa esse fuso.
- Cliente reserva sem cadastro/login. Identificação pelo **telefone (WhatsApp)**, normalizado.
- Reserva **pendente** trava o slot por **10 minutos**; se o Pix não for confirmado, expira
  e o slot volta a ficar livre.

## 3. Arquitetura

- **Stack:** Next.js (App Router) — frontend + rotas de servidor no mesmo projeto.
  Hospedagem **Vercel** (plano grátis).
- **Banco de dados:** **Supabase** (Postgres gerenciado, plano grátis). Guarda os dados e
  garante a trava anti-reserva-dupla via constraint de unicidade no Postgres.
- **Pagamento:** **Mercado Pago** (Pix), confirmação automática via webhook.
- **Camada de pagamento isolada:** toda integração Mercado Pago fica atrás de uma interface
  única (ex.: `lib/payments/`), com um contrato genérico (`criarCobranca`, `consultarStatus`,
  `tratarWebhook`). Trocar por Ton/Pagar.me/Mercado Pago no futuro = implementar o contrato de novo,
  sem tocar no resto do app.
- **Segredos** (Access Token do Mercado Pago, chave de serviço do Supabase) vivem **só no
  servidor** (variáveis de ambiente na Vercel), nunca no cliente.
- **Custo operacional alvo: R$ 0/mês** (fora a taxa por transação Pix do Mercado Pago).

### Retenção de dados / faxina automática

- Um **cron da Vercel** roda 1x/dia. Para cada reserva com data do jogo há mais de **30 dias**:
  1. Garante que o resumo já foi somado ao perfil do cliente (`total_reservas`, `total_gasto`,
     `ultimo_jogo`).
  2. Apaga a linha da tabela `reservas`.
- Reservas pendentes expiradas (>10 min, sem pagamento) são liberadas continuamente (na leitura
  da grade e/ou pelo cron), devolvendo o slot à disponibilidade.
- Resultado: `reservas` fica sempre pequena; o histórico do negócio vive comprimido em `clientes`
  (contador que só cresce, não o volume do banco).

## 4. Modelo de dados

### `reservas`
| Campo | Tipo | Notas |
|---|---|---|
| `id` | uuid (PK) | |
| `data` | date | dia do jogo |
| `hora_inicio` | int (0–23) | slot; jogo é `[hora_inicio, hora_inicio+1)` |
| `nome` | text | nome informado |
| `telefone` | text | normalizado (só dígitos, com DDD) |
| `tipo_jogo` | text nullable | futebol / vôlei / outro (opcional) |
| `status` | enum | `pendente` \| `confirmada` \| `cancelada` \| `expirada` |
| `pagamento_id` | text nullable | id da cobrança no provedor |
| `expira_em` | timestamptz nullable | quando a reserva pendente expira |
| `criada_em` | timestamptz | default now() |

**Trava anti-reserva-dupla:** índice único parcial sobre `(data, hora_inicio)` para linhas
com `status IN ('pendente','confirmada')`. Garante no banco que um slot só tem uma reserva ativa.

### `clientes`
| Campo | Tipo | Notas |
|---|---|---|
| `telefone` | text (PK) | normalizado |
| `nome` | text | último nome usado |
| `total_reservas` | int | contador, só cresce |
| `total_gasto` | numeric | soma em R$ das reservas confirmadas |
| `ultimo_jogo` | date nullable | data do jogo mais recente |

### `bloqueios`
| Campo | Tipo | Notas |
|---|---|---|
| `id` | uuid (PK) | |
| `data` | date | |
| `hora_inicio` | int | slot bloqueado manualmente |
| `motivo` | text nullable | manutenção / evento / chuva |

Slots bloqueados saem da grade de disponibilidade como se estivessem ocupados.

## 5. Identidade visual

Direção puxada das fotos reais da lanchonete — **cervejaria alemã à noite**, não o
fundo claro genérico que a ferramenta de design sugeriu por padrão.

**Paleta — "Chopp na madeira queimada":**
| Papel | Hex | Origem |
|---|---|---|
| Fundo | `#1A130E` | madeira preta queimada |
| Superfície (cards) | `#241A12` | madeira um tom acima |
| Âmbar (destaque/CTA) | `#E8A54B` | luz das lâmpadas + chopp |
| Vermelho Croceta | `#C0392B` | logo/placas Croceta |
| Creme (texto) | `#F2E8D5` | texto claro das placas |
| Verde-musgo (livre) | `#6B7B4A` | status "disponível" |

Contraste texto/fundo deve atingir WCAG AA (≥4.5:1); âmbar e creme sobre fundo escuro
já cumprem. Cor nunca é o único indicador de estado (livre/ocupado também tem rótulo/ícone).

**Tipografia:**
- **Display:** `Oswald` (condensada, "letreiro de galpão"), caixa alta, usada com moderação.
- **Corpo:** `Inter`.
- **Números (preço, relógio, horários):** dígitos tabulares para não "dançar".

**Assinatura visual:** letreiro estilo neon **PRIESTERHAUS** no header com brilho âmbar
suave e um cordão de **string lights** atravessando o topo (leve pulsar, respeitando
`prefers-reduced-motion`). Mascote do padre com o chopp como ícone/marca d'água.

**Textura:** grão de madeira sutil no fundo, cantos pouco arredondados (rústico), botões
com cara de placa de metal esmaltado (referência às placas Croceta).

## 6. Telas e fluxo

### Cliente
1. **Home / Reserva** — header com letreiro + luzes; seletor de dia (próximos ~14 dias);
   grade de horários do dia como "plaquinhas" (verde = livre, apagado = ocupado, preço R$ 50).
2. **Dados + Pagamento** — nome + WhatsApp (`inputmode` numérico) + tipo de jogo (opcional);
   resumo do slot; botão **"Pagar com Pix"** → QR Code + copia-e-cola do Mercado Pago;
   tela "aguardando pagamento" que vira "Reserva confirmada ✓" sozinha (polling/realtime).
3. **Confirmação** — detalhes, adicionar ao calendário do iPhone, abrir WhatsApp da lanchonete.

### Admin (`/admin`, protegido por senha)
- Agenda do dia/semana; reservas pendentes × confirmadas; **bloquear** e **cancelar** horário;
  lista dos melhores clientes (do contador).

### Navegação PWA
- Barra inferior ≤5 itens, ícone + rótulo: **Reservar · Minhas reservas · Contato**.
- "Minhas reservas" recupera pelo telefone (sem login), guardado localmente no dispositivo.

## 7. Fluxo de pagamento

1. Cliente escolhe slot → backend cria **reserva pendente** (trava o slot, `expira_em` = agora+10min).
2. Backend pede cobrança Pix ao Mercado Pago → mostra QR Code + copia-e-cola.
3. Cliente paga → Mercado Pago chama o **webhook** do backend.
4. Backend valida o webhook, marca reserva **confirmada**, dispara aviso (WhatsApp/e-mail),
   soma +1 e o valor no perfil do cliente.
5. Tela do cliente atualiza sozinha para "confirmada".
6. Se não pagar em 10 min → reserva expira, slot liberado.

Notificação ao dono: link `wa.me` / mensagem e-mail a cada reserva confirmada (mecanismo
exato — WhatsApp Cloud API vs. e-mail transacional — definido no plano de implementação;
começar pelo mais simples que funcione com custo zero).

## 8. Casos de borda

- **Corrida por slot:** constraint única do Postgres deixa só o primeiro; o segundo recebe erro
  amigável "esse horário acabou de ser reservado, escolha outro".
- **Pix não cai / desistência:** expira em 10 min, slot volta à grade.
- **Offline:** PWA mostra estado "sem conexão" sem quebrar.
- **Bloqueio manual:** admin fecha data/horário (evento/chuva/manutenção).
- **Telefone digitado torto:** normalização (só dígitos, DDD) para juntar o perfil certo.
- **Fuso:** tudo em America/Sao_Paulo.
- **Webhook duplicado/fora de ordem:** tratamento idempotente pelo `pagamento_id`.

## 9. Requisitos de qualidade (não-funcionais)

- **PWA:** manifest + service worker; instalável no iOS; ícones e splash; funciona em tela cheia.
- **Responsivo:** mobile-first (375px), depois 768/1024/1440. Sem scroll horizontal.
- **Acessibilidade:** contraste AA, foco visível para teclado, `prefers-reduced-motion`,
  labels em campos, cor nunca como único indicador, alvos de toque ≥44px.
- **Performance:** imagens WebP/AVIF, lazy-load, reservar espaço (CLS baixo), fontes com swap.
- **Isolamento de código:** camada de pagamento, acesso a dados e UI em módulos com
  responsabilidade única; arquivos focados.

## 10. Fora de escopo (YAGNI, por agora)

- Login/conta de cliente com senha.
- Múltiplas quadras ou preços variáveis por horário.
- Cartão de crédito (só Pix nesta versão).
- App nativo em loja (PWA cobre o iPhone).
- Relatórios/BI além da lista de melhores clientes.
