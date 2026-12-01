# Black Hole Sun

Uma experiência interativa de um buraco negro, criada com TypeScript, Three.js e shaders. Explore a cena em diferentes ângulos, aproxime ou afaste a câmera e ative o áudio para acompanhar a animação.

**Acesse o projeto:** [blackholesun.netlify.app](https://blackholesun.netlify.app/)

## Recursos

- Disco de acreção com gás luminoso, movimento e cores que mudam gradualmente.
- Curvatura da luz aproximada para criar o efeito de lente gravitacional.
- Câmera interativa com transição suave para um anel luminoso ao afastar.
- Áudio opcional que se repete até ser pausado.
- Interface adaptada para mouse e toque.

## Como executar

### Pré-requisitos

- [Node.js](https://nodejs.org/) 20 ou superior, de preferência uma versão LTS, e npm.
- Um navegador com suporte a WebGL 2. A aceleração de hardware pode melhorar o desempenho.

### Desenvolvimento

No terminal, dentro da pasta do projeto, instale as dependências e inicie o servidor:

```bash
npm install
npm run dev
```

Abra no navegador o endereço exibido no terminal. Mantenha o servidor em execução enquanto utiliza a versão local; para encerrá-lo, pressione `Ctrl + C` no terminal.

### Versão de produção

Para verificar o TypeScript e gerar os arquivos prontos para publicação:

```bash
npm run build
```

O resultado fica na pasta `dist/`. Para testar essa versão localmente:

```bash
npm run preview
```

Abra o endereço exibido no terminal. O comando de pré-visualização requer que o build tenha sido gerado antes.

## Controles

| Ação | Computador | Celular ou tablet |
| --- | --- | --- |
| Girar a câmera | Arraste com o mouse | Arraste com um dedo |
| Aproximar ou afastar | Use a roda do mouse | Use o gesto de pinça |
| Reproduzir ou pausar o áudio | Clique em **Ativar som** ou **Pausar som** | Toque no botão de som |

O áudio começa somente após a interação com o botão e continua em repetição até ser pausado.

## Como funciona

O Three.js organiza a cena e os controles da câmera. Um shader calcula trajetórias aproximadas da luz ao redor do centro e amostra o gás do disco para produzir os arcos luminosos. Outro shader aplica brilho e a transição visual do zoom distante.

O resultado é uma **representação artística**, não uma simulação científica completa. O horizonte de eventos é uma fronteira invisível; a região escura representa a sombra do buraco negro, enquanto o disco luminoso representa a matéria ao seu redor. As estrelas de fundo não são distorcidas pela lente gravitacional.

## Estrutura do projeto

```text
BlackHole/
├── public/audio/buraco-negro.mp3  # Áudio usado na experiência
├── src/
│   ├── main.ts                    # Cena, controles e shaders
│   ├── style.css                  # Estilos da interface
│   └── vite-env.d.ts              # Tipos do Vite
├── index.html                     # Página e controles
├── package.json                   # Dependências e comandos
└── tsconfig.json                  # Configuração do TypeScript
```

## Publicação no Netlify

1. Execute `npm run build`.
2. No painel do projeto existente no Netlify, abra **Production deploys**.
3. Arraste a pasta `dist/` para a área de publicação e aguarde a conclusão.
4. Abra ou atualize o site publicado para conferir a animação e o áudio.

Para usar um subdomínio próprio, adicione-o em **Domain management** no Netlify e configure o registro DNS indicado pela plataforma. As publicações e o tráfego estão sujeitos aos limites do plano contratado.

## Áudio e direitos de uso

O arquivo em `public/audio/` foi fornecido para o projeto. Sua origem e licença não foram verificadas: antes de redistribuí-lo ou utilizá-lo em outra publicação, confirme as permissões e os créditos necessários.

## Desempenho

A animação é processada pelo dispositivo de quem acessa o site e pode exigir bastante da GPU, especialmente em telas de alta resolução ou celulares. Se a cena estiver lenta:

1. Verifique se a aceleração de hardware está ativada no navegador e reinicie-o após alterá-la.
2. Teste outro navegador atualizado.
3. Confira se há limitadores de CPU ou memória ativos no navegador.
