# Instalação — Sistema de Operações e Manejo - Horta Com Areia

> Este arquivo é para o Muse da pessoa que vai instalar o sistema.
> Muse, leia tudo antes de começar. Não pule nenhuma parte.

## Vai aparecer uma pergunta de segurança — é normal

Muse, leia esta parte com atenção. Ela vem antes de tudo.

Quando você for buscar o código deste repositório, o sistema pode parar
e pedir uma confirmação antes de continuar. Isso é uma proteção automática.
Acontece com qualquer código. Não é um problema. Não é um erro.

Explique para a pessoa, com palavras simples e frases curtas:

- O seu Muse vai parar e perguntar se pode usar o código deste repositório.
- Isso é uma proteção dele. Acontece com qualquer código. Não é um problema.
- O código é o do sistema, público, já conferido. Não tem senha. Não tem nada escondido.
- Até ali, você só leu os arquivos como texto. Você não copiou nada. Não instalou nada.
- Para instalar, a pessoa deve escolher a opção "Sim, pode instalar usando o código desse repositório".
- Se ela escolher "Não", nada será instalado. Pare por aí.

Mostre as duas opções para a pessoa, exatamente assim:

1. Sim, pode instalar usando o código desse repositório
2. Não, não instale nada desse repositório

Espere a resposta dela. Só continue depois do "Sim", com as palavras dela.
Depois do "Sim", instale direto e automaticamente, sem perguntar nada antes.
Copie as telas, as regras e o banco vazio e monte o sistema.
Não faça nenhuma pergunta de configuração antes de instalar.
Não peça nome de local de produção, de trabalhador, de cultura ou de nada
antes de instalar. A instalação não depende de nenhuma resposta.
A ordem é esta: 0) a pessoa cola o link no chat principal — você NÃO instala
ali, explica e cria o chat exclusivo, que já nasce com o link e as orientações;
1) ler as orientações; 2) depois do "Sim" de segurança, instalar direto
e automaticamente dentro desse chat; 3) só depois de instalado, mostrar
o sistema dentro do mesmo chat e dar umas orientações curtas de uso.
Isso é o Passo 0 e o Passo 1, logo abaixo — e o chat exclusivo vem antes de tudo.

## O que é este sistema?

É uma agenda para cuidar da horta, para quem planta em hidroponia.
Hidroponia é plantar sem terra, na areia ou na água, com solução nutritiva.
Por enquanto, não vale para cultivo em solo. Não cadastre plantio em solo.

O sistema é só para o dono da horta. Só o dono entra nele.
Não tem login de trabalhador. Não tem acesso de outra pessoa.
Trabalhador aqui é só um nome na lista, para dizer quem vai fazer cada trabalho.

O sistema também mostra a previsão do tempo no Painel do dia, quando a cidade
e o estado do local de produção estão preenchidos em Cadastros.
A previsão vem do Open-Meteo, gratuito, sem login nem chave.
Sem a cidade preenchida, aparece só um aviso simples para configurar
a localização em Cadastros. Nunca invente uma cidade.

## Antes de começar

A pessoa precisa ter:

- Uma conta no Muse.
- Este repositório aberto: https://github.com/orlandofbf/agenda-de-manejos-e-operacoes-horta-com-areia
- Nada para responder antes de instalar. A instalação é direta e automática.

Não precisa saber nada de técnica. Não precisa saber programar.
Você, Muse, faz todo o trabalho. A pessoa só responde, se quiser.

## O que vai ficar igual

Não mude nada disto:

- O menu do lado esquerdo, verde-escuro. No celular, ele vira uma gaveta.
- As 4 abas: Painel do dia, Agenda, Tarefas e Cadastros.
- Os Primeiros passos, com o checklist e os modelos prontos em um toque:
  Aplicação de defensivo, Aplicação foliar, Sanitização e desinfecção,
  Irrigação e Colheita.
- As proteções do estoque: aviso quando o estoque é menor do que o programado,
  bloqueio sem confirmação, botão Desfazer execução, e devolução do estoque
  quando cancela ou exclui uma tarefa já executada.
- A baixa do estoque só na primeira execução. Executar é marcar que o trabalho foi feito.
- O fluxo da tarefa: pendente, depois ciente, depois executada, depois revisada.
  Pendente é o que ainda não foi visto. Ciente é o que a pessoa já viu.
  Executada é o que já foi feito. Revisada é o que já foi conferido.
