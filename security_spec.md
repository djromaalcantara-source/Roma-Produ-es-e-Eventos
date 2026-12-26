# Security Specification — Palco & Agenda

## 1. Data Invariants
1. **Isolamento por usuário (`ownerId`)**: Todo documento em `restaurants`, `artists` e `bookings` pertence exclusivamente a um único usuário (`ownerId == request.auth.uid`), e nenhum outro usuário pode ler, listar, editar ou excluir registros alheios.
2. **Integridade de referência**: Um `booking` só pode ser criado se `restaurantId` apontar para um documento existente em `/restaurants/{restaurantId}` pertencente ao mesmo `request.auth.uid`.
3. **Imutabilidade de campos críticos**: `ownerId`, `createdAt`, e em `bookings` também `restaurantId`, `date`, `monthKey`, `year` e `isExtraDate` são imutáveis após a criação.
4. **Integridade temporal**: `createdAt == request.time` na criação e `updatedAt == request.time` na criação e em toda atualização.
5. **Restrição estrita de chaves e limites**: Todos os campos string, numéricos e listas possuem limites de tamanho/intervalo e formatos (regex) verificados no helper `isValid[Entity]`, e nenhum campo extra ("shadow field") é aceito.
6. **Escrita somente por usuários verificados**: Todas as operações de criação, atualização e exclusão exigem `request.auth != null && request.auth.token.email_verified == true`.
7. **PII protegida**: Telefones, nomes de contato e chaves PIX residem em `restaurants` e `artists` com `allow get` e `allow list` estritamente filtrados por `resource.data.ownerId == request.auth.uid`.
8. **Consistência de datas e status**: `date` (YYYY-MM-DD) sempre corresponde ao `monthKey` (YYYY-MM), e `paymentStatus` só aceita `pendente`, `confirmado`, `pago` ou `cancelado`.

## 2. Dirty Dozen Payloads (Devem retornar PERMISSION_DENIED)
1. **Identity Spoofing (Restaurant)**: Criar restaurante com `ownerId: "outro_usuario_uid"` diferente de `request.auth.uid`.
2. **Unverified Email Write (Artist)**: Criar artista com `request.auth.token.email_verified == false`.
3. **Shadow Field Injection (Booking)**: Criar show incluindo campo fantasma `isAdminApproved: true`.
4. **Orphan Booking**: Criar show com `restaurantId: "restaurante_inexistente"` ou de outro usuário.
5. **Resource Poisoning (ID)**: Tentar `get`/`create` em `/restaurants/` com ID de 200 caracteres ou com caracteres inválidos (`../hack`).
6. **Value Poisoning (Fee)**: Atualizar `fee` de um show para `-500` ou string `"mil"` ou `999999999`.
7. **Array Poisoning (`defaultDays`)**: Criar restaurante com `defaultDays: [5, 6, 99]` ou `defaultDays: [0,1,2,3,4,5,6,7]`.
8. **Timestamp Spoofing**: Criar artista com `createdAt` enviado pelo cliente no passado (`2020-01-01`).
9. **Immutable Reassignment**: Atualizar um `booking` alterando `ownerId` ou `restaurantId` ou `date`.
10. **Blanket List Scraping**: Executar `getDocs(collection(db, 'artists'))` sem filtro `where('ownerId', '==', uid)`.
11. **Invalid Time/Date Format**: Criar show com `startTime: "99:99"` ou `date: "2027-02-01"` e `monthKey: "2027-05"`.
12. **PII Cross-Tenant Read**: Usuário B tenta `getDoc(doc(db, 'artists', artistaDoUsuarioA))` para ler chave PIX e telefone.

## 3. Fluxo de Revisão e Endurecimento
- As regras cobrem exclusivamente as 3 coleções declaradas em `firebase-blueprint.json` (`restaurants`, `artists`, `bookings`).
- Todas as demais rotas caem no catch-all `allow read, write: if false;`.
- Como se trata de uma ferramenta de curadoria individual onde o próprio usuário precisa corrigir eventuais marcações manuais (ex.: reverter `pago` para `pendente` ou reativar uma data cancelada), o owner mantém permissão para alternar entre os 4 valores válidos de `paymentStatus`, sempre restrito à ação `['paymentStatus', 'updatedAt']` e validado por `isValidBooking(incoming())`.
