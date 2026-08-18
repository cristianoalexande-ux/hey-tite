# Titi Core — arquitetura base

## 1. Memory Engine
Converte fala/texto em memória estruturada: assunto, categoria, entidades, localização, finalidade, data, confiança e origem.

## 2. Association Engine
Pontua memórias por assunto, entidade, localização, contexto e recência. O objetivo é recuperar pela ideia, não pela frase original.

## 3. Context Engine
Mantém uma janela curta da conversa para perguntas de continuidade como “e a reserva?” ou “e a preta?”.

## 4. Update Engine
Quando o mesmo assunto é registrado de novo, atualiza a memória existente e grava o estado anterior no histórico.

## 5. Conversation Engine
Regra de resposta:
- uma memória clara → responde direto;
- duas memórias conflitantes do mesmo assunto → pede desambiguação;
- nenhuma memória → admite que não sabe e pode pedir para guardar;
- assunto amplo → pode usar o motor de linguagem opcional.

## 6. Action Engine
Comandos de linguagem podem salvar memórias, atualizar localizações, criar lembretes e registrar fotos.

## 7. Voice Layer
O navegador faz reconhecimento de voz e síntese de voz. Memórias recebem apenas confirmação por bip. Perguntas recebem resposta falada.

## 8. AI Provider Layer
Se `OPENAI_API_KEY` estiver configurada, o backend pode usar o Responses API como cérebro conversacional/visionário, mantendo a memória como fonte de verdade para fatos pessoais. A documentação oficial atual descreve o Responses API para geração de texto, multimodalidade e ferramentas. 
