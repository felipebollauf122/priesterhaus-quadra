# Priester House — Reserva de Múltiplas Horas

**Data:** 2026-07-01
**Status:** Aprovado pelo cliente, pronto para plano de implementação
**Depende de:** o sistema base de reserva (spec 2026-07-01-reserva-quadra-priester-design.md)

## 1. Objetivo

Permitir que o cliente reserve **várias horas** da quadra no mesmo dia (2h, 3h ou mais),
seguidas ou não, num único pedido e num único pagamento Pix. Hoje só é possível reservar
1 hora por vez.

## 2. Regras

- O cliente seleciona múltiplos horários **livres** do mesmo dia, tocando na grade.
  Horários selecionados podem ser **seguidos** (19h, 20h, 21h) ou **não** (19h, 21h).
- Tocar de novo num horário selecionado o **desmarca**.
- **Sem limite** de horas por pedido (além do próprio horário de funcionamento do dia).
- Preço = **R$ 50,00 por hora** × número de horas. Um único Pix com o total.
- Todas as horas do pedido são tratadas como um **grupo atômico**: ou todas entram, ou
  nenhuma (se qualquer uma já estiver ocupada no momento da reserva).
- Reserva de 1 hora continua funcionando exatamente como hoje (é o caso de lista com 1 item).

## 3. Arquitetura (approach: várias linhas de 1h ligadas por grupo)

Mantém **1 linha por hora** na tabela `reservas`, reaproveitando a trava anti-reserva-dupla
já existente e testada (índice único parcial sobre `(data, hora_inicio)` para status ativos).
As horas de um mesmo pedido são ligadas por um `grupo_id` e compartilham o `pagamento_id`.

**Por que este approach:** a trava do banco protege cada hora individualmente sem nenhuma
mudança; a base sólida já construída é reaproveitada; risco baixo.

## 4. Mudanças no banco

Nova migration `0002_grupo.sql`:

```sql
alter table reservas add column grupo_id uuid;
create index reservas_grupo_idx on reservas (grupo_id);
```

- `grupo_id` (nullable): as N horas do mesmo pedido compartilham o mesmo valor. Reserva de
  1 hora pode ter `grupo_id` nulo ou seu próprio id (indiferente).
- `pagamento_id` (já existe): as N linhas do grupo recebem o mesmo id, então o webhook
  confirma todas de uma vez.
- `valor_centavos` permanece **por linha** (R$ 50 = 5000). O total é a soma, calculado na
  hora, nunca guardado duplicado.
- A constraint `reservas_slot_ativo` **não muda** — continua garantindo uma hora por slot.

## 5. Mudanças na API

### `POST /api/reservas`
Passa a aceitar uma **lista de horas** em vez de uma só:

- Body: `{ data, horas: number[], nome, telefone, tipoJogo? }`
  (aceitar também `hora: number` legado, tratado como `horas: [hora]`, para compatibilidade).
- Comportamento:
  1. Valida: `horas` não vazia, todas válidas para o dia (`isValidSlot`), sem duplicatas,
     nome e telefone válidos.
  2. Gera um `grupo_id`.
  3. Insere as N linhas pendentes **numa única operação**; se qualquer inserção violar a
     constraint (código 23505 = slot já ocupado), **desfaz todas** as inserções do grupo e
     retorna `{ error: "slot_ocupado", horas_ocupadas: number[] }` com status 409.
  4. Sucesso: retorna `{ grupoId, ids: string[] }`.
- `expira_em` (hold de 10 min) igual para todas as linhas do grupo.

**Atomicidade:** como o cliente Supabase não expõe transações multi-statement diretas,
implementar "tudo ou nada" via um RPC/função Postgres (`criar_reserva_grupo`) que insere as
linhas numa transação e faz rollback no primeiro conflito — OU inserir o array de uma vez e,
em caso de erro parcial, apagar as linhas já criadas daquele `grupo_id`. A função Postgres é
a opção robusta e é o caminho escolhido.