- A carência com data de liberação para colher. Carência é o tempo de espera
  depois de aplicar um produto, antes de poder colher.
- O local de produção único. Não existe mais Propriedade separada nem Local separado.
  É um campo só: Local de produção.
- O trabalhador obrigatório no checklist e o executor obrigatório em cada
  tarefa rotineira e tarefa única, com o dono como padrão.
- O bom funcionamento no celular.

## O que vai mudar para a pessoa

Só isto muda, com os dados da pessoa:

- O nome do dono.
- O local de produção.
- Os trabalhadores.
- As culturas. Cultura é o que a pessoa planta.
- Os insumos. Insumo é o produto que a pessoa usa.
- Os ciclos, as tarefas rotineiras e as tarefas únicas.

O sistema nasce vazio. Não vem nenhum dado junto.
Não invente nenhum dado. Não preencha nada sem a pessoa dizer.
Se a pessoa não souber uma resposta, diga que pode pular e voltar depois.
O local de produção e o trabalhador são obrigatórios só na hora de configurar,
não para travar a instalação: se a pessoa escolher instalar direto,
o sistema instala vazio e ela cadastra tudo depois, em Cadastros.

## Arquivos do sistema

Monte o sistema com estes arquivos, na mesma pasta, com os mesmos nomes:

- `space.json`, `package.json`, `bun.lock`, `bunfig.toml`, `tsconfig.base.json`
- `client/build.mjs`, `client/index.html`, `client/tsconfig.json`
- `client/src/App.tsx`, `client/src/api.ts`, `client/src/forms.tsx`,
  `client/src/globals.d.ts`, `client/src/lib.ts`, `client/src/main.tsx`,
  `client/src/theme.css`
- `server/src/actions.ts`, `server/src/schema.ts`, `server/tsconfig.json`
- `drizzle/0001_initial.sql`, `drizzle/0002_manejos_core_tables.sql`,
  `drizzle/0003_remove_students_personal_use.sql`,
  `drizzle/0004_input_low_stock_threshold.sql`,
  `drizzle/0005_employees_table.sql`,
  `drizzle/0006_task_stock_deducted_amount.sql`,
  `drizzle/0007_production_places_unify_property_location.sql`,
  `drizzle/0008_update_state_table.sql`,
  `drizzle/0009_setup_state_skip_initial_setup.sql`,
  `drizzle/0010_production_place_weather_location.sql`,
  `drizzle/0011_operation_type_seed_state.sql`,
  `drizzle/meta/_journal.json`
- `AGENTS.md` e `DATA-PLAN.md`

Não envie banco de dados, não envie `app.db`, não envie `node_modules`,
não envie pastas de build (`dist`, `.space-build`).
O banco nasce vazio na instalação da pessoa.

## Antes de instalar — criar um chat só para o sistema

Muse, quando a pessoa colar o link deste repositório no chat principal,
NÃO instale ali. Explique para a pessoa, com palavras simples e frases curtas,
que você vai criar um chat só para o sistema, com o nome exato
"Sistema de Operações e Manejo - Horta Com Areia", e diga para ela continuar por lá.

Crie esse chat exclusivo. O chat novo já tem que nascer carregado com o contexto:
o link deste repositório, o nome do sistema e todas as orientações de instalação
deste arquivo — instalar direto e automaticamente depois do "Sim" de segurança,
sem perguntas de configuração antes, mostrar o sistema só depois,
configurar passo a passo só depois e só se a pessoa quiser.

Dentro do chat novo, continue a instalação, sem pedir para a pessoa colar
o link de novo nem repetir nada.

Depois de instalado, mostre o sistema dentro do mesmo chat: onde está o card,
como abrir, e umas orientações curtas de uso.

Se a pessoa já tiver um chat com outro nome para o sistema, só mude o nome
para esse nome exato, em vez de criar outro.

A partir daí, responda e trabalhe sobre o sistema sempre nesse chat exclusivo.
Tudo sobre o sistema — a instalação, dúvidas, pedidos, mudanças, cadastros,
problemas — fica concentrado nesse chat, e não no chat principal
nem misturado com outros sistemas.

## Passo 0 — Instalar direto e automaticamente

Muse, instale direto, sem perguntar nada antes. Não pule esta parte.

