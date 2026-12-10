# Alerta Solana — Guião do vídeo demo (3 min)

**Formato:** gravação de ecrã do telemóvel (gravador nativo do Android) + narração em português. Vertical, 1080p.
**Antes de gravar:**
- APK instalado (EAS preview), notificações permitidas, modo "Não incomodar" desligado.
- Uma carteira MWA instalada (Seed Vault no Seeker, ou Phantom/Solflare) com alguns tokens SPL.
- Já seguir 1–2 tokens (ex.: BONK, JUP) para a lista não aparecer vazia; ter um token "long tail" pequeno pronto para pesquisar.
- (Opcional) chave CoinGecko colada em Definições para evitar limites de pedidos.
- Fechar outras apps, bateria > 50 %, Wi-Fi estável.

---

### 0:00 – 0:20 · O problema
**Ecrã:** ícone da app → abrir → lista de tokens seguidos.
**Narração:**
> "Olá, sou o Luis, de Moçambique. Quem segue tokens pequenos na Solana sabe: o preço dispara ou a liquidez desaparece em minutos, e quando vês já é tarde. O Alerta Solana é uma app Android, feita para o Seeker, que vigia esses tokens long tail por ti e explica porque te está a avisar."

### 0:20 – 0:50 · Seguir um token
**Ecrã:** tocar **+ Add** → escrever o nome (ou colar o endereço mint) → resultados com liquidez → tocar **Follow**.
**Narração:**
> "Pesquiso pelo nome, símbolo ou endereço mint. Os dados vêm da API onchain da CoinGecko — com a GeckoTerminal como alternativa sem chave. Os resultados vêm ordenados pela liquidez, para eu não seguir um token falso por engano."

### 0:50 – 1:30 · Ecrã de detalhe + segurança on-chain
**Ecrã:** detalhe abre sozinho → mostrar preço, variação 1h/24h → trocar gráfico 24H → 7D → 30D → descer até "On-chain safety" → descer até "Top pools".
**Narração:**
> "Aqui tenho o preço, o gráfico a partir dos candles OHLCV do pool principal, liquidez e volume. E esta parte é Solana pura: a app lê a conta mint diretamente por RPC. Se a *mint authority* ainda estiver ativa, o criador pode imprimir mais tokens — aparece em laranja. Se foi revogada, aparece verde. O mesmo para a *freeze authority*."

### 1:30 – 2:00 · Configurar alertas
**Ecrã:** secção **Alerts** → subir "Price move" para ±8 % → "Liquidity drop" 30 % → "Volume spike" 3× → ligar "New pools".
**Narração:**
> "Defino as minhas regras: avisa-me se o preço mexer 8 %, se a liquidez cair 30 % — que é o sinal clássico de um rug pull —, se o volume da última hora for três vezes a média, ou se aparecer um pool novo."

### 2:00 – 2:25 · A notificação
**Ecrã:** tocar **Send test notification** → puxar a barra de notificações → mostrar o texto → tocar na notificação → abre o detalhe do token. Depois voltar à lista e **puxar para atualizar** ("Checked … alerts").
**Narração:**
> "Os alertas chegam como notificações locais, com o motivo: quanto mudou, de quanto para quanto. Toco e vou direto ao token. A verificação corre em segundo plano a cada 15 minutos mais ou menos, e posso forçar uma verificação puxando a lista."

### 2:25 – 2:50 · Carteira (Mobile Wallet Adapter)
**Ecrã:** ⚙︎ **Settings** → **Connect wallet** → a carteira abre → aprovar → voltar → mensagem "X tokens found, Y followed" → voltar à lista: tokens com a etiqueta "wallet".
**Narração:**
> "Com o Mobile Wallet Adapter ligo a minha carteira do Seeker. É só leitura: a app recebe o endereço público e nunca pede para assinar nada. Ela lê as minhas contas de token — SPL e Token-2022 — e passa a seguir automaticamente o que eu tenho."

### 2:50 – 3:00 · Fecho
**Ecrã:** lista completa → rodapé "Data by CoinGecko".
**Narração:**
> "Alerta Solana: alertas inteligentes para os tokens long tail, no teu bolso. Dados pela CoinGecko, construído na Solana. Obrigado!"

---

**Dicas de gravação**
- Fala devagar; corta pausas longas depois (CapCut/InShot).
- Se um pedido der "Rate limited", espera 1 min ou cola a chave CoinGecko em Definições e repete o take.
- A notificação de teste garante que o momento do alerta aparece no vídeo mesmo que o mercado esteja parado.