### `POST /api/pagamento`
- Recebe `{ grupoId }` (aceitar `reservaId` legado como grupo de 1).
- Carrega todas as linhas pendentes do grupo; soma `valor_centavos` → total.
- Cria **um** Pix com o total; grava o mesmo `pagamento_id` em todas as linhas do grupo.
- Idempotência: se o grupo já tem `pagamento_id`, retorna 409 `pagamento_ja_iniciado`.

### Confirmação (`confirmarReservaPorPagamento`)
- Busca **todas** as linhas com aquele `pagamento_id` (ou `grupo_id` via external_reference).
- Transição atômica pendente→confirmada para o grupo; conta **+1 locação** e soma o total
  no perfil do cliente **uma única vez por grupo** (não uma vez por hora).

### Status / polling (`GET /api/reservas/[id]` e/ou por grupo)
- O cliente acompanha o status do grupo (qualquer linha reflete o status do grupo, já que
  confirmam juntas). Pode-se pollar por um dos ids ou por `grupoId`.

## 6. Mudanças na UI

### Grade de horários (`SlotGrid` / home)
- Passa de "toca e navega" para **seleção múltipla**: tocar num horário livre o marca
  (estado visual "selecionado" — borda âmbar cheia + indicador); tocar de novo desmarca.
- Horários ocupados/bloqueados seguem desabilitados.
- **Barra de resumo fixa** (acima do BottomNav) aparece quando há ≥1 selecionado:
  `"N horários · Nh · R$ (N×50)"` + botão **Reservar**. Toca em Reservar → vai para a tela
  de detalhes levando as horas selecionadas.
- Trocar de dia limpa a seleção.

### Tela de detalhes (`/reservar/...`)
- Recebe a lista de horas (via querystring ou state). Resumo:
  - Horas **seguidas**: mostra como faixa `19:00–22:00 (3h)`.
  - Horas **separadas**: lista `19:00, 21:00 (2h)`.
  - Total `R$ 150,00`.
- Mesmo formulário (nome, WhatsApp, tipo de jogo). Um botão "Pagar com Pix".
- A rota passa a ser por grupo (ex.: `/reservar/[data]` recebendo as horas), mantendo a
  rota atual `/reservar/[data]/[hora]` funcionando para o caso de 1 hora (compatibilidade).

### Confirmação
- `"Tá reservado!"` com a lista/faixa de horas e o total.

## 7. Casos de borda

- **Corrida no meio da seleção:** transação do grupo falha no 23505 → mensagem
  `"O horário das 20h acabou de ser reservado. Ajuste a seleção."` + a grade recarrega a
  disponibilidade. Cliente reescolhe.
- **Pix não pago em 10 min:** todas as linhas do grupo expiram juntas e liberam os horários
  (o sweep de expirados já existente trata por linha; todas têm o mesmo `expira_em`).
- **Horas fora do funcionamento:** rejeitadas por `isValidSlot` na validação.
- **Perfil do cliente:** um grupo confirmado = **+1** em `total_reservas` e **+ (soma das
  horas)** em `total_gasto_centavos`. Uma locação de 3h conta como 1 reserva de R$ 150.
- **Modo demonstração (Pix):** funciona igual — um QR de exemplo para o total do grupo.

## 8. Fora de escopo (YAGNI)

- Descontos por pacote de horas (ex.: 3ª hora mais barata) — preço linear por enquanto.
- Reservar horas em dias diferentes num mesmo pedido — um pedido é de um único dia.
- Limite máximo de horas — decidido: sem limite.

## 9. Compatibilidade e testes

- Reserva de 1 hora deve continuar passando exatamente como hoje (lista de 1 elemento).
- Testes novos (unitários, com db injetado): validação de `horas` (vazia, inválida,
  duplicada), cálculo do total do grupo, e a contagem de perfil "+1 locação por grupo".
- Teste de atomicidade do grupo: se uma hora conflita, nenhuma linha do grupo permanece.