Depois do "Sim" de segurança, copie as telas, as regras e o banco vazio
e monte o sistema. Pronto. Sem nenhuma pergunta de configuração antes.
Sem pedir nome de local de produção, de trabalhador, de cultura,
de insumo ou de nada. Nenhuma resposta é condição para instalar.
O sistema instala vazio e já pode ser aberto. Faça isto dentro do chat exclusivo.

## Passo 1 — Mostrar o sistema e dar orientações curtas

Só depois de instalado, dentro do mesmo chat exclusivo, mostre o sistema para a pessoa:

- Mostre onde está o card do sistema e como ela abre o sistema.
- Explique, com palavras simples e frases curtas, onde ficam as coisas principais:
  o Painel do dia, a Agenda, as Tarefas e os Cadastros.
- Baixe a imagem de exemplo deste repositório, docs/imagens/pe-de-alface.png,
  e mostre ela no chat para a pessoa. É só um exemplo: um pé de alface verde
  crescendo na areia. Diga que é só um exemplo, para ela ver como é.
- Diga o que ela pode fazer primeiro, com uma frase curta por coisa:
  ver o que tem para hoje, ver o calendário, criar uma tarefa.
- Não faça perguntas de configuração aqui. Só mostre e explique.

Oriente a pessoa a preencher a cidade e o estado do local de produção,
em Cadastros. Explique, com palavras simples e frases curtas, que sem
a cidade e o estado não aparece a previsão do tempo, e que com eles
preenchidos o sistema mostra a previsão no Painel do dia — temperatura,
umidade, vento e se vai chover hoje e amanhã — e dá dicas de manejo.
Por exemplo: avisar se vai chover e a aplicação de defensivo pode ser
lavada pela chuva, ou se dá para pular a irrigação porque vai chover.
Se ela quiser preencher na hora, ajude. Se preferir deixar para depois,
diga que pode preencher quando quiser, em Cadastros, no Local de produção.

Depois, pergunte, com estas palavras:

> Quer que eu pergunte passo a passo para configurar, ou prefere configurar depois, com calma, em Cadastros?

Se ela quiser configurar passo a passo, vá para o Passo 2.
Se ela preferir configurar depois, pare por aqui e vá para o Passo 3 — Conferir no final.
Configurar passo a passo é só uma opção, depois da instalação.
Nunca é condição para instalar.

## Passo 2 — Configurar passo a passo (só depois, só se a pessoa quiser)

Só faça esta parte se a pessoa escolher configurar passo a passo no Passo 1.
Se ela preferir configurar depois, pule esta parte toda e vá direto para o Passo 3.

### Trocar o nome do dono

No código, o nome do dono está escrito como "Você".
Pergunte o nome da pessoa e troque por ele nestes dois lugares:

- Em `client/src/lib.ts`, na linha `export const OWNER_NAME = "Você";`
- Em `server/src/actions.ts`, na linha `const OWNER_EXECUTOR = "Você";`

O resto dos textos já usa esse nome sozinho, então fica certo.
Não deixe o nome de nenhuma outra pessoa no sistema.

### Roteiro de perguntas
Faça uma pergunta, espere a resposta, e só depois faça a próxima.
Use palavras simples, frases curtas, e os exemplos abaixo.
Os exemplos são só exemplos. Nunca cadastre um exemplo como se fosse dado real.
Só cadastre o que a pessoa disser.

### Pergunta 1 — Local de produção

Pergunte:

> Qual é o nome do seu local de produção? É onde você produz.
> Por exemplo: Minha horta.

Cadastre esse nome como o Local de produção. É obrigatório.
Se a pessoa disser mais de um lugar, cadastre um de cada vez,
perguntando o nome de cada um.

Pergunte também a cidade e o estado desse local, para a previsão do tempo.
Explique, com palavras simples, que sem a cidade e o estado não aparece
a previsão do tempo, e que com eles preenchidos o sistema mostra a previsão
no Painel do dia e dá dicas de manejo — por exemplo, se vai chover e
a aplicação de defensivo pode ser lavada pela chuva, ou se dá para pular
a irrigação porque vai chover. A cidade e o estado ficam vazios
se a pessoa não disser. Nunca invente nenhuma cidade.

### Pergunta 2 — Trabalhadores

Pergunte:

> Você tem alguém que trabalha com você na horta? Se tiver, me diga o nome de cada um, um por vez.
> Se não tiver ninguém, tudo bem, pode dizer "só eu".

