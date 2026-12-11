# Consultório: sistema de organização para médica homeopata

App web em **HTML, CSS e JavaScript puro**, com banco de dados **Firebase (Firestore)**. Não precisa de servidor próprio nem de instalação.

## O que o sistema faz

| Área | O que tem |
|---|---|
| **Início** | Pendências do dia: respostas novas, retornos, planner não enviado, orientações, avaliação no Google, pacientes que não responderam. |
| **Kanban** | Pacientes por etapa: Novo contato → Consulta agendada → Anamnese enviada → Anamnese recebida → Prescrição → Acompanhamento → Retorno → Alta. Os cards são arrastáveis. |
| **Pacientes** | Ficha com dados, checklist (planner, orientações, planner físico, avaliação), prescrições e histórico. |
| **Formulários** | Construtor de formulários com 8 tipos de campo. Link **geral** ou **individual** por paciente. |
| **Respostas** | Respostas chegam em tempo real, com observações da médica, opção de imprimir ou salvar em PDF e de vincular a um paciente. |
| **Mensagens** | Biblioteca de mensagens prontas com variáveis (`{primeiro_nome}`, `{link_planner}`…). Um clique abre o WhatsApp com o texto já preenchido. |
| **Orientações** | Página pública para o paciente: como armazenar, como tomar, o que observar, vídeos do YouTube e o botão do diário de sintomas. |

### Automações
- Enviar um formulário pelo card move o paciente para **Anamnese enviada**.
- Quando o paciente responde pelo link individual, o card vai sozinho para **Anamnese recebida**.
- Registrar uma prescrição move o paciente para **Prescrição / Tratamento**.
- Enviar as mensagens de planner, orientações ou avaliação **marca o checklist** automaticamente.
- Lembrete para pedir avaliação no Google depois de *X* dias de acompanhamento (configurável).
- Cada link individual só pode ser respondido **uma vez**.

---

## Testar agora (modo demonstração)

Sem configurar nada, o app roda em **modo demonstração**, com os dados salvos só no navegador.

```bash
cd consultorio-app
python3 -m http.server 8000
# abra http://localhost:8000
```

> Ele precisa ser aberto por um endereço `http://`. Dar dois cliques no arquivo `index.html` não funciona.

---

## Colocar no ar com o Firebase (uso real)

### 1. Criar o projeto
1. Acesse https://console.firebase.google.com e clique em **Adicionar projeto**.
2. Em **Firestore Database**, clique em **Criar banco de dados**. Escolha a região `southamerica-east1` (São Paulo) e o **modo de produção**.
3. Em **Authentication → Método de login**, ative **E-mail/senha**.
4. Em **Authentication → Usuários**, clique em **Adicionar usuário** e crie o login da médica.

### 2. Conectar o app
1. Vá em ⚙️ **Configurações do projeto → Seus apps** e clique em **</>** (Web).
2. Copie o objeto `firebaseConfig` e cole em `js/firebase-config.js`.

### 3. Proteger os dados (obrigatório)
1. Abra `firestore.rules` e troque `EMAIL_DA_MEDICA@exemplo.com` pelo e-mail de login criado no passo 1.
2. Publique as regras: copie o conteúdo para **Firestore → Regras → Publicar**, ou use o comando do passo 4.

As regras garantem que:
- só a médica logada lê e altera os dados;
- o paciente só consegue **enviar** uma resposta, sem ler nada;
- um link individual só aceita uma resposta.

### 4. Publicar o site (Firebase Hosting, grátis)
```bash
npm install -g firebase-tools
firebase login
cd consultorio-app
firebase use --add            # escolha o projeto
firebase deploy               # publica o site e as regras
```
O endereço fica parecido com `https://seu-projeto.web.app`.

### 5. Primeiro acesso
Ao entrar pela primeira vez, o sistema carrega sozinho os modelos iniciais: a anamnese, o diário de sintomas, 6 mensagens e as orientações. Depois disso:
- em **Configurações**, preencha o nome, o WhatsApp, o link do planner e o link de avaliação do Google;
- em **Orientações**, revise os textos (são rascunhos) e marque "Conteúdo revisado".

---

## Dicas

**Link de avaliação do Google:** Perfil da Empresa no Google → **Pedir avaliações** → copiar o link.
Não ofereça desconto ou brinde em troca de avaliação, nem peça só para pacientes satisfeitos. As duas coisas são proibidas pelas regras do Google.

**WhatsApp Business:** em **Mensagens → Levar para o WhatsApp Business**, o sistema mostra cada mensagem com o atalho (`/planner`, `/avaliacao`…) para cadastrar em *Ferramentas comerciais → Respostas rápidas*.

**Backup:** em **Configurações → Baixar backup**, uma vez por mês. O mesmo arquivo serve para levar os dados do modo demonstração para o Firebase.

**LGPD:** dados de saúde são dados sensíveis. Mantenha as regras do Firestore como estão, use uma senha forte e não compartilhe o login.

## Estrutura

```
consultorio-app/
├── index.html          app da médica (login + sistema)
├── responder.html      página pública do formulário
├── orientacoes.html    página pública de orientações
├── css/style.css
├── js/
│   ├── firebase-config.js   ← colar as chaves aqui
│   ├── db.js                banco (Firestore ou modo demonstração)
│   ├── app.js               sistema da médica
│   ├── campos.js            campos de formulário
│   ├── modelos.js           conteúdo inicial
│   ├── responder.js
│   └── orientacoes.js
├── firestore.rules     regras de segurança
└── firebase.json       configuração do Hosting
```