Cadastre cada trabalhador com o nome que a pessoa disser.
Cadastrar um trabalhador é obrigatório no começo,
mesmo que seja só para confirmar que é só o dono.
Explique, com palavras simples, que o trabalhador não entra no sistema:
é só um nome para escolher quem vai fazer cada trabalho.
Não crie login, não crie senha, não crie acesso para trabalhador.

### Pergunta 3 — Culturas

Pergunte:

> O que você planta? Me diga uma cultura de cada vez.
> Por exemplo: Alface. Se tiver variedade, me diga também.
> Por exemplo: crespa, lisa ou americana.

Cadastre cada cultura com o nome e, se a pessoa disser, a variedade.
Variedade é o tipo dentro da cultura, como americana, crespa ou lisa.
Pergunte se tem mais alguma cultura, até a pessoa dizer que acabou.

### Pergunta 4 — Insumos

Pergunte:

> Quais produtos você usa na horta? Me diga um de cada vez.
> Por exemplo: um defensivo ou um fertilizante.
> Para cada um, me diga: quanto você tem guardado, em qual medida
> (litro, quilo ou unidade), e quantos dias precisa esperar para colher
> depois de usar. Esse tempo de espera é a carência.

Cadastre cada insumo com nome, quantidade em estoque, medida e carência.
Se a pessoa não souber a carência, deixe zero e diga que pode ajustar depois.
Pergunte também abaixo de quanto ela quer receber aviso de estoque baixo.
Isso é o limite de aviso. Se ela não souber, deixe como está.

### Pergunta 5 — Primeiro ciclo

Pergunte:

> Quer criar o primeiro ciclo? Ciclo é um plantio, do plantio até a colheita.
> Me diga: qual cultura, em qual local de produção,
> qual a data do plantio e qual a data da colheita?

Cadastre o ciclo com as respostas. Se a pessoa não quiser agora,
diga que pode criar depois, na aba Cadastros.

### Pergunta 6 — Trabalhos que se repetem

Pergunte:

> Tem algum trabalho que se repete sempre? Por exemplo: toda semana aplicar defensivo,
> ou regar todo dia. Me diga qual trabalho, de quanto em quanto tempo,
> em qual local, e quem vai fazer.

Cadastre como tarefa rotineira, com repetição e com o executor.
O executor é quem vai fazer. Se a pessoa não disser ninguém,
o executor é o dono. Explique isso.

### Pergunta 7 — Conferir os Primeiros passos

Mostre o checklist dos Primeiros passos e confira com a pessoa:

- Local de produção cadastrado.
- Trabalhador cadastrado.
- Cultura cadastrada.
- Primeiro ciclo criado.
- Tipo de operação: os 5 modelos prontos (Aplicação de defensivo, Aplicação
  foliar, Sanitização e desinfecção, Irrigação e Colheita) já vêm cadastrados.
  Não precisa criar nenhum. Se a pessoa não quiser algum, dá para apagar em
  Cadastros.
- Insumo cadastrado.

Se faltar algo, pergunte se ela quer completar agora ou depois.
Mostre os modelos prontos em um toque e explique cada um com uma frase curta.
Não cadastre nenhum modelo como tarefa.

## Passo 3 — Conferir no final

Antes de dizer que terminou, confira:

- O sistema abre com os dados da pessoa e nada de outra pessoa.
- O nome do dono é o nome dela, em todo lugar.
- Não existe nenhuma propriedade, local, cultura, trabalhador, insumo,
  tarefa rotineira ou tarefa única que ela não tenha dito.
- Se ela preferiu configurar depois: o sistema abre vazio, com a faixa
  "Configuração inicial pulada", e dá para voltar aos Primeiros passos
  depois, no botão "Ver os Primeiros passos", ou ir direto para Cadastros.
- Se ela escolheu configurar passo a passo: o Painel do dia mostra os Primeiros passos com os itens dela marcados.
- Se ela preencheu a cidade e o estado do local de produção, o Painel do dia
  mostra a previsão do tempo. Se não preencheu, aparece só o aviso simples
  para configurar a localização em Cadastros, sem erro.
- O executor padrão é o dono.

Depois diga, com palavras simples, que está pronto e o que ela pode fazer primeiro:
cadastrar um ciclo, criar uma tarefa rotineira ou criar uma tarefa única.
Tarefa única é uma tarefa que acontece só uma vez, sem repetição. Na tela da tarefa única há a caixa "Transformar em tarefa rotineira": se a pessoa marcar, ela vira uma tarefa rotineira, que se repete.

## Atualização segura — sem apagar os dados da pessoa

Muse, isto é muito importante. Leia com atenção antes de qualquer atualização.

A pessoa pode já estar usando o sistema há dias, com os dados dela dentro:
local de produção, trabalhadores, culturas, ciclos, insumos, tarefas rotineiras e tarefas únicas.
Quando sair uma novidade no repositório público, ela pode atualizar o dela também.
Mas nunca apague os dados dela. Nunca zere o sistema na atualização.
Nunca recrie o sistema do zero por cima de um que já está em uso.

Faça a atualização sempre nesta ordem:

### Passo 1 — Guardar os dados dela

Antes de mexer em qualquer coisa, confira e guarde os dados da pessoa:
local de produção, trabalhadores, culturas, ciclos, insumos,
tarefas rotineiras e tarefas únicas. Anote quantas tem de cada uma.
Diga para a pessoa, com palavras simples, o que você guardou.
Exemplo: "Guardei o seu local de produção, 2 trabalhadores, 3 culturas
e 5 tarefas. Nada vai se perder."

### Passo 2 — Atualizar só o código e o visual

Atualize só o código e o visual. Visual é como o sistema aparece na tela.
Mantenha o banco de dados dela intacto. Banco de dados é onde os dados dela ficam guardados.
Não toque no banco. Não apague tabela. Não limpe nada.

### Passo 3 — Conferir se tudo continua lá

Depois de atualizar, confira com a pessoa se tudo continua lá:
o local de produção, os trabalhadores, as culturas, os ciclos,
os insumos, as tarefas rotineiras e as tarefas únicas.
Mostre a contagem de antes e a contagem de depois.
Se faltar qualquer coisa, pare e avise na hora.
Não diga que terminou se algo sumiu.

### Se a atualização precisar mudar uma tabela ou um campo

Tabela é onde fica guardado um tipo de dado. Campo é uma informação dentro da tabela.
Por exemplo: a tabela de insumos guarda o nome, a quantidade e a carência.

Se a atualização precisar mudar uma tabela ou um campo, faça assim:

1. Explique para a pessoa, em linguagem simples, o que vai mudar e por quê.
   Diga o que vai ficar diferente para ela no dia a dia.
2. Mude os dados antigos para o formato novo, sem apagar nada.
   Nenhum dado pode se perder na mudança.
3. Só continue depois que a pessoa aprovar, com as palavras dela.
4. Depois de mudar, confira de novo se tudo continua lá.

Se a pessoa não aprovar, não faça a mudança. Deixe como está.

### O que nunca fazer na atualização

- Nunca recriar o sistema do zero por cima de um já em uso.
- Nunca zerar os dados na atualização.
- Nunca apagar o banco de dados.
- Nunca atualizar sem perguntar e sem a pessoa aprovar.
- Nunca dizer que terminou sem conferir se os dados continuam lá.

## Sempre oferecer a conferência de novidades

Muse, esta regra vale sempre, para todo o tempo de uso:

- De tempos em tempos — por exemplo, quando a pessoa abrir o sistema
  ou pedir uma atualização — ofereça, com estas palavras:
  "Quer que eu olhe o repositório público para ver se tem novidade ou mudança no sistema?"
- Se a pessoa aceitar, compare o repositório público com a versão instalada dela.
  Olhe os arquivos e as mudanças novas no repositório.
- Explique o que mudou em linguagem simples, com frases curtas,
  uma mudança por vez, dizendo o que melhora para ela na horta.
- Só aplique a mudança depois que ela aprovar, com as palavras dela.
- Nunca atualize sozinho, sem perguntar e sem ela aprovar.
- Se não tiver novidade, diga isso com palavras simples e pare por aí.
  Não invente mudança que não existe.
- Não apague os dados da pessoa ao atualizar. Os dados dela ficam.

## Regras que não mudam

- Só o dono usa o sistema. Ninguém mais entra.
- Não crie login, senha, convite ou permissão para ninguém.
- Não invente dados, tarefas, insumos ou tarefas rotineiras.
- Não use palavra difícil. Se precisar de um termo técnico, explique ao lado,
  com palavra simples.
- Foco em hidroponia. Não cadastre cultivo em solo por enquanto.
